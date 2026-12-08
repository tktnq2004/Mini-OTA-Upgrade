"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { CaretDownIcon, WarningIcon } from "@phosphor-icons/react";
import type { TourScene } from "@/lib/tour/types";
import type { TargetGroup } from "../_lib/tools";
import styles from "../TourEditor.module.css";
import { useLanguage } from "@/components/i18n/LanguageProvider";

interface TargetPickerProps {
  value: TourScene | undefined;
  /** Đích đang lưu không còn hợp lệ (đã bị xoá / sai luật). */
  invalid: boolean;
  groups: TargetGroup[];
  /** Mở sẵn danh sách (điểm vừa đặt, chưa có nơi đến). */
  defaultOpen?: boolean;
  onChange: (sceneId: string) => void;
}

// Chọn nơi đến bằng ảnh nhỏ thay cho <select> chữ: người dựng tour nhận ra chỗ bằng mắt nhanh hơn
// đọc tên. Danh sách đã lọc + xếp theo nút đang dùng (lib targetGroups).
export default function TargetPicker({ value, invalid, groups, defaultOpen, onChange }: TargetPickerProps) {
  const [open, setOpen] = useState(Boolean(defaultOpen));
  const { t } = useLanguage();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", esc, true);
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", esc, true);
    };
  }, [open]);

  const empty = groups.every((g) => g.scenes.length === 0);

  return (
    <div className={styles.picker} ref={rootRef}>
      <button type="button" className={invalid ? styles.pickerButtonWarn : styles.pickerButton} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        {value && !invalid ? (
          <>
            <span className={styles.pickerThumb}>
              <Image src={value.imageUrl} alt="" fill sizes="56px" className={styles.sceneThumb} />
            </span>
            <span className={styles.pickerName}>{value.nameVi}</span>
          </>
        ) : invalid ? (
          <span className={styles.pickerPlaceholder}>
            <WarningIcon size={14} weight="fill" /> {t("tour.picker.invalid")}
          </span>
        ) : (
          <span className={styles.pickerPlaceholder}>{t("tour.picker.placeholder")}</span>
        )}
        <CaretDownIcon size={12} weight="bold" />
      </button>

      {open && (
        <div className={styles.pickerList} role="listbox">
          {empty && <p className={styles.hint} style={{ padding: 10 }}>{t("tour.picker.empty")}</p>}
          {groups.map((group) => (
            <div key={group.label}>
              <p className={styles.pickerGroup}>{group.label}</p>
              {group.scenes.map((scene) => (
                <button
                  key={scene.id}
                  type="button"
                  role="option"
                  aria-selected={scene.id === value?.id}
                  className={scene.id === value?.id ? styles.pickerOptionActive : styles.pickerOption}
                  onClick={() => {
                    onChange(scene.id);
                    setOpen(false);
                  }}
                >
                  <span className={styles.pickerThumb}>
                    <Image src={scene.imageUrl} alt="" fill sizes="56px" className={styles.sceneThumb} />
                  </span>
                  <span className={styles.pickerName}>{scene.nameVi}</span>
                  {scene.entry && <span className={styles.badge}>{t("tour.rail.start")}</span>}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
