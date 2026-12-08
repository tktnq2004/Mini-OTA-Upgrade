"use client";

import { useEffect, useRef, useState } from "react";
import controls from "@/styles/controls.module.css";
import styles from "@/components/admin/adminPage.module.css";
import ChipPicker from "@/components/admin/ChipPicker";
import { AdminApiError } from "@/lib/admin/apiClient";
import { createRole, deleteRole, derivePermissionCatalog, listRoles, replaceRolePermissions } from "@/lib/admin/resources";
import type { Permission, Role } from "@/lib/admin/types";
import { useLanguage } from "@/components/i18n/LanguageProvider";

const EMPTY_FORM = { roleName: "", description: "", level: 2, permissionIds: [] as number[] };

interface PermissionCheckboxGridProps {
    catalog: Permission[];
    selectedIds: number[];
    onChange: (ids: number[]) => void;
}

function PermissionCheckboxGrid({ catalog, selectedIds, onChange }: PermissionCheckboxGridProps) {
    const selected = new Set(selectedIds);
    const { t } = useLanguage();
    const modules = Array.from(new Set(catalog.map((p) => p.module))).sort();

    const toggle = (id: number) => {
        const next = new Set(selected);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        onChange(Array.from(next));
    };

    const toggleModule = (module: string, checked: boolean) => {
        const idsInModule = catalog.filter((p) => p.module === module).map((p) => p.id);
        const next = new Set(selected);
        for (const id of idsInModule) {
            if (checked) next.add(id);
            else next.delete(id);
        }
        onChange(Array.from(next));
    };

    return (
        <div className={styles.stack}>
            {modules.map((module) => {
                const permissionsInModule = catalog.filter((p) => p.module === module);
                const idsInModule = permissionsInModule.map((p) => p.id);
                const allSelected = idsInModule.length > 0 && idsInModule.every((id) => selected.has(id));
                return (
                    <div key={module}>
                        <label
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                fontSize: 12,
                                fontWeight: 700,
                                color: "var(--color-text)",
                                background: "var(--color-inset)",
                                border: "1px solid var(--color-border)",
                                borderRadius: "var(--radius-sm)",
                                padding: "6px 10px",
                                marginBottom: 8,
                                cursor: "pointer",
                            }}
                        >
                            <input type="checkbox" checked={allSelected} onChange={(e) => toggleModule(module, e.target.checked)} />
                            {t("admin.roles.moduleSelectAll", { module })}
                        </label>
                        <ChipPicker
                            items={permissionsInModule.map((p) => ({ id: p.id, name: p.permissionName }))}
                            selectedIds={selectedIds}
                            onToggle={toggle}
                        />
                    </div>
                );
            })}
            {catalog.length === 0 && <p className={styles.pickerEmpty}>{t("admin.roles.noPermissions")}</p>}
        </div>
    );
}

export default function RolesPage() {
    const [roles, setRoles] = useState<Role[]>([]);
    const { t } = useLanguage();
    const [loading, setLoading] = useState(true);
    const [listError, setListError] = useState("");

    const [form, setForm] = useState(EMPTY_FORM);
    const [formError, setFormError] = useState("");
    const [saving, setSaving] = useState(false);
    // null = form đang ở chế độ "Tạo role mới"; có giá trị = đang sửa quyền
    // của role đó (tái dùng cùng 1 form thay vì tạo form riêng cho Sửa).
    const [editingRoleId, setEditingRoleId] = useState<number | null>(null);
    // Thông báo ngắn sau khi chép quyền từ role khác (để biết form vừa bị thay bộ quyền).
    const [copyNotice, setCopyNotice] = useState("");
    const formRef = useRef<HTMLFormElement>(null);

    const load = () => {
        setLoading(true);
        listRoles()
            .then(setRoles)
            .catch((e) => setListError(e instanceof AdminApiError ? e.message : "admin.roles.loadFailed"))
            .finally(() => setLoading(false));
    };

    useEffect(load, []); // eslint-disable-line react-hooks/set-state-in-effect -- tải dữ liệu ban đầu từ API, một external system

    const permissionCatalog: Permission[] = derivePermissionCatalog(roles);

    const resetForm = () => {
        setEditingRoleId(null);
        setForm(EMPTY_FORM);
        setFormError("");
        setCopyNotice("");
    };

    // Chép bộ quyền của một role có sẵn vào form (thay toàn bộ quyền đang chọn) —
    // tạo role mới giống role cũ mà không phải tick lại từng quyền.
    const copyPermissionsFrom = (sourceId: number) => {
        const source = roles.find((r) => r.id === sourceId);
        if (!source) return;
        setForm((prev) => ({ ...prev, permissionIds: source.permissions.map((p) => p.id) }));
        setCopyNotice(t("admin.roles.copied", { count: source.permissions.length, role: source.roleName }));
    };

    // "Copy" từ bảng: mở form Tạo role mới, chỉ điền sẵn bộ quyền của role nguồn (tên,
    // level, mô tả để trống/mặc định như role mới bình thường).
    const startDuplicate = (role: Role) => {
        setEditingRoleId(null);
        setForm({ ...EMPTY_FORM, permissionIds: role.permissions.map((p) => p.id) });
        setFormError("");
        setCopyNotice(t("admin.roles.duplicated", { count: role.permissions.length, role: role.roleName }));
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    const startEditPermissions = (role: Role) => {
        setEditingRoleId(role.id);
        setForm({
            roleName: role.roleName,
            description: role.description ?? "",
            level: role.level,
            permissionIds: role.permissions.map((p) => p.id),
        });
        setFormError("");
        setCopyNotice("");
        // Form nằm ở đầu trang, bảng role ở dưới — cuộn lên để thấy form vừa
        // đổi sang nội dung của role được chọn.
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError("");
        setSaving(true);
        try {
            if (editingRoleId) {
                // roleName/description/level không sửa được (PATCH /roles/{id}
                // bên backend là stub luôn trả null) — chỉ bộ quyền là lưu thật.
                await replaceRolePermissions(editingRoleId, form.permissionIds);
            } else {
                if (!form.roleName.trim() || !form.level) {
                    setFormError(t("admin.roles.errorRequired"));
                    setSaving(false);
                    return;
                }
                await createRole(form);
            }
            resetForm();
            load();
        } catch (e) {
            setFormError(e instanceof AdminApiError ? e.message : editingRoleId ? t("admin.roles.updateFailed") : t("admin.roles.createFailed"));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: number) => {
        if (!confirm(t("admin.roles.confirmDelete", { id }))) return;
        try {
            await deleteRole(id);
            if (editingRoleId === id) resetForm();
            load();
        } catch (e) {
            setListError(e instanceof AdminApiError ? e.message : t("common.deleteFailed"));
        }
    };

    return (
        <div>
            <div className={styles.pageHeader}>
                <div>
                    <h1 className={styles.pageTitle}>{t("admin.roles.title")}</h1>
                    <p className={styles.pageSubtitle}>{t("admin.roles.subtitle")}</p>
                </div>
            </div>

            <div className={styles.stack}>
                <form ref={formRef} className={styles.card} onSubmit={handleSubmit}>
                    <h2 className={styles.cardTitle}>{editingRoleId ? t("admin.roles.editTitle", { id: editingRoleId }) : t("admin.roles.createTitle")}</h2>
                    {editingRoleId && (
                        <p style={{ fontSize: 11.5, color: "var(--color-text-faint)", marginTop: -6, marginBottom: 12 }}>
                            {t("admin.roles.editNotePrefix")} <code>PATCH /roles/&#123;id&#125;</code>{" "}
                            {t("admin.roles.editNoteSuffix")}
                        </p>
                    )}
                    <div className={styles.formGrid}>
                        <div className={controls.field}>
                            <label className={controls.label}>{t("admin.roles.name")}</label>
                            <input
                                className={controls.input}
                                value={form.roleName}
                                onChange={(e) => setForm({ ...form, roleName: e.target.value })}
                                placeholder="ROLE_STAFF"
                                disabled={!!editingRoleId}
                            />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label}>{t("admin.roles.levelLabel")}</label>
                            <input
                                className={controls.input}
                                type="number"
                                min={1}
                                value={form.level}
                                onChange={(e) => setForm({ ...form, level: Number(e.target.value) })}
                                disabled={!!editingRoleId}
                            />
                            {!editingRoleId && (
                                <span style={{ fontSize: 11.5, color: "var(--color-text-faint)" }}>
                                    {t("admin.roles.levelHint")}
                                </span>
                            )}
                        </div>
                        <div className={`${controls.field} ${styles.formGridFull}`}>
                            <label className={controls.label}>{t("partner.room.description")}</label>
                            <input
                                className={controls.input}
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                                disabled={!!editingRoleId}
                            />
                        </div>
                        <div className={`${controls.field} ${styles.formGridFull}`}>
                            <div className={styles.copyRow}>
                                <label className={controls.label}>
                                    {t("admin.roles.permissions")}{" "}
                                    <span className={styles.copyCount}>{t("admin.roles.selectedCount", { count: form.permissionIds.length })}</span>
                                </label>
                                <select
                                    className={`${controls.select} ${styles.copySelect}`}
                                    value=""
                                    aria-label={t("admin.roles.copyFromAria")}
                                    onChange={(e) => e.target.value && copyPermissionsFrom(Number(e.target.value))}
                                    disabled={roles.length === 0}
                                >
                                    <option value="">{t("admin.roles.copyFrom")}</option>
                                    {roles
                                        .filter((r) => r.id !== editingRoleId)
                                        .map((r) => (
                                            <option key={r.id} value={r.id}>
                                                {r.roleName} ({t("admin.roles.permissionCount", { count: r.permissions.length })})
                                            </option>
                                        ))}
                                </select>
                            </div>
                            {copyNotice && (
                                <p className={styles.copyNotice} role="status">
                                    {copyNotice}
                                </p>
                            )}
                            <PermissionCheckboxGrid
                                catalog={permissionCatalog}
                                selectedIds={form.permissionIds}
                                onChange={(permissionIds) => {
                                    setForm({ ...form, permissionIds });
                                    setCopyNotice("");
                                }}
                            />
                        </div>
                    </div>
                    {formError && <p className={controls.error}>{formError}</p>}
                    <div className={styles.formActions}>
                        <button type="submit" className={controls.button} disabled={saving}>
                            {saving ? t("common.saving") : editingRoleId ? t("admin.roles.savePermissions") : t("admin.roles.create")}
                        </button>
                        <button
                            type="button"
                            className={controls.buttonGhost}
                            onClick={() => setForm({ ...form, permissionIds: permissionCatalog.map((p) => p.id) })}
                        >
                            {t("admin.roles.selectAll")}
                        </button>
                        {form.permissionIds.length > 0 && (
                            <button type="button" className={controls.buttonGhost} onClick={() => setForm({ ...form, permissionIds: [] })}>
                                {t("admin.roles.clearAll")}
                            </button>
                        )}
                        {editingRoleId && (
                            <button type="button" className={controls.buttonGhost} onClick={resetForm}>
                                {t("common.cancel")}
                            </button>
                        )}
                    </div>
                </form>

                <div className={styles.panel}>
                    <div className={styles.tableWrap}>
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>{t("admin.roles.name")}</th>
                                    <th>Level</th>
                                    <th>{t("partner.room.description")}</th>
                                    <th>{t("admin.roles.permissions")}</th>
                                    <th></th>
                                </tr>
                            </thead>
                            <tbody>
                                {roles.map((r) => (
                                    <tr key={r.id}>
                                        <td>{r.id}</td>
                                        <td>{r.roleName}</td>
                                        <td>{r.level}</td>
                                        <td>{r.description}</td>
                                        <td>{t("admin.roles.permissionCount", { count: r.permissions.length })}</td>
                                        <td>
                                            <div className={styles.rowActions}>
                                                <button type="button" className={styles.linkButton} onClick={() => startEditPermissions(r)}>
                                                    {t("admin.roles.editPermissions")}
                                                </button>
                                                <button
                                                    type="button"
                                                    className={styles.linkButton}
                                                    onClick={() => startDuplicate(r)}
                                                    title={t("admin.roles.duplicateTitle")}
                                                >
                                                    Copy
                                                </button>
                                                <button type="button" className={styles.linkButtonDanger} onClick={() => handleDelete(r.id)}>
                                                    {t("common.delete")}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {!loading && roles.length === 0 && <p className={styles.emptyState}>{t("admin.roles.empty")}</p>}
                        {loading && <p className={styles.emptyState}>{t("common.loading")}</p>}
                    </div>
                    {listError && <p className={controls.error} style={{ padding: "0 14px 14px" }}>{t(listError)}</p>}
                </div>
            </div>
        </div>
    );
}
