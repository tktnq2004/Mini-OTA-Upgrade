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
    listUserEmailDomains,
    listUsers,
    sendUserPasswordResetLink,
    updateUser,
} from "@/lib/admin/resources";
import type { AppUser, Role, UserInput } from "@/lib/admin/types";

const EMPTY_FORM: UserInput = { fullName: "", username: "", email: "", password: "", phone: "", hotelId: null, roleId: null };

export default function UsersPage() {
    const [users, setUsers] = useState<AppUser[]>([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    // query = chữ đang gõ; appliedQuery = chữ đã bấm "Tìm" (mới gửi lên API).
    const [query, setQuery] = useState("");
    const [appliedQuery, setAppliedQuery] = useState("");
    // Bộ lọc dropdown (docs/user-search.md) — đổi là áp ngay, về trang 1.
    const [emailDomain, setEmailDomain] = useState("");
    const [roleFilter, setRoleFilter] = useState<number | null>(null);
    const [emailDomains, setEmailDomains] = useState<string[]>([]);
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
        // Dùng chung cho dropdown vai trò ở form Sửa/Tạo LẪN dropdown lọc vai trò.
        listRoles()
            .then(setRoles)
            .catch(() => setRoles([]));
        // Nguồn cho dropdown lọc domain — lỗi thì dropdown chỉ còn "Tất cả".
        listUserEmailDomains()
            .then(setEmailDomains)
            .catch(() => setEmailDomains([]));
    }, []);

    const load = () => {
        setLoading(true);
        setListError("");
        listUsers({ page, size: 10, emailName: appliedQuery, emailDomain, roleId: roleFilter })
            .then((res) => {
                setUsers(res.result);
                setTotalPages(res.meta.totalPages || 1);
            })
            .catch((e) => setListError(e instanceof AdminApiError ? e.message : "Không tải được danh sách"))
            .finally(() => setLoading(false));
    };

    useEffect(load, [page, appliedQuery, emailDomain, roleFilter]); // eslint-disable-line react-hooks/set-state-in-effect -- tải dữ liệu từ API (external system); query chỉ áp khi bấm Tìm (handleSearchSubmit), không tải lại mỗi lần gõ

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
        // Đổi state rồi để useEffect tải lại; nếu không có gì đổi (bấm Tìm lại
        // y hệt) thì tự tải lại để vẫn có phản hồi.
        if (page === 1 && query === appliedQuery) {
            load();
            return;
        }
        setAppliedQuery(query);
        setPage(1);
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
            setFormError("Vui lòng nhập đủ thông tin bắt buộc" + (isEditingUser ? "" : ", kể cả mật khẩu"));
            return;
        }
        if (isEditingUser && !editingId) {
            setFormError("Thiếu User ID.");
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
                    setFormError("Không có gì để cập nhật.");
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
                            `Đã tạo user nhưng gán role thất bại: ${
                                roleErr instanceof AdminApiError ? roleErr.message : "Lỗi không xác định"
                            }`
                        );
                        return;
                    }
                }
            }
            setShowForm(false);
            load();
        } catch (e) {
            setFormError(e instanceof AdminApiError ? e.message : "Lưu thất bại");
        } finally {
            setSaving(false);
        }
    };

    const hotelName = (hotelId?: number | null) =>
        hotelId ? (hotelNames[hotelId] ?? `#${hotelId}`) : "—";

    // Hotel hiện tại của user đang sửa, để ô chọn nói rõ "giữ nguyên" là giữ hotel nào.
    const editingHotelId = users.find((u) => u.id === editingId)?.hotelId;
    const keepHotelLabel = editingHotelId ? `— Giữ nguyên: ${hotelName(editingHotelId)} —` : "— Giữ nguyên —";

    const handleSendResetLink = async () => {
        setResetLinkStatus("sending");
        setResetLinkError("");
        try {
            await sendUserPasswordResetLink(form.email);
            setResetLinkStatus("sent");
        } catch (e) {
            setResetLinkStatus("error");
            setResetLinkError(e instanceof AdminApiError ? e.message : "Gửi link thất bại");
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm("Xoá người dùng này?")) return;
        try {
            await deleteUser(id);
            load();
        } catch (e) {
            setListError(e instanceof AdminApiError ? e.message : "Xoá thất bại");
        }
    };

    return (
        <div>
            <div className={styles.pageHeader}>
                <div>
                    <h1 className={styles.pageTitle}>Người dùng</h1>
                    <p className={styles.pageSubtitle}>Danh sách tài khoản trong hệ thống.</p>
                </div>
                <button type="button" className={controls.button} onClick={openCreate}>
                    Thêm người dùng
                </button>
            </div>

            <form className={styles.toolbar} onSubmit={handleSearchSubmit}>
                {/* Backend khớp PHẦN ĐẦU email (prefix), không phải "chứa". */}
                <input
                    className={`${controls.input} ${styles.searchInput}`}
                    placeholder="Email bắt đầu bằng..."
                    aria-label="Lọc theo phần đầu email"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />
                <select
                    className={`${controls.select} ${styles.toolbarFilter}`}
                    aria-label="Lọc theo domain email"
                    value={emailDomain}
                    onChange={(e) => {
                        setEmailDomain(e.target.value);
                        setPage(1);
                    }}
                >
                    <option value="">— Tất cả domain —</option>
                    {emailDomains.map((d) => (
                        <option key={d} value={d}>
                            @{d}
                        </option>
                    ))}
                </select>
                <select
                    className={`${controls.select} ${styles.toolbarFilter}`}
                    aria-label="Lọc theo vai trò"
                    value={roleFilter ?? ""}
                    onChange={(e) => {
                        setRoleFilter(e.target.value ? Number(e.target.value) : null);
                        setPage(1);
                    }}
                >
                    <option value="">— Tất cả vai trò —</option>
                    {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                            {r.roleName}
                        </option>
                    ))}
                </select>
                <button type="submit" className={controls.buttonGhost}>
                    Tìm
                </button>
            </form>

            {showForm && (
                <form className={styles.card} onSubmit={handleSubmit} style={{ marginBottom: 16 }}>
                    <h2 className={styles.cardTitle}>
                        {isEditingUser ? `Sửa${editingId ? ` #${editingId}` : ""}` : "Thêm người dùng"}
                    </h2>
                    <div className={styles.formGrid}>
                        <div className={controls.field}>
                            <label className={controls.label}>Họ tên</label>
                            <input className={controls.input} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label}>Username</label>
                            <input className={controls.input} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label}>Email</label>
                            <input className={controls.input} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label}>Số điện thoại</label>
                            <input className={controls.input} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label}>{isEditingUser ? "Mật khẩu mới (để trống nếu không đổi)" : "Mật khẩu"}</label>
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
                                            Đã gửi link đặt lại mật khẩu tới {form.email}
                                        </span>
                                    ) : (
                                        <button
                                            type="button"
                                            className={styles.linkButton}
                                            disabled={resetLinkStatus === "sending" || !form.email}
                                            onClick={handleSendResetLink}
                                        >
                                            {resetLinkStatus === "sending"
                                                ? "Đang gửi..."
                                                : "Gửi link đặt lại mật khẩu"}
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
                                Khách sạn phụ trách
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
                                emptyLabel={isEditingUser ? keepHotelLabel : "— Không gán khách sạn (customer) —"}
                            />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label}>Vai trò</label>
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
                                <option value="">{isEditingUser ? "— Giữ nguyên —" : "— Chưa gán role —"}</option>
                                {roles.map((r) => (
                                    <option key={r.id} value={r.id}>
                                        {r.roleName}
                                    </option>
                                ))}
                            </select>
                            {roles.length === 0 && (
                                <span style={{ fontSize: 11.5, color: "var(--color-text-faint)" }}>
                                    Chưa có role nào — tạo ở trang Phân quyền trước.
                                </span>
                            )}
                        </div>
                    </div>
                    {formError && <p className={controls.error}>{formError}</p>}
                    <div className={styles.formActions}>
                        <button type="submit" className={controls.button} disabled={saving}>
                            {saving ? "Đang lưu..." : isEditingUser ? "Cập nhật" : "Tạo"}
                        </button>
                        <button type="button" className={controls.buttonGhost} onClick={() => setShowForm(false)}>
                            Huỷ
                        </button>
                    </div>
                </form>
            )}

            {listError && <p className={controls.error}>{listError}</p>}

            <div className={styles.panel}>
                <div className={styles.tableWrap}>
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Họ tên</th>
                                <th>Email</th>
                                <th>Username</th>
                                <th>SĐT</th>
                                <th>Vai trò</th>
                                <th>Khách sạn</th>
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
                                                Sửa
                                            </button>
                                            <button
                                                type="button"
                                                className={styles.linkButtonDanger}
                                                onClick={() => handleDelete(u.id)}
                                            >
                                                Xoá
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {!loading && users.length === 0 && <p className={styles.emptyState}>Không có người dùng nào</p>}
                    {loading && <p className={styles.emptyState}>Đang tải...</p>}
                </div>
                <div className={styles.pagination}>
                    <button type="button" className={controls.buttonGhost} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                        Trước
                    </button>
                    <span>
                        Trang {page}/{totalPages}
                    </span>
                    <button
                        type="button"
                        className={controls.buttonGhost}
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => p + 1)}
                    >
                        Sau
                    </button>
                </div>
            </div>
        </div>
    );
}
