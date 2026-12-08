"use client";

import NameIconManager from "@/components/admin/NameIconManager";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { createView, deleteView, listViews, updateView } from "@/lib/admin/resources";

export default function ViewsPage() {
    const { t } = useLanguage();
    return (
        <NameIconManager
            title={t("admin.views.title")}
            subtitle={t("admin.views.subtitle")}
            list={listViews}
            create={createView}
            update={updateView}
            remove={deleteView}
        />
    );
}
