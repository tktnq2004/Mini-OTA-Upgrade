"use client";

import { useEffect, useState } from "react";
import controls from "@/styles/controls.module.css";
import styles from "@/components/admin/adminPage.module.css";
import HotelPicker from "@/components/admin/HotelPicker";
import { AdminApiError } from "@/lib/admin/apiClient";
import {
    createUser,
    deleteUser,
    listHotelsByIds,
    listRoles,
    listUsers,
    sendUserPasswordResetLink,
    updateUser,
} from "@/lib/admin/resources";
import type { AppUser, Role, UserInput } from "@/lib/admin/types";
import { useLanguage } from "@/components/i18n/LanguageProvider";

const EMPTY_FORM: UserInput = { fullName: "", username: "", email: "", password: "", phone: "", hotelId: null, roleId: null };

export default function UsersPage() {
    const [users, setUsers] = useState<AppUser[]>([]);
    const { t } = useLanguage();
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [query, setQuery] = useState("");
    const [loading, setLoading] = useState(true);
    const [listError, setListError] = useState("");

    const [showForm, setShowForm] = useState(false);
    const [isEditingUser, setIsEditingUser] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [form, setForm] = useState<UserInput>(EMPTY_FORM);
    // Snapshot lúc mở form Sửa — dùng để biết field nào THẬT SỰ đổi so với
    // lúc mở (kể cả role), tránh gọi API với body y hệt cũ (xem handleSubmit).
    const [originalForm, setOriginalForm] = useState<UserInput | null>(null);
    const [formError, setFormError] = useState("");
    const [saving, setSaving] = useState(false);

    const [roles, setRoles] = useState<Role[]>([]);
    // Tên khách sạn theo id, chỉ cho những user đang hiện ở bảng. Ô chọn khách sạn của
    // form tự tìm + tải dần (HotelPicker), không dùng chung danh sách này.
    const [hotelNames, setHotelNames] = useState<Record<number, string>>({});

    // Quyền thứ 2 để reset mật khẩu (bên cạnh gõ thẳng mật khẩu mới vào field
    // password ở form) — gửi link đổi mật khẩu tới đúng email đang sửa, user
    // tự đổi ở trang /reset-password. Chỉ hiện khi đang Sửa (cần có email
    // thật đã tồn tại).
    const [resetLinkStatus, setResetLinkStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
    const [resetLinkError, setResetLinkError] = useState("");

    useEffect(() => {
        listRoles()
            .then(setRoles)
            .catch(() => setRoles([]));
    }, []);

    const load = () => {
        setLoading(true);
        listUsers({ page, size: 10, query })
            .then((res) => {
                setUsers(res.result);
                setTotalPages(res.meta.totalPages || 1);
            })
            .catch((e) => setListError(e instanceof AdminApiError ? e.message : "common.loadListFailed"))
            .finally(() => setLoading(false));
    };

    useEffect(load, [page]); // eslint-disable-line react-hooks/set-state-in-effect, react-hooks/exhaustive-deps -- tải dữ liệu từ API (external system); query chỉ áp khi bấm Tìm (handleSearchSubmit), không tải lại mỗi lần gõ

    // Tra tên khách sạn của các dòng đang hiện, chỉ những id chưa biết.
    useEffect(() => {
        const missing = [...new Set(users.map((u) => u.hotelId))].filter(
            (id): id is number => Boolean(id) && !(id! in hotelNames)
        );
        if (missing.length === 0) return;
        listHotelsByIds(missing)
            .then((res) =>
                setHotelNames((prev) => ({ ...prev, ...Object.fromEntries(res.result.map((h) => [h.id, h.name])) }))
            )
            .catch(() => undefined);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy khi danh sách user đổi
    }, [users]);

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setPage(1);
        load();
    };

    const openCreate = () => {
        setIsEditingUser(false);
        setEditingId(null);
        setForm(EMPTY_FORM);
        setOriginalForm(null);
        setFormError("");
        setResetLinkStatus("idle");
        setShowForm(true);
    };

    const openEdit = (u: AppUser) => {
        setIsEditingUser(true);
        setResetLinkStatus("idle");
        setEditingId(u.id);
        // fullName/username/phone có thể null (dữ liệu cũ/seed thiếu) —
        // input controlled không chấp nhận value=null, phải đổi về "".
        // hotelId để null ("giữ nguyên") chứ không prefill hotel hiện tại —
        // cùng lý do roleId prefill ĐÚNG role hiện tại (khác hotelId): dropdown
        // role cần hiện sẵn lựa chọn hiện tại để sửa nhanh, còn hotelId thì
        // không (xem chú thích ở dropdown "Khách sạn phụ trách" bên dưới).
        const initialForm: UserInput = {
            fullName: u.fullName ?? "",
            username: u.username ?? "",
            email: u.email,
            password: "",
            phone: u.phone ?? "",
            hotelId: null,
            roleId: u.roleId ?? null,
        };
        setForm(initialForm);
        setOriginalForm(initialForm);
        setFormError("");
        setShowForm(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        // Backend (PUT /admin/users/{id}, UserService.update_All) để trống
        // password lúc Sửa = giữ nguyên. Password chỉ bắt buộc lúc TẠO mới.
        if (!form.fullName || !form.username || !form.email || !form.phone || (!isEditingUser && !form.password)) {
            setFormError(t(isEditingUser ? "admin.users.errorRequired" : "admin.users.errorRequiredPassword"));
            return;
        }
        if (isEditingUser && !editingId) {
            setFormError(t("admin.users.missingId"));
            return;
        }
        setFormError("");
        setSaving(true);
        try {
            if (isEditingUser && editingId) {
                // Role giờ là 1 field trong CHÍNH form này (không còn khối/nút
                // riêng) — "Cập nhật" gửi 1 request PUT duy nhất, backend tự áp
                // dụng field nào thật sự đổi (kể cả role, xem UserInput.roleId).
                // Chỉ cần chặn trước request rỗng (không đổi gì) để tránh lỗi
                // "Nothing change" từ backend.
                const changed =
                    !originalForm ||
                    form.fullName !== originalForm.fullName ||
                    form.username !== originalForm.username ||
                    form.email !== originalForm.email ||
                    form.phone !== originalForm.phone ||
                    form.password !== "" ||
                    form.hotelId !== null ||
                    (form.roleId !== null && form.roleId !== originalForm.roleId);
                if (!changed) {
                    setFormError(t("admin.users.nothingChanged"));
                    return;
                }
                await updateUser(editingId, form);
            } else {
                // POST /users public/không xác thực nên không nhận roleId lúc
                // tạo (xem UserInput.roleId) — nếu có chọn role, gọi thêm 1
                // request PUT ngay sau đó bằng chính id vừa tạo. Với người
                // dùng vẫn là 1 thao tác — bấm "Tạo" 1 lần.
                const created = await createUser(form);
                if (form.roleId !== null && created.id) {
                    try {
                        await updateUser(created.id, form);
                    } catch (roleErr) {
                        setShowForm(false);
                        load();
                        setListError(
                            t("admin.users.roleAssignFailed", {
                                reason: roleErr instanceof AdminApiError ? roleErr.message : t("admin.users.unknownError"),
                            })
                        );
                        return;
                    }
                }
            }
            setShowForm(false);
            load();
        } catch (e) {
            setFormError(e instanceof AdminApiError ? e.message : t("common.saveFailed"));
        } finally {
            setSaving(false);
        }
    };

    const hotelName = (hotelId?: number | null) =>
        hotelId ? (hotelNames[hotelId] ?? `#${hotelId}`) : "—";

    // Hotel hiện tại của user đang sửa, để ô chọn nói rõ "giữ nguyên" là giữ hotel nào.
    const editingHotelId = users.find((u) => u.id === editingId)?.hotelId;
    const keepHotelLabel = editingHotelId
        ? t("admin.users.keepHotel", { hotel: hotelName(editingHotelId) })
        : t("admin.users.keepCurrent");

    const handleSendResetLink = async () => {
        setResetLinkStatus("sending");
        setResetLinkError("");
        try {
            await sendUserPasswordResetLink(form.email);
            setResetLinkStatus("sent");
        } catch (e) {
            setResetLinkStatus("error");
            setResetLinkError(e instanceof AdminApiError ? e.message : t("admin.users.sendLinkFailed"));
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm(t("admin.users.confirmDelete"))) return;
        try {
            await deleteUser(id);
            load();
        } catch (e) {
            setListError(e instanceof AdminApiError ? e.message : t("common.deleteFailed"));
        }
    };

    return (
        <div>
            <div className={styles.pageHeader}>
                <div>
                    <h1 className={styles.pageTitle}>{t("admin.users.title")}</h1>
                    <p className={styles.pageSubtitle}>{t("admin.users.subtitle")}</p>
                </div>
                <button type="button" className={controls.button} onClick={openCreate}>
                    {t("admin.users.add")}
                </button>
            </div>

            <form className={styles.toolbar} onSubmit={handleSearchSubmit}>
                <input
                    className={`${controls.input} ${styles.searchInput}`}
                    placeholder={t("admin.users.searchPlaceholder")}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />
                <button type="submit" className={controls.buttonGhost}>
                    {t("common.search")}
                </button>
            </form>

            {showForm && (
                <form className={styles.card} onSubmit={handleSubmit} style={{ marginBottom: 16 }}>
                    <h2 className={styles.cardTitle}>
                        {isEditingUser ? (editingId ? t("common.editNumbered", { id: editingId }) : t("common.edit")) : t("admin.users.add")}
                    </h2>
                    <div className={styles.formGrid}>
                        <div className={controls.field}>
                            <label className={controls.label}>{t("auth.fullNameLabel")}</label>
                            <input className={controls.input} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label}>{t("auth.usernameLabel")}</label>
                            <input className={controls.input} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label}>Email</label>
                            <input className={controls.input} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label}>{t("auth.phoneLabel")}</label>
                            <input className={controls.input} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label}>{isEditingUser ? t("admin.users.newPassword") : t("auth.passwordLabel")}</label>
                            <input
                                className={controls.input}
                                type="password"
                                value={form.password}
                                onChange={(e) => setForm({ ...form, password: e.target.value })}
                            />
                            {/* Quyền reset mật khẩu THỨ 2: thay vì gõ thẳng mật khẩu mới ở
                                trên (admin tự chọn, có hiệu lực ngay), gửi link để chính user
                                tự đổi qua email (dùng chung luồng "quên mật khẩu" công khai —
                                xem lib/admin/resources.ts:sendUserPasswordResetLink). Chỉ hiện
                                khi Sửa vì cần email đã tồn tại thật. */}
                            {isEditingUser && (
                                <div style={{ marginTop: 6 }}>
                                    {resetLinkStatus === "sent" ? (
                                        <span style={{ fontSize: 11.5, color: "var(--color-success)" }}>
                                            {t("admin.users.resetLinkSent", { email: form.email })}
                                        </span>
                                    ) : (
                                        <button
                                            type="button"
                                            className={styles.linkButton}
                                            disabled={resetLinkStatus === "sending" || !form.email}
                                            onClick={handleSendResetLink}
                                        >
                                            {resetLinkStatus === "sending"
                                                ? t("admin.users.sending")
                                                : t("admin.users.sendResetLink")}
                                        </button>
                                    )}
                                    {resetLinkStatus === "error" && (
                                        <p className={controls.error} style={{ marginTop: 4 }}>
                                            {resetLinkError}
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label} htmlFor="user-hotel">
                                {t("admin.users.hotel")}
                            </label>
                            {/* hotelId = null -> customer (mặc định). hotelId = 0 (hotel "Hệ
                                thống" — sentinel chỉ dành cho admin gốc do StartupRunner sinh ra)
                                không xuất hiện ở đây vì backend đã lọc khỏi danh sách `hotels`
                                lẫn chặn gán qua API này. Lúc SỬA, để nguyên "Giữ nguyên" nghĩa là
                                GIỮ NGUYÊN hotel hiện tại (chưa hỗ trợ bỏ gán về customer qua form này). */}
                            <HotelPicker
                                id="user-hotel"
                                value={form.hotelId}
                                onChange={(hotelId) => setForm({ ...form, hotelId })}
                                emptyLabel={isEditingUser ? keepHotelLabel : t("admin.users.noHotel")}
                            />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label}>{t("admin.users.role")}</label>
                            {/* Vai trò nằm chung form user, lưu bằng cùng nút "Cập nhật" — tách
                                nút riêng thì dễ bấm nhầm nút, làm role vừa chọn bị bỏ qua. Lúc
                                SỬA, dropdown prefill đúng role hiện tại
                                (khác hotelId — role cần thấy ngay giá trị đang có). Lúc TẠO, chọn
                                role ở đây thì FE tự gọi thêm 1 lần cập nhật ngay sau khi tạo xong
                                (POST /users public nên không nhận field này — xem
                                UserInput.roleId), vẫn chỉ 1 thao tác bấm "Tạo". */}
                            <select
                                className={controls.select}
                                value={form.roleId ?? ""}
                                onChange={(e) => setForm({ ...form, roleId: e.target.value ? Number(e.target.value) : null })}
                            >
                                <option value="">{isEditingUser ? t("admin.users.keepCurrent") : t("admin.users.noRole")}</option>
                                {roles.map((r) => (
                                    <option key={r.id} value={r.id}>
                                        {r.roleName}
                                    </option>
                                ))}
                            </select>
                            {roles.length === 0 && (
                                <span style={{ fontSize: 11.5, color: "var(--color-text-faint)" }}>
                                    {t("admin.users.noRolesHint")}
                                </span>
                            )}
                        </div>
                    </div>
                    {formError && <p className={controls.error}>{formError}</p>}
                    <div className={styles.formActions}>
                        <button type="submit" className={controls.button} disabled={saving}>
                            {saving ? t("common.saving") : isEditingUser ? t("common.update") : t("common.create")}
                        </button>
                        <button type="button" className={controls.buttonGhost} onClick={() => setShowForm(false)}>
                            {t("common.cancel")}
                        </button>
                    </div>
                </form>
            )}

            {listError && <p className={controls.error}>{t(listError)}</p>}

            <div className={styles.panel}>
                <div className={styles.tableWrap}>
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>{t("auth.fullNameLabel")}</th>
                                <th>Email</th>
                                <th>{t("auth.usernameLabel")}</th>
                                <th>{t("admin.users.colPhone")}</th>
                                <th>{t("admin.users.role")}</th>
                                <th>{t("admin.users.colHotel")}</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((u) => (
                                <tr key={u.id}>
                                    <td>{u.id}</td>
                                    <td>{u.fullName}</td>
                                    <td>{u.email}</td>
                                    <td>{u.username}</td>
                                    <td>{u.phone}</td>
                                    <td>{u.roleName ?? "—"}</td>
                                    <td>{hotelName(u.hotelId)}</td>
                                    <td>
                                        <div className={styles.rowActions}>
                                            <button type="button" className={styles.linkButton} onClick={() => openEdit(u)}>
                                                {t("common.edit")}
                                            </button>
                                            <button
                                                type="button"
                                                className={styles.linkButtonDanger}
                                                onClick={() => handleDelete(u.id)}
                                            >
                                                {t("common.delete")}
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {!loading && users.length === 0 && <p className={styles.emptyState}>{t("admin.users.empty")}</p>}
                    {loading && <p className={styles.emptyState}>{t("common.loading")}</p>}
                </div>
                <div className={styles.pagination}>
                    <button type="button" className={controls.buttonGhost} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                        {t("common.prev")}
                    </button>
                    <span>
                        {t("common.pageOf", { page, total: totalPages })}
                    </span>
                    <button
                        type="button"
                        className={controls.buttonGhost}
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => p + 1)}
                    >
                        {t("common.next")}
                    </button>
                </div>
            </div>
        </div>
    );
}
