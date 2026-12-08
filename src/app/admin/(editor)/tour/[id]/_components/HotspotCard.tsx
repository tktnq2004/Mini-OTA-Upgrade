"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon, CrosshairIcon, InfoIcon, TrashIcon, XIcon } from "@phosphor-icons/react";
import controls from "@/styles/controls.module.css";
import { TourKindIcon, WalkGlyph } from "@/components/panorama/TourIcons";
import { changesFloor, resolveNavKind } from "@/lib/tour/navKind";
import type { TourScene } from "@/lib/tour/types";
import type { HotspotDraft } from "../_lib/draft";
import { TOOL_LABEL_KEY, type PlaceTool, type TargetGroup } from "../_lib/tools";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import LangTabs, { type Lang } from "./LangTabs";
import TargetPicker from "./TargetPicker";
import styles from "../TourEditor.module.css";

interface HotspotCardProps {
  draft: HotspotDraft;
  tool: PlaceTool;
  current: TourScene;
  target: TourScene | undefined;
  targetInvalid: boolean;
  groups: TargetGroup[];
  /** Ảnh đích đã có lối quay về ảnh đang mở (theo dữ liệu đã lưu). */
  hasReturn: boolean;
  /** Nhãn do viewer tự đặt (cửa phòng, ra hành lang) — ô nhãn chỉ để đọc. */
  autoNamed: boolean;
  disabled: boolean;
  onChangeTarget: (sceneId: string) => void;
  onChange: (patch: Partial<HotspotDraft>) => void;
  onMove: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onClose: () => void;
}

const TOOL_ICON: Record<PlaceTool, React.ReactNode> = {
  WALK: <WalkGlyph size={16} />,
  DOOR: <TourKindIcon kind="DOOR" size={16} />,
  INFO: <InfoIcon size={16} weight="bold" />,
};

// Thẻ nổi trên ảnh khi chọn một điểm (thay cho cột thuộc tính bên phải): nơi đến chọn bằng ảnh nhỏ,
// một câu nói khách sẽ thấy gì, lối quay về, rồi Dời / Nhân bản / Xoá. Không còn ô yaw/pitch — kéo
// điểm trên ảnh để dời.
export default function HotspotCard(props: HotspotCardProps) {
  const { draft, tool, current, target, targetInvalid, groups, hasReturn, autoNamed, disabled } = props;
  const [lang, setLang] = useState<Lang>("vi");
  const { t } = useLanguage();
  const toolLabel = t(TOOL_LABEL_KEY[tool]);
  const isNav = draft.type === "NAVIGATION";

  return (
    <div className={styles.floatCard} role="dialog" aria-label={t("tour.card.pointAria", { tool: toolLabel })}>
      <div className={styles.floatCardHead}>
        <span className={styles.floatCardIcon}>{TOOL_ICON[tool]}</span>
        <span className={styles.floatCardTitle}>{toolLabel}</span>
        <button type="button" className={styles.iconButton} onClick={props.onClose} aria-label={t("tour.card.close")} title={`${t("common.close")} (Esc)`}>
          <XIcon size={15} weight="bold" />
        </button>
      </div>

      <div className={styles.floatCardBody}>
        {isNav && (
          <div className={controls.field}>
            <label className={controls.label}>{tool === "DOOR" ? t("tour.card.leadsTo") : t("tour.card.goesTo")}</label>
            <TargetPicker
              key={draft.key}
              value={target}
              invalid={targetInvalid}
              groups={groups}
              defaultOpen={!draft.targetSceneId}
              onChange={props.onChangeTarget}
            />
          </div>
        )}

        {isNav && target && !targetInvalid && <p className={styles.guestNote}>{t(guestSeesKey(draft, current, target))}</p>}

        {(!isNav || !autoNamed) && (
          <>
            <LangTabs
              value={lang}
              onChange={setLang}
              missing={{ en: !draft.nameEn.trim() || (draft.type === "INFO" && !draft.descriptionEn.trim()) }}
            />
            <div className={controls.field}>
              <label className={controls.label}>{isNav ? t("tour.card.guestLabel") : t("common.name")} {lang === "vi" ? "*" : "(EN)"}</label>
              <input
                className={controls.input}
                value={lang === "vi" ? draft.nameVi : draft.nameEn}
                onChange={(e) => props.onChange(lang === "vi" ? { nameVi: e.target.value } : { nameEn: e.target.value })}
                placeholder={lang === "vi" ? (isNav ? "vd. Nhà hàng, Lên tầng 2" : "vd. Quầy lễ tân") : isNav ? "e.g. Restaurant" : "e.g. Reception"}
              />
            </div>
            {!isNav && (
              <div className={controls.field}>
                <label className={controls.label}>{t("partner.room.description")} {lang === "en" && "(EN)"}</label>
                <textarea
                  className={styles.textarea}
                  value={lang === "vi" ? draft.descriptionVi : draft.descriptionEn}
                  onChange={(e) => props.onChange(lang === "vi" ? { descriptionVi: e.target.value } : { descriptionEn: e.target.value })}
                  placeholder={lang === "vi" ? t("tour.card.descPlaceholder") : ""}
                />
              </div>
            )}
          </>
        )}

        {isNav && target && !targetInvalid && (
          hasReturn ? (
            <p className={styles.returnOk}>
              <CheckIcon size={13} weight="bold" /> {t("tour.card.hasReturn", { scene: target.nameVi })}
            </p>
          ) : (
            <label className={styles.checkRow}>
              <input type="checkbox" checked={draft.withReturn ?? false} onChange={(e) => props.onChange({ withReturn: e.target.checked })} />
              {t("tour.card.autoReturn")}
            </label>
          )
        )}

        <div className={styles.actionRow}>
          <button type="button" className={styles.smallButton} disabled={disabled} onClick={props.onMove} title={t("tour.card.moveHint")}>
            <CrosshairIcon size={14} weight="bold" /> {t("tour.card.move")}
          </button>
          <button type="button" className={styles.smallButton} disabled={disabled} onClick={props.onDuplicate} title={`${t("tour.card.duplicate")} (Ctrl+D)`}>
            <CopyIcon size={14} weight="bold" /> {t("tour.card.duplicate")}
          </button>
          <button type="button" className={styles.smallButtonDanger} onClick={props.onRemove} title={`${t("common.delete")} (Delete)`}>
            <TrashIcon size={14} weight="bold" /> {t("common.delete")}
          </button>
        </div>
      </div>
    </div>
  );
}

// Một câu nói khách sẽ thấy điểm này thế nào — viewer suy ra từ chỗ đặt (docs/TOUR_360_NAVIGATION.md).
function guestSeesKey(draft: HotspotDraft, current: TourScene, target: TourScene): string {
  const kind = resolveNavKind(current, target, draft.pitch);
  if (kind === "WALK") return "tour.guestSees.walk";
  if (kind === "DOOR") return "tour.guestSees.door";
  if (kind === "EXIT") return "tour.guestSees.exit";
  return changesFloor(current.nameVi, target.nameVi, draft.nameVi) ? "tour.guestSees.stairs" : "tour.guestSees.portal";
}
