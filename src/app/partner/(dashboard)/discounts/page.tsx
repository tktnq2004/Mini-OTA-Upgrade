"use client";

import controls from "@/styles/controls.module.css";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import DiscountTag from "@/components/DiscountTag/DiscountTag";
import DiscountForm from "@/components/discounts/DiscountForm";
import { STATUS_LABEL_KEY, statusOf, type DiscountStatus } from "@/components/discounts/discountRules";
import { useDiscountManager } from "@/components/discounts/useDiscountManager";
import { formatDateVn } from "@/lib/format";
import styles from "../../partner.module.css";
import page from "./discounts.module.css";

const STATUS_TONE: Record<DiscountStatus, string> = {
    running: styles.toneSuccess,
    upcoming: styles.toneInfo,
    ended: styles.toneNeutral,
    paused: styles.toneWarning,
};

// Khuyến mãi của hotel mình — cùng logic với trang admin (useDiscountManager), backend
// tự giới hạn về hotel của owner/staff.
export default function PartnerDiscountsPage() {
    const { t, language } = useLanguage();
    const m = useDiscountManager();
    const { list, formState } = m;

    if (m.accessError) return <p className={controls.error}>{t(m.accessError)}</p>;

    return (
        <div>
            <header className={styles.header}>
                <div>
                    <h1 className={styles.title}>{t("partner.discounts.title")}</h1>
                    <p className={styles.subtitle}>{t("partner.discounts.subtitle")}</p>
                </div>
                {m.permissions.canCreate && (
                    <button type="button" className={controls.button} onClick={m.openCreate} disabled={!m.ready}>
                        {t("partner.discounts.create")}
                    </button>
                )}
            </header>

            <form className={styles.toolbar} onSubmit={list.search}>
                <input
                    type="search"
                    className={`${controls.input} ${styles.compactInput}`}
                    placeholder={t("discounts.searchPlaceholder")}
                    aria-label={t("partner.discounts.searchAria")}
                    value={list.query}
                    onChange={(e) => list.setQuery(e.target.value)}
                />
                <button type="submit" className={controls.buttonGhost}>
                    {t("common.search")}
                </button>
            </form>

            {list.error && <p className={controls.error}>{list.error}</p>}

            <div className={styles.split}>
                <section className={`${styles.stack} ${styles.splitMain}`} aria-label={t("partner.discounts.listAria")}>
                    {list.discounts.length === 0 && (
                        <p className={`${styles.cardFlush} ${styles.empty}`}>
                            {list.loading ? t("common.loading") : t("partner.discounts.empty")}
                        </p>
                    )}
                    {list.discounts.map((d) => {
                        const status = statusOf(d, m.today);
                        return (
                            <article key={d.id} className={page.card}>
                                <DiscountTag discount={d} />
                                <div className={page.info}>
                                    <h2 className={page.name}>{d.name}</h2>
                                    <p className={page.meta}>
                                        {formatDateVn(d.startDate, language)} – {formatDateVn(d.endDate, language)}
                                    </p>
                                    <p className={page.meta}>{t("partner.discounts.appliesTo", { rooms: m.roomsLabel(d) })}</p>
                                </div>
                                <span className={`${styles.badge} ${STATUS_TONE[status]}`}>{t(STATUS_LABEL_KEY[status])}</span>
                                <div className={page.actions}>
                                    {m.permissions.canUpdate && (
                                        <button type="button" className={controls.buttonGhost} onClick={() => m.startEdit(d)}>
                                            {t("common.edit")}
                                        </button>
                                    )}
                                    {m.permissions.canUpdate && status !== "ended" && (
                                        <button type="button" className={controls.buttonGhost} onClick={() => m.toggleActive(d)}>
                                            {d.active ? t("common.turnOff") : t("common.turnOn")}
                                        </button>
                                    )}
                                    {m.permissions.canDelete && (
                                        <button
                                            type="button"
                                            className={styles.dangerButton}
                                            onClick={() => m.remove(d)}
                                            aria-label={t("common.deleteNamed", { name: d.name })}
                                        >
                                            {t("common.delete")}
                                        </button>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                    {list.totalPages > 1 && (
                        <div className={page.pager}>
                            <button
                                type="button"
                                className={controls.buttonGhost}
                                disabled={list.pageNo <= 1}
                                onClick={() => list.setPageNo(list.pageNo - 1)}
                            >
                                {t("common.prev")}
                            </button>
                            <span>
                                {t("common.pageOf", { page: list.pageNo, total: list.totalPages })}
                            </span>
                            <button
                                type="button"
                                className={controls.buttonGhost}
                                disabled={list.pageNo >= list.totalPages}
                                onClick={() => list.setPageNo(list.pageNo + 1)}
                            >
                                {t("common.next")}
                            </button>
                        </div>
                    )}
                </section>

                {formState.showForm && (
                    <div className={styles.splitSide}>
                        <DiscountForm
                            form={formState.form}
                            onChange={formState.setForm}
                            scopeAll={formState.scopeAll}
                            onScopeAllChange={formState.setScopeAll}
                            editingId={formState.editingId}
                            canPickHotel={false}
                            hotels={m.hotels}
                            onHotelChange={m.changeFormHotel}
                            rooms={formState.rooms}
                            error={formState.error}
                            saving={formState.saving}
                            onSubmit={m.submit}
                            onCancel={m.closeForm}
                        />
                    </div>
                )}
            </div>
        </div>
    );
}
