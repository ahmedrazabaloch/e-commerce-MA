"use client";

import { useEffect, useId, useRef, useState } from "react";
import type {
  HomepageContentDisplayMode,
  HomepageContentSectionKey,
  HomepageContentTone,
} from "@/generated/prisma/client";
import {
  AdminButton,
  AdminField,
  AdminPanel,
  StatusBadge,
  adminInputClass,
} from "@/components/admin/ui";
import {
  HomepageVisualSlot,
  type ComingSoonVariant,
} from "@/components/storefront/coming-soon-panel";
import { HOMEPAGE_CONTENT_IMAGE_MAX_BYTES } from "@/modules/storefront/homepage-content/constants";
import type {
  HomepageContentItemDto,
  StorefrontHomepageContentSlot,
} from "@/modules/storefront/homepage-content/dto";

const SECTION_VARIANT: Record<HomepageContentSectionKey, ComingSoonVariant> = {
  JUST_FROM_ATELIER: "atelier-banner",
  TEMPLATE_PREVIEW: "study-card",
  PRIVATE_APPOINTMENTS: "appointments-card",
  BRAND_INTRODUCTION: "brand-dark",
};

const FIELD_COPY: Record<
  HomepageContentSectionKey,
  {
    eyebrowLabel: string;
    titleLabel: string;
    descriptionLabel: string;
    supportingLabel: string;
    supportingMultiline?: boolean;
  }
> = {
  JUST_FROM_ATELIER: {
    eyebrowLabel: "Banner eyebrow",
    titleLabel: "Banner heading",
    descriptionLabel: "Banner description",
    supportingLabel: "Optional sub-note",
  },
  TEMPLATE_PREVIEW: {
    eyebrowLabel: "Category / template eyebrow",
    titleLabel: "Card title (required)",
    descriptionLabel: "Card short description",
    supportingLabel: "Extended study note (optional)",
  },
  PRIVATE_APPOINTMENTS: {
    eyebrowLabel: "Left column eyebrow",
    titleLabel: "Section heading",
    descriptionLabel: "Booking description",
    supportingLabel: "Coming Soon panel label",
  },
  BRAND_INTRODUCTION: {
    eyebrowLabel: "Right column eyebrow",
    titleLabel: "Brand heading",
    descriptionLabel: "Brand story paragraph",
    supportingLabel: "Left panel quote (lines separated by Enter)",
    supportingMultiline: true,
  },
};

export type HomepageContentItemDraft = {
  isEnabled: boolean;
  displayMode: HomepageContentDisplayMode;
  tone: HomepageContentTone;
  eyebrow: string;
  title: string;
  description: string;
  supportingText: string;
  imageAlt: string;
  imageObjectPosition: string;
};

function draftFromDto(item: HomepageContentItemDto): HomepageContentItemDraft {
  return {
    isEnabled: item.isEnabled,
    displayMode: item.displayMode,
    tone: item.tone,
    eyebrow: item.eyebrow ?? "",
    title: item.title ?? "",
    description: item.description ?? "",
    supportingText: item.supportingText ?? "",
    imageAlt: item.imageAlt ?? "",
    imageObjectPosition: item.imageObjectPosition,
  };
}

function toLivePreviewSlot(
  item: HomepageContentItemDto,
  draft: HomepageContentItemDraft,
): StorefrontHomepageContentSlot {
  const showImage = draft.displayMode === "IMAGE" && item.hasImage;
  return {
    id: item.id,
    sectionKey: item.sectionKey,
    slotKey: item.slotKey,
    sortOrder: item.sortOrder,
    isEnabled: draft.isEnabled,
    displayMode: showImage ? "IMAGE" : "PLACEHOLDER",
    tone: draft.tone,
    eyebrow: draft.eyebrow.trim() || null,
    title: draft.title.trim() || null,
    description: draft.description.trim() || null,
    supportingText: draft.supportingText.trim() || null,
    imageAlt: draft.imageAlt.trim() || null,
    imageObjectPosition: draft.imageObjectPosition || "50% 50%",
    srcWebp: showImage ? item.adminPreviewPath : null,
    srcAvif: null,
  };
}

function formatBytes(bytes: number | null): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function HomepageContentItemEditor({
  item,
  badgeLabel,
  schemaReady,
  pending,
  canMoveUp,
  canMoveDown,
  confirmDelete,
  onSave,
  onUploadImage,
  onRemoveImage,
  onMove,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  item: HomepageContentItemDto;
  badgeLabel: string;
  schemaReady: boolean;
  pending: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  confirmDelete?: boolean;
  onSave: (itemId: string, draft: HomepageContentItemDraft) => void;
  onUploadImage: (itemId: string, file: File, imageAlt: string) => void;
  onRemoveImage: (itemId: string) => void;
  onMove?: (direction: "up" | "down") => void;
  onRequestDelete?: () => void;
  onCancelDelete?: () => void;
  onConfirmDelete?: () => void;
}) {
  const baseId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<HomepageContentItemDraft>(() =>
    draftFromDto(item),
  );
  const [localValidationError, setLocalValidationError] = useState<
    string | null
  >(null);

  useEffect(() => {
    setDraft(draftFromDto(item));
    setLocalValidationError(null);
  }, [item]);

  const variant = SECTION_VARIANT[item.sectionKey];
  const labels = FIELD_COPY[item.sectionKey];
  const previewSlot = toLivePreviewSlot(item, draft);
  const isTemplateCard = item.sectionKey === "TEMPLATE_PREVIEW";
  const disabled = pending || !schemaReady;

  function handleSaveClick() {
    setLocalValidationError(null);
    if (isTemplateCard && !draft.title.trim()) {
      setLocalValidationError("Card title is required.");
      return;
    }
    if (draft.displayMode === "IMAGE" && !item.hasImage) {
      setLocalValidationError(
        "Upload an image before switching display mode to Image.",
      );
      return;
    }
    onSave(item.id, draft);
  }

  function handleFileChange(file: File | undefined) {
    if (!file) return;
    setLocalValidationError(null);
    if (file.size <= 0 || file.size > HOMEPAGE_CONTENT_IMAGE_MAX_BYTES) {
      setLocalValidationError(
        "Selected file exceeds the 12 MB homepage content limit.",
      );
      return;
    }
    onUploadImage(item.id, file, draft.imageAlt);
  }

  return (
    <AdminPanel className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-foreground text-sm font-semibold">
            {badgeLabel}
          </span>
          <StatusBadge
            status={draft.isEnabled ? "ACTIVE" : "UNPUBLISHED"}
            label={draft.isEnabled ? "Enabled" : "Disabled"}
          />
          <StatusBadge
            status={draft.displayMode === "IMAGE" ? "PUBLISHED" : "DRAFT"}
            label={
              draft.displayMode === "IMAGE" ? "Image mode" : "Coming Soon"
            }
          />
          <span className="text-muted-foreground text-xs">{draft.tone}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isTemplateCard && onMove ? (
            <>
              <AdminButton
                type="button"
                variant="secondary"
                disabled={disabled || !canMoveUp}
                onClick={() => onMove("up")}
              >
                Move up
              </AdminButton>
              <AdminButton
                type="button"
                variant="secondary"
                disabled={disabled || !canMoveDown}
                onClick={() => onMove("down")}
              >
                Move down
              </AdminButton>
            </>
          ) : null}

          {isTemplateCard && onRequestDelete ? (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <AdminButton
                  type="button"
                  variant="danger"
                  disabled={disabled}
                  onClick={onConfirmDelete}
                >
                  Confirm delete
                </AdminButton>
                <AdminButton
                  type="button"
                  variant="secondary"
                  disabled={disabled}
                  onClick={onCancelDelete}
                >
                  Cancel
                </AdminButton>
              </div>
            ) : (
              <AdminButton
                type="button"
                variant="danger"
                disabled={disabled}
                onClick={onRequestDelete}
              >
                Delete card
              </AdminButton>
            )
          ) : null}
        </div>
      </div>

      {localValidationError ? (
        <p
          role="alert"
          className="border-destructive/30 bg-destructive/10 text-destructive rounded-sm border px-3 py-2 text-sm"
        >
          {localValidationError}
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <AdminField
              label="Visibility"
              htmlFor={`${baseId}-enabled`}
              hint="Controls storefront visibility"
            >
              <select
                id={`${baseId}-enabled`}
                className={adminInputClass}
                value={draft.isEnabled ? "enabled" : "disabled"}
                disabled={disabled}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    isEnabled: event.target.value === "enabled",
                  }))
                }
              >
                <option value="enabled">Enabled</option>
                <option value="disabled">Disabled</option>
              </select>
            </AdminField>

            <AdminField
              label="Display mode"
              htmlFor={`${baseId}-mode`}
              hint={
                item.hasImage
                  ? "Switch between photo and Coming Soon"
                  : "Upload image first to enable Image mode"
              }
            >
              <select
                id={`${baseId}-mode`}
                className={adminInputClass}
                value={draft.displayMode}
                disabled={disabled}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    displayMode: event.target
                      .value as HomepageContentDisplayMode,
                  }))
                }
              >
                <option value="PLACEHOLDER">Coming Soon placeholder</option>
                <option value="IMAGE" disabled={!item.hasImage}>
                  Uploaded image
                </option>
              </select>
            </AdminField>

            <AdminField
              label="Panel tone"
              htmlFor={`${baseId}-tone`}
              hint="Ivory, Champagne, or Espresso"
            >
              <select
                id={`${baseId}-tone`}
                className={adminInputClass}
                value={draft.tone}
                disabled={disabled}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    tone: event.target.value as HomepageContentTone,
                  }))
                }
              >
                <option value="IVORY">Warm Ivory</option>
                <option value="CHAMPAGNE">Champagne Beige</option>
                <option value="ESPRESSO">Deep Espresso</option>
              </select>
            </AdminField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <AdminField label={labels.eyebrowLabel} htmlFor={`${baseId}-eye`}>
              <input
                id={`${baseId}-eye`}
                type="text"
                maxLength={80}
                className={adminInputClass}
                disabled={disabled}
                value={draft.eyebrow}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, eyebrow: event.target.value }))
                }
              />
            </AdminField>

            <AdminField label={labels.titleLabel} htmlFor={`${baseId}-title`}>
              <input
                id={`${baseId}-title`}
                type="text"
                maxLength={160}
                className={adminInputClass}
                disabled={disabled}
                value={draft.title}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, title: event.target.value }))
                }
              />
            </AdminField>
          </div>

          <AdminField label={labels.descriptionLabel} htmlFor={`${baseId}-desc`}>
            <textarea
              id={`${baseId}-desc`}
              rows={3}
              maxLength={600}
              className={adminInputClass}
              disabled={disabled}
              value={draft.description}
              onChange={(event) =>
                setDraft((prev) => ({
                  ...prev,
                  description: event.target.value,
                }))
              }
            />
          </AdminField>

          <AdminField
            label={labels.supportingLabel}
            htmlFor={`${baseId}-support`}
          >
            {labels.supportingMultiline ? (
              <textarea
                id={`${baseId}-support`}
                rows={2}
                maxLength={400}
                className={adminInputClass}
                disabled={disabled}
                value={draft.supportingText}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    supportingText: event.target.value,
                  }))
                }
              />
            ) : (
              <input
                id={`${baseId}-support`}
                type="text"
                maxLength={400}
                className={adminInputClass}
                disabled={disabled}
                value={draft.supportingText}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    supportingText: event.target.value,
                  }))
                }
              />
            )}
          </AdminField>

          <div className="border-border/80 bg-muted/20 space-y-4 rounded-sm border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-foreground text-xs font-medium tracking-wider uppercase">
                  Editorial Image Media
                </p>
                <p className="text-muted-foreground text-xs">
                  {item.hasImage
                    ? `${item.imageWidth ?? "?"}×${item.imageHeight ?? "?"} · ${item.imageOriginalMime ?? "image"} · ${formatBytes(item.imageOriginalBytes)}`
                    : "JPEG, PNG, or WebP up to 12 MB (converted to WebP & AVIF)."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    handleFileChange(file);
                  }}
                />
                <AdminButton
                  type="button"
                  variant="secondary"
                  disabled={disabled}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {item.hasImage ? "Replace image" : "Upload image"}
                </AdminButton>
                {item.hasImage ? (
                  <AdminButton
                    type="button"
                    variant="danger"
                    disabled={disabled}
                    onClick={() => onRemoveImage(item.id)}
                  >
                    Remove image
                  </AdminButton>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField label="Image alt text" htmlFor={`${baseId}-alt`}>
                <input
                  id={`${baseId}-alt`}
                  type="text"
                  maxLength={240}
                  className={adminInputClass}
                  disabled={disabled}
                  value={draft.imageAlt}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      imageAlt: event.target.value,
                    }))
                  }
                />
              </AdminField>

              <AdminField
                label="Focal point"
                htmlFor={`${baseId}-focal`}
                hint="e.g. 50% 50% or center / top"
              >
                <input
                  id={`${baseId}-focal`}
                  type="text"
                  maxLength={32}
                  className={adminInputClass}
                  disabled={disabled}
                  value={draft.imageObjectPosition}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      imageObjectPosition: event.target.value,
                    }))
                  }
                />
              </AdminField>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <AdminButton
              type="button"
              disabled={disabled}
              onClick={handleSaveClick}
            >
              {pending ? "Saving…" : "Save changes"}
            </AdminButton>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-muted-foreground text-xs font-medium tracking-[0.16em] uppercase">
              Live visual preview
            </p>
            {!draft.isEnabled ? (
              <span className="text-muted-foreground text-xs">
                Hidden on public storefront
              </span>
            ) : null}
          </div>

          <div className="border-border/70 bg-background rounded-sm border p-4">
            <div className={!draft.isEnabled ? "opacity-55" : undefined}>
              <HomepageVisualSlot
                slot={previewSlot}
                variant={variant}
                previewSrcOverride={
                  draft.displayMode === "IMAGE" ? item.adminPreviewPath : null
                }
              />
            </div>

            {isTemplateCard ? (
              <div className="mt-3 space-y-1 px-0.5">
                <p className="font-display text-lg leading-tight text-stone-900">
                  {draft.title.trim() || "Untitled Study"}
                </p>
                {draft.eyebrow.trim() ? (
                  <p className="text-[0.65rem] tracking-[0.18em] text-stone-500 uppercase">
                    {draft.eyebrow.trim()}
                  </p>
                ) : null}
                {draft.description.trim() ? (
                  <p className="text-sm text-stone-600">
                    {draft.description.trim()}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </AdminPanel>
  );
}
