import { ArrowSquareOutIcon } from "@phosphor-icons/react";
import styles from "../TourEditor.module.css";
import { useLanguage } from "@/components/i18n/LanguageProvider";

// Sân khấu khi khách sạn chưa có panorama nào — chỉ dẫn sang trang quản lý để upload.
export default function EmptyStage({ hotelId }: { hotelId: number }) {
  const { t } = useLanguage();
  return (
    <div className={styles.emptyStage}>
      <p className={styles.emptyTitle}>{t("tour.empty.title")}</p>
      <p className={styles.hint} style={{ maxWidth: 400 }}>
        {t("tour.empty.hint")}
      </p>
      <a
        className={styles.primaryButton}
        href={`/admin/hotels/${hotelId}`}
        target="_blank"
        rel="noopener noreferrer"
        style={{ textDecoration: "none" }}
      >
        {t("tour.empty.openHotel")}
        <ArrowSquareOutIcon size={14} weight="bold" />
      </a>
    </div>
  );
}
