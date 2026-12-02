"use client";

import {
  useCallback,
  useId,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  notifyAdminMutationFailure,
  notifyAdminMutationSuccess,
} from "@/components/admin/admin-mutation-toast";
import {
  AdminButton,
  AdminField,
  AdminPanel,
  StatusBadge,
  adminInputClass,
} from "@/components/admin/ui";
import {
  createHomepageHeroSlideAdminAction,
  deleteHomepageHeroSlideAdminAction,
  listHomepageHeroSlidesAdminAction,
  publishHomepageHeroSlideAdminAction,
  reorderHomepageHeroSlidesAdminAction,
  unpublishHomepageHeroSlideAdminAction,
  updateHomepageHeroSlideMetaAdminAction,
  uploadHomepageHeroSlotAdminAction,
} from "@/modules/storefront/hero/actions";
import {
  HERO_IMAGE_MAX_BYTES,
  HERO_SLIDE_MAX_COUNT,
} from "@/modules/storefront/hero/constants";
import type { HomepageHeroSlideDto } from "@/modules/storefront/hero/dto";

type HeroSlidesManagerProps = {
  initialSlides: HomepageHeroSlideDto[];
  schemaReady: boolean;
  schemaMessage?: string | null;
};

export function HeroSlidesManager({
  initialSlides,
  schemaReady,
  schemaMessage,
}: HeroSlidesManagerProps) {
  const router = useRouter();
  const formId = useId();
  const [slides, setSlides] = useState(initialSlides);
  const [error, setError] = useState<string | null>(null);
  const [errorFromServer, setErrorFromServer] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const [createAlt, setCreateAlt] = useState("");
  const [createDesktopPos, setCreateDesktopPos] = useState("50% 50%");
  const [createMobilePos, setCreateMobilePos] = useState("50% 50%");

  const refresh = useCallback(() => {
    startTransition(async () => {
      const result = await listHomepageHeroSlidesAdminAction();
      if (result.ok) {
        setSlides(result.data);
        setError(null);
        setErrorFromServer(false);
      } else if (result.code === "SCHEMA_UNAVAILABLE") {
        notifyAdminMutationFailure(result, {
          id: "admin-hero-schema-unavailable",
        });
        setError(result.error);
        setErrorFromServer(true);
      }
      router.refresh();
    });
  }, [router]);

  function validateClientFile(file: File): string | null {
    if (file.size > HERO_IMAGE_MAX_BYTES) {
      return "Image exceeds the 12 MB hero size limit.";
    }
    const type = file.type.toLowerCase();
    if (
      type &&
      type !== "image/jpeg" &&
      type !== "image/png" &&
      type !== "image/webp" &&
      type !== "image/heic" &&
      type !== "image/heif"
    ) {
      return "Only JPEG, PNG, and WebP images are allowed.";
    }
    if (type === "image/heic" || type === "image/heif") {
      return "HEIC images are not supported. Use JPEG, PNG, or WebP.";
    }
    return null;
  }

  function onCreateSlide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setErrorFromServer(false);
    if (slides.length >= HERO_SLIDE_MAX_COUNT) {
      setError(
        `A maximum of ${HERO_SLIDE_MAX_COUNT} homepage hero slides is allowed.`,
      );
      return;
    }
    startTransition(async () => {
      const result = await createHomepageHeroSlideAdminAction({
        alt: createAlt,
        desktopObjectPosition: createDesktopPos,
        mobileObjectPosition: createMobilePos,
      });
      if (!result.ok) {
        notifyAdminMutationFailure(result, { id: "admin-hero-create" });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      notifyAdminMutationSuccess("Hero slide created.", {
        id: `admin-hero-create-${result.data.id}`,
      });
      setCreateAlt("");
      setCreateDesktopPos("50% 50%");
      setCreateMobilePos("50% 50%");
      setSlides((prev) =>
        [...prev, result.data].sort((a, b) => a.sortOrder - b.sortOrder),
      );
      refresh();
    });
  }

  function onUploadSlot(
    slideId: string,
    slot: "desktop" | "mobile",
    fileList: FileList | null,
  ) {
    const file = fileList?.[0];
    if (!file) return;
    setError(null);
    setErrorFromServer(false);
    const clientError = validateClientFile(file);
    if (clientError) {
      setError(clientError);
      return;
    }
    const formData = new FormData();
    formData.set("file", file);
    setProgress(`Uploading ${slot} image…`);
    startTransition(async () => {
      const result = await uploadHomepageHeroSlotAdminAction(
        slideId,
        slot,
        formData,
      );
      setProgress(null);
      const failureId = `admin-hero-upload-${slot}`;
      if (!result.ok) {
        notifyAdminMutationFailure(result, { id: failureId });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      notifyAdminMutationSuccess(
        slot === "desktop"
          ? "Desktop image uploaded."
          : "Mobile image uploaded.",
        {
          id: `admin-hero-upload-${slot}-${result.data.id}`,
        },
      );
      setSlides((prev) =>
        prev.map((slide) =>
          slide.id === result.data.id ? result.data : slide,
        ),
      );
      refresh();
    });
  }

  function onSaveMeta(slide: HomepageHeroSlideDto, form: HTMLFormElement) {
    const data = new FormData(form);
    const alt = String(data.get("alt") ?? "");
    const desktopObjectPosition = String(
      data.get("desktopObjectPosition") ?? slide.desktopObjectPosition,
    );
    const mobileObjectPosition = String(
      data.get("mobileObjectPosition") ?? slide.mobileObjectPosition,
    );
    setError(null);
    setErrorFromServer(false);
    startTransition(async () => {
      const result = await updateHomepageHeroSlideMetaAdminAction({
        slideId: slide.id,
        alt,
        desktopObjectPosition,
        mobileObjectPosition,
      });
      if (!result.ok) {
        notifyAdminMutationFailure(result, { id: "admin-hero-meta" });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      notifyAdminMutationSuccess("Slide details saved.", {
        id: `admin-hero-meta-${result.data.id}`,
      });
      setSlides((prev) =>
        prev.map((row) => (row.id === result.data.id ? result.data : row)),
      );
      refresh();
    });
  }

  function onToggleEnabled(slide: HomepageHeroSlideDto) {
    setError(null);
    setErrorFromServer(false);
    const nextEnabled = !slide.isEnabled;
    startTransition(async () => {
      const result = await updateHomepageHeroSlideMetaAdminAction({
        slideId: slide.id,
        isEnabled: nextEnabled,
      });
      if (!result.ok) {
        notifyAdminMutationFailure(result, { id: "admin-hero-enable" });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      notifyAdminMutationSuccess(
        nextEnabled ? "Slide enabled." : "Slide disabled.",
        {
          id: `admin-hero-enable-${result.data.id}-${nextEnabled ? "on" : "off"}`,
        },
      );
      setSlides((prev) =>
        prev.map((row) => (row.id === result.data.id ? result.data : row)),
      );
      refresh();
    });
  }

  function onPublish(slideId: string) {
    setError(null);
    setErrorFromServer(false);
    startTransition(async () => {
      const result = await publishHomepageHeroSlideAdminAction(slideId);
      if (!result.ok) {
        notifyAdminMutationFailure(result, { id: "admin-hero-publish" });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      notifyAdminMutationSuccess("Slide published.", {
        id: `admin-hero-publish-${result.data.id}`,
      });
      setSlides((prev) =>
        prev.map((row) => (row.id === result.data.id ? result.data : row)),
      );
      refresh();
    });
  }

  function onUnpublish(slideId: string) {
    setError(null);
    setErrorFromServer(false);
    startTransition(async () => {
      const result = await unpublishHomepageHeroSlideAdminAction(slideId);
      if (!result.ok) {
        notifyAdminMutationFailure(result, { id: "admin-hero-unpublish" });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      notifyAdminMutationSuccess("Slide unpublished.", {
        id: `admin-hero-unpublish-${result.data.id}`,
      });
      setSlides((prev) =>
        prev.map((row) => (row.id === result.data.id ? result.data : row)),
      );
      refresh();
    });
  }

  function onMove(slideId: string, direction: -1 | 1) {
    const ordered = [...slides].sort((a, b) => a.sortOrder - b.sortOrder);
    const index = ordered.findIndex((slide) => slide.id === slideId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= ordered.length) return;
    const next = [...ordered];
    const [row] = next.splice(index, 1);
    next.splice(target, 0, row!);
    const orderedSlideIds = next.map((slide) => slide.id);
    setError(null);
    setErrorFromServer(false);
    startTransition(async () => {
      const result =
        await reorderHomepageHeroSlidesAdminAction(orderedSlideIds);
      if (!result.ok) {
        notifyAdminMutationFailure(result, { id: "admin-hero-reorder" });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      notifyAdminMutationSuccess("Slide order updated.", {
        id: `admin-hero-reorder-${orderedSlideIds.join("-")}`,
      });
      setSlides(result.data);
      refresh();
    });
  }

  function onConfirmDelete() {
    const slideId = deleteTargetId;
    setDeleteTargetId(null);
    if (!slideId) return;
    setError(null);
    setErrorFromServer(false);
    startTransition(async () => {
      const result = await deleteHomepageHeroSlideAdminAction(slideId);
      if (!result.ok) {
        notifyAdminMutationFailure(result, { id: "admin-hero-delete" });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      notifyAdminMutationSuccess("Hero slide deleted.", {
        id: `admin-hero-delete-${slideId}`,
      });
      setSlides((prev) => prev.filter((slide) => slide.id !== slideId));
      refresh();
    });
  }

  if (!schemaReady) {
    return (
      <AdminPanel>
        <p className="text-foreground text-sm font-medium">
          Homepage hero schema is not available yet
        </p>
        <p className="text-muted-foreground mt-2 text-sm">
          {schemaMessage ??
            "Apply the Phase 3.1 database migration before managing hero slides. The public homepage continues to use the static demo carousel until Phase 3.1C import and cutover."}
        </p>
      </AdminPanel>
    );
  }

  const orderedSlides = [...slides].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="space-y-6">
      {error ? (
        <p
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-sm border px-3 py-2 text-sm"
          role={errorFromServer ? undefined : "alert"}
          aria-hidden={errorFromServer ? true : undefined}
        >
          {error}
        </p>
      ) : null}
      {progress ? (
        <p className="text-muted-foreground text-sm" aria-live="polite">
          {progress}
        </p>
      ) : null}

      <AdminPanel>
        <h2 className="font-display text-foreground text-xl">Create slide</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          New slides start as DRAFT. Upload both desktop and mobile images
          before publishing. Maximum {HERO_SLIDE_MAX_COUNT} slides.
        </p>
        <form
          id={`${formId}-create`}
          className="mt-4 grid gap-4 md:grid-cols-3"
          onSubmit={onCreateSlide}
        >
          <AdminField label="Alt text" htmlFor={`${formId}-alt`}>
            <input
              id={`${formId}-alt`}
              className={adminInputClass}
              value={createAlt}
              onChange={(event) => setCreateAlt(event.target.value)}
              disabled={pending}
            />
          </AdminField>
          <AdminField
            label="Desktop object-position"
            htmlFor={`${formId}-desktop-pos`}
            hint='CSS value, e.g. "78% 40%"'
          >
            <input
              id={`${formId}-desktop-pos`}
              className={adminInputClass}
              value={createDesktopPos}
              onChange={(event) => setCreateDesktopPos(event.target.value)}
              disabled={pending}
            />
          </AdminField>
          <AdminField
            label="Mobile object-position"
            htmlFor={`${formId}-mobile-pos`}
          >
            <input
              id={`${formId}-mobile-pos`}
              className={adminInputClass}
              value={createMobilePos}
              onChange={(event) => setCreateMobilePos(event.target.value)}
              disabled={pending}
            />
          </AdminField>
          <div className="md:col-span-3">
            <AdminButton
              type="submit"
              disabled={pending || slides.length >= HERO_SLIDE_MAX_COUNT}
            >
              Create draft slide
            </AdminButton>
          </div>
        </form>
      </AdminPanel>

      {orderedSlides.length === 0 ? (
        <AdminPanel>
          <p className="text-muted-foreground text-sm">
            No hero slides in the database yet. Create a draft above, or wait
            for Phase 3.1C to import the static demo pairs.
          </p>
        </AdminPanel>
      ) : (
        <ul className="space-y-4">
          {orderedSlides.map((slide, index) => (
            <li key={slide.id}>
              <SlideEditorCard
                slide={slide}
                index={index}
                total={orderedSlides.length}
                pending={pending}
                formId={formId}
                onSaveMeta={onSaveMeta}
                onUploadSlot={onUploadSlot}
                onToggleEnabled={onToggleEnabled}
                onPublish={onPublish}
                onUnpublish={onUnpublish}
                onMove={onMove}
                onRequestDelete={setDeleteTargetId}
              />
            </li>
          ))}
        </ul>
      )}

      {deleteTargetId ? (
        <div
          className="animate-in fade-in border-border bg-background/95 fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm duration-300 ease-out motion-reduce:animate-none"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${formId}-delete-title`}
        >
          <AdminPanel className="max-w-md">
            <h2
              id={`${formId}-delete-title`}
              className="font-display text-foreground text-xl"
            >
              Delete hero slide?
            </h2>
            <p className="text-muted-foreground mt-2 text-sm">
              This permanently removes the slide and its stored images. This
              cannot be undone from the admin UI.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <AdminButton
                type="button"
                variant="danger"
                disabled={pending}
                onClick={onConfirmDelete}
              >
                Delete slide
              </AdminButton>
              <AdminButton
                type="button"
                variant="secondary"
                disabled={pending}
                onClick={() => setDeleteTargetId(null)}
              >
                Cancel
              </AdminButton>
            </div>
          </AdminPanel>
        </div>
      ) : null}
    </div>
  );
}

function SlideEditorCard({
  slide,
  index,
  total,
  pending,
  formId,
  onSaveMeta,
  onUploadSlot,
  onToggleEnabled,
  onPublish,
  onUnpublish,
  onMove,
  onRequestDelete,
}: {
  slide: HomepageHeroSlideDto;
  index: number;
  total: number;
  pending: boolean;
  formId: string;
  onSaveMeta: (slide: HomepageHeroSlideDto, form: HTMLFormElement) => void;
  onUploadSlot: (
    slideId: string,
    slot: "desktop" | "mobile",
    fileList: FileList | null,
  ) => void;
  onToggleEnabled: (slide: HomepageHeroSlideDto) => void;
  onPublish: (slideId: string) => void;
  onUnpublish: (slideId: string) => void;
  onMove: (slideId: string, direction: -1 | 1) => void;
  onRequestDelete: (slideId: string) => void;
}) {
  const desktopInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const metaFormRef = useRef<HTMLFormElement>(null);
  const canPublish = slide.hasDesktop && slide.hasMobile;

  return (
    <AdminPanel>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={slide.status} />
            <span className="text-muted-foreground text-xs tracking-[0.14em] uppercase">
              {slide.isEnabled ? "Enabled" : "Disabled"}
            </span>
            <span className="text-muted-foreground text-xs">
              Sort {slide.sortOrder}
            </span>
          </div>
          <p className="text-foreground font-mono text-xs break-all">
            {slide.id}
          </p>
          {slide.legacyKey ? (
            <p className="text-muted-foreground text-xs">
              Legacy key: {slide.legacyKey}
            </p>
          ) : null}
          <p className="text-muted-foreground text-xs">
            Desktop: {slide.hasDesktop ? "ready" : "missing"} · Mobile:{" "}
            {slide.hasMobile ? "ready" : "missing"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <AdminButton
            type="button"
            variant="secondary"
            disabled={pending || index === 0}
            onClick={() => onMove(slide.id, -1)}
          >
            Move up
          </AdminButton>
          <AdminButton
            type="button"
            variant="secondary"
            disabled={pending || index >= total - 1}
            onClick={() => onMove(slide.id, 1)}
          >
            Move down
          </AdminButton>
          <AdminButton
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() => onToggleEnabled(slide)}
          >
            {slide.isEnabled ? "Disable" : "Enable"}
          </AdminButton>
          {slide.status === "PUBLISHED" ? (
            <AdminButton
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => onUnpublish(slide.id)}
            >
              Unpublish
            </AdminButton>
          ) : (
            <AdminButton
              type="button"
              disabled={pending || !canPublish}
              title={
                canPublish
                  ? undefined
                  : "Both desktop and mobile images are required"
              }
              onClick={() => onPublish(slide.id)}
            >
              Publish
            </AdminButton>
          )}
          <AdminButton
            type="button"
            variant="danger"
            disabled={pending}
            onClick={() => onRequestDelete(slide.id)}
          >
            Delete
          </AdminButton>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <PreviewSlot
          label="Desktop"
          previewPath={slide.adminDesktopPreviewPath}
          hasImage={slide.hasDesktop}
          pending={pending}
          onPick={() => desktopInputRef.current?.click()}
        />
        <PreviewSlot
          label="Mobile"
          previewPath={slide.adminMobilePreviewPath}
          hasImage={slide.hasMobile}
          pending={pending}
          onPick={() => mobileInputRef.current?.click()}
        />
      </div>

      <input
        ref={desktopInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          onUploadSlot(slide.id, "desktop", event.target.files);
          event.currentTarget.value = "";
        }}
      />
      <input
        ref={mobileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          onUploadSlot(slide.id, "mobile", event.target.files);
          event.currentTarget.value = "";
        }}
      />

      <form
        ref={metaFormRef}
        className="mt-5 grid gap-4 md:grid-cols-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (pending) return;
          onSaveMeta(slide, event.currentTarget);
        }}
      >
        <AdminField label="Alt text" htmlFor={`${formId}-${slide.id}-alt`}>
          <input
            id={`${formId}-${slide.id}-alt`}
            name="alt"
            className={adminInputClass}
            defaultValue={slide.alt ?? ""}
            disabled={pending}
          />
        </AdminField>
        <AdminField
          label="Desktop object-position"
          htmlFor={`${formId}-${slide.id}-desktop-pos`}
        >
          <input
            id={`${formId}-${slide.id}-desktop-pos`}
            name="desktopObjectPosition"
            className={adminInputClass}
            defaultValue={slide.desktopObjectPosition}
            disabled={pending}
          />
        </AdminField>
        <AdminField
          label="Mobile object-position"
          htmlFor={`${formId}-${slide.id}-mobile-pos`}
        >
          <input
            id={`${formId}-${slide.id}-mobile-pos`}
            name="mobileObjectPosition"
            className={adminInputClass}
            defaultValue={slide.mobileObjectPosition}
            disabled={pending}
          />
        </AdminField>
        <div className="md:col-span-3">
          <AdminButton type="submit" variant="secondary" disabled={pending}>
            Save draft details
          </AdminButton>
        </div>
      </form>
    </AdminPanel>
  );
}

function PreviewSlot({
  label,
  previewPath,
  hasImage,
  pending,
  onPick,
}: {
  label: string;
  previewPath: string | null;
  hasImage: boolean;
  pending: boolean;
  onPick: () => void;
}) {
  return (
    <div className="border-border space-y-3 rounded-sm border p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-foreground text-sm font-medium">{label}</p>
        <AdminButton
          type="button"
          variant="ghost"
          disabled={pending}
          onClick={onPick}
        >
          {hasImage ? "Replace" : "Upload"}
        </AdminButton>
      </div>
      <div className="bg-secondary/40 relative aspect-[16/9] overflow-hidden">
        {previewPath ? (
          // Admin-authenticated preview URL; not a public filesystem path.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewPath}
            alt={`${label} hero preview`}
            className="size-full object-cover"
          />
        ) : (
          <div className="text-muted-foreground flex size-full items-center justify-center text-xs tracking-[0.14em] uppercase">
            No image
          </div>
        )}
      </div>
    </div>
  );
}
