"use client";

import NameIconManager from "@/components/admin/NameIconManager";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { createAmenity, deleteAmenity, listAmenities, updateAmenity } from "@/lib/admin/resources";

export default function AmenitiesPage() {
    const { t } = useLanguage();
    return (
        <NameIconManager
            title={t("admin.amenities.title")}
            subtitle={t("admin.amenities.subtitle")}
            list={listAmenities}
            create={createAmenity}
            update={updateAmenity}
            remove={deleteAmenity}
        />
    );
}
