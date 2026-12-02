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
  createHomepageReelAdminAction,
  deleteHomepageReelAdminAction,
  listHomepageReelsAdminAction,
} from "@/modules/storefront/reels/actions";
import {
  REEL_MAX_COUNT,
  REEL_VIDEO_MAX_BYTES,
} from "@/modules/storefront/reels/constants";
import type { HomepageReelDto } from "@/modules/storefront/reels/dto";

type ReelsManagerProps = {
  initialReels: HomepageReelDto[];
  schemaReady: boolean;
  schemaMessage?: string | null;
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ReelsManager({
  initialReels,
  schemaReady,
  schemaMessage,
}: ReelsManagerProps) {
  const router = useRouter();
  const formId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [reels, setReels] = useState(initialReels);
  const [error, setError] = useState<string | null>(null);
  const [errorFromServer, setErrorFromServer] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [label, setLabel] = useState("");

  const refresh = useCallback(() => {
    startTransition(async () => {
      const result = await listHomepageReelsAdminAction();
      if (result.ok) {
        setReels(result.data);
        setError(null);
        setErrorFromServer(false);
      } else if (result.code === "SCHEMA_UNAVAILABLE") {
        notifyAdminMutationFailure(result, {
          id: "admin-reels-schema-unavailable",
        });
        setError(result.error);
        setErrorFromServer(true);
      }
      router.refresh();
    });
  }, [router]);

  function validateClientFile(file: File): string | null {
    if (file.size > REEL_VIDEO_MAX_BYTES) {
      return "Video exceeds the 40 MB reel size limit.";
    }
    const type = file.type.toLowerCase();
    if (type && type !== "video/mp4") {
      return "Only MP4 reel videos are allowed.";
    }
    return null;
  }

  function onUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !schemaReady) return;
    setError(null);
    setErrorFromServer(false);
    if (reels.length >= REEL_MAX_COUNT) {
      setError(`A maximum of ${REEL_MAX_COUNT} homepage reels is allowed.`);
      return;
    }
    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      setError("Choose an MP4 file to upload.");
      return;
    }
    const clientError = validateClientFile(file);
    if (clientError) {
      setError(clientError);
      return;
    }

    const formData = new FormData();
    formData.set("file", file);
    formData.set("label", label.trim() || file.name.replace(/\.mp4$/i, ""));
    setProgress("Uploading reel…");
    startTransition(async () => {
      const result = await createHomepageReelAdminAction(formData);
      setProgress(null);
      if (!result.ok) {
        notifyAdminMutationFailure(result, { id: "admin-reels-upload" });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      notifyAdminMutationSuccess("Reel uploaded and published.", {
        id: `admin-reels-upload-${result.data.id}`,
      });
      setLabel("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setReels((prev) =>
        [...prev, result.data].sort((a, b) => a.sortOrder - b.sortOrder),
      );
      refresh();
    });
  }

  function onConfirmDelete() {
    const reelId = deleteTargetId;
    if (!reelId || pending) return;
    setError(null);
    setErrorFromServer(false);
    startTransition(async () => {
      const result = await deleteHomepageReelAdminAction(reelId);
      setDeleteTargetId(null);
      if (!result.ok) {
        notifyAdminMutationFailure(result, { id: "admin-reels-delete" });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      notifyAdminMutationSuccess("Reel deleted.", {
        id: `admin-reels-delete-${reelId}`,
      });
      setReels((prev) => prev.filter((reel) => reel.id !== reelId));
      refresh();
    });
  }

  return (
    <div className="space-y-6">
      {error ? (
        <AdminPanel>
          <p
            className="text-destructive text-sm"
            role="alert"
            data-server-error={errorFromServer ? "true" : undefined}
          >
            {error}
          </p>
        </AdminPanel>
      ) : null}

      {progress ? (
        <p className="text-muted-foreground text-sm" aria-live="polite">
          {progress}
        </p>
      ) : null}

      <AdminPanel>
        <h2 className="text-foreground text-base font-medium">Upload reel</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          MP4 only, up to 40 MB. Uploads appear on the storefront immediately.
          {schemaMessage && !schemaReady ? ` ${schemaMessage}` : null}
        </p>
        <form
          id={formId}
          className="mt-4 grid gap-4 md:grid-cols-[1fr_auto] md:items-end"
          onSubmit={onUpload}
        >
          <AdminField label="Label" htmlFor={`${formId}-label`}>
            <input
              id={`${formId}-label`}
              className={adminInputClass}
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="Making moment"
              disabled={!schemaReady || pending}
            />
          </AdminField>
          <AdminField label="MP4 file" htmlFor={`${formId}-file`}>
            <input
              id={`${formId}-file`}
              ref={fileInputRef}
              type="file"
              accept="video/mp4,.mp4"
              className={adminInputClass}
              disabled={!schemaReady || pending}
            />
          </AdminField>
          <div className="md:col-span-2">
            <AdminButton
              type="submit"
              disabled={
                !schemaReady || pending || reels.length >= REEL_MAX_COUNT
              }
            >
              Upload reel
            </AdminButton>
          </div>
        </form>
      </AdminPanel>

      <AdminPanel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-foreground text-base font-medium">
            Current reels ({reels.length}/{REEL_MAX_COUNT})
          </h2>
          <AdminButton
            type="button"
            variant="secondary"
            disabled={!schemaReady || pending}
            onClick={() => refresh()}
          >
            Refresh
          </AdminButton>
        </div>

        {reels.length === 0 ? (
          <p className="text-muted-foreground mt-4 text-sm">
            No database-backed reels yet. The storefront falls back to the seven
            static demo clips until the first upload or import.
          </p>
        ) : (
          <ul className="divide-border mt-4 divide-y">
            {reels.map((reel) => (
              <li
                key={reel.id}
                className="flex flex-col gap-4 py-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-foreground truncate text-sm font-medium">
                      {reel.label}
                    </p>
                    <StatusBadge
                      status={reel.isEnabled ? "PUBLISHED" : "UNPUBLISHED"}
                      label={reel.isEnabled ? "Live" : "Hidden"}
                    />
                    {reel.legacyKey ? (
                      <span className="text-muted-foreground text-xs">
                        {reel.legacyKey}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-muted-foreground text-xs">
                    {formatBytes(reel.originalBytes)} · {reel.originalMime} ·
                    sort {reel.sortOrder}
                  </p>
                  <video
                    className="bg-muted aspect-[9/16] w-28 rounded-sm object-cover"
                    src={reel.adminPreviewPath}
                    muted
                    playsInline
                    controls
                    preload="metadata"
                  />
                </div>
                <AdminButton
                  type="button"
                  variant="secondary"
                  disabled={pending}
                  onClick={() => setDeleteTargetId(reel.id)}
                >
                  Delete
                </AdminButton>
              </li>
            ))}
          </ul>
        )}
      </AdminPanel>

      {deleteTargetId ? (
        <AdminPanel>
          <p className="text-foreground text-sm font-medium">
            Delete this reel?
          </p>
          <p className="text-muted-foreground mt-2 text-sm">
            This permanently removes the database row and durable media files.
            The storefront will stop serving this clip after refresh.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <AdminButton
              type="button"
              disabled={pending}
              onClick={onConfirmDelete}
            >
              Confirm delete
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
      ) : null}
    </div>
  );
}
