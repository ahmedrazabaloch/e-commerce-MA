"use client";

import { useCallback, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  listProductImagesAdminAction,
  removeProductImageAdminAction,
  reorderProductImagesAdminAction,
  replaceProductImageAdminAction,
  setPrimaryProductImageAdminAction,
  uploadProductImageAdminAction,
} from "@/modules/catalog/admin/actions";
import {
  PRODUCT_IMAGE_MAX_BYTES,
  PRODUCT_IMAGE_MAX_COUNT,
} from "@/modules/catalog/media/constants";
import type { CatalogProductImageDto } from "@/modules/catalog/media/dto";
import {
  notifyAdminMutationFailure,
  notifyAdminMutationSuccess,
} from "@/components/admin/admin-mutation-toast";
import { AdminButton } from "@/components/admin/ui";

type ProductImageManagerProps = {
  productId: string;
  initialImages: CatalogProductImageDto[];
};

export function ProductImageManager({
  productId,
  initialImages,
}: ProductImageManagerProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState(initialImages);
  const [error, setError] = useState<string | null>(null);
  const [errorFromServer, setErrorFromServer] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);

  const refresh = useCallback(() => {
    startTransition(async () => {
      const result = await listProductImagesAdminAction(productId);
      if (result.ok) {
        setImages(result.data);
      }
      router.refresh();
    });
  }, [productId, router]);

  function validateClientFile(file: File): string | null {
    if (file.size > PRODUCT_IMAGE_MAX_BYTES) {
      return "Image exceeds the 15 MB size limit.";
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

  function onSelectUpload(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    setError(null);
    setErrorFromServer(false);
    const clientError = validateClientFile(file);
    if (clientError) {
      setError(clientError);
      return;
    }
    if (images.length >= PRODUCT_IMAGE_MAX_COUNT) {
      setError(`A product may have at most ${PRODUCT_IMAGE_MAX_COUNT} images.`);
      return;
    }

    const formData = new FormData();
    formData.set("file", file);
    formData.set("makePrimary", images.length === 0 ? "true" : "false");

    setProgress(`Uploading ${file.name}…`);
    startTransition(async () => {
      const result = await uploadProductImageAdminAction(productId, formData);
      setProgress(null);
      if (!result.ok) {
        notifyAdminMutationFailure(result, {
          id: "admin-product-image-upload",
        });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      notifyAdminMutationSuccess("Image uploaded.", {
        id: `admin-product-image-upload-${result.data.id}`,
      });
      setImages((prev) =>
        [...prev.filter((row) => row.id !== result.data.id), result.data].sort(
          (a, b) => a.sortOrder - b.sortOrder,
        ),
      );
      refresh();
    });
  }

  function onSelectReplace(fileList: FileList | null) {
    const file = fileList?.[0];
    const imageId = replaceTargetId;
    setReplaceTargetId(null);
    if (!file || !imageId) return;
    setError(null);
    setErrorFromServer(false);
    const clientError = validateClientFile(file);
    if (clientError) {
      setError(clientError);
      return;
    }
    const formData = new FormData();
    formData.set("file", file);
    setProgress(`Replacing image…`);
    startTransition(async () => {
      const result = await replaceProductImageAdminAction(
        productId,
        imageId,
        formData,
      );
      setProgress(null);
      if (!result.ok) {
        notifyAdminMutationFailure(result, {
          id: "admin-product-image-replace",
        });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      notifyAdminMutationSuccess("Image replaced.", {
        id: `admin-product-image-replace-${result.data.id}`,
      });
      setImages((prev) =>
        prev.map((row) => (row.id === imageId ? result.data : row)),
      );
      refresh();
    });
  }

  function onRemove(imageId: string) {
    setError(null);
    setErrorFromServer(false);
    startTransition(async () => {
      const result = await removeProductImageAdminAction(productId, imageId);
      if (!result.ok) {
        notifyAdminMutationFailure(result, {
          id: "admin-product-image-remove",
        });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      notifyAdminMutationSuccess("Image removed.", {
        id: `admin-product-image-remove-${imageId}`,
      });
      refresh();
    });
  }

  function onSetPrimary(imageId: string) {
    setError(null);
    setErrorFromServer(false);
    startTransition(async () => {
      const result = await setPrimaryProductImageAdminAction(
        productId,
        imageId,
      );
      if (!result.ok) {
        notifyAdminMutationFailure(result, {
          id: "admin-product-image-primary",
        });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      notifyAdminMutationSuccess("Primary image updated.", {
        id: `admin-product-image-primary-${imageId}`,
      });
      setImages((prev) =>
        prev.map((row) => ({
          ...row,
          isPrimary: row.id === imageId,
        })),
      );
      refresh();
    });
  }

  function moveImage(imageId: string, direction: -1 | 1) {
    const ordered = [...images].sort((a, b) => a.sortOrder - b.sortOrder);
    const index = ordered.findIndex((row) => row.id === imageId);
    const swapWith = index + direction;
    if (index < 0 || swapWith < 0 || swapWith >= ordered.length) return;
    const next = [...ordered];
    const tmp = next[index]!;
    next[index] = next[swapWith]!;
    next[swapWith] = tmp;
    const orderedImageIds = next.map((row) => row.id);
    setImages(
      next.map((row, sortOrder) => ({
        ...row,
        sortOrder,
      })),
    );
    setError(null);
    setErrorFromServer(false);
    startTransition(async () => {
      const result = await reorderProductImagesAdminAction(
        productId,
        orderedImageIds,
      );
      if (!result.ok) {
        notifyAdminMutationFailure(result, {
          id: "admin-product-image-reorder",
        });
        setError(result.error);
        setErrorFromServer(true);
        refresh();
        return;
      }
      notifyAdminMutationSuccess("Image order updated.", {
        id: `admin-product-image-reorder-${productId}`,
      });
      setImages(result.data);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-stone-900">Images</h2>
          <p className="mt-1 text-sm text-stone-600">
            JPEG, PNG, or WebP · max {PRODUCT_IMAGE_MAX_COUNT} · 15 MB each ·
            one file per upload
          </p>
        </div>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(event) => {
              onSelectUpload(event.target.files);
              event.target.value = "";
            }}
          />
          <AdminButton
            type="button"
            disabled={pending || images.length >= PRODUCT_IMAGE_MAX_COUNT}
            onClick={() => fileInputRef.current?.click()}
          >
            Upload image
          </AdminButton>
        </div>
      </div>

      {error ? (
        <p
          className="rounded-sm border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-900"
          role={errorFromServer ? undefined : "alert"}
          aria-hidden={errorFromServer ? true : undefined}
        >
          {error}
        </p>
      ) : null}
      {progress ? (
        <p className="text-sm text-stone-600" aria-live="polite">
          {progress}
        </p>
      ) : null}

      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          onSelectReplace(event.target.files);
          event.target.value = "";
        }}
      />

      {images.length === 0 ? (
        <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-sm border border-dashed border-stone-400/70 bg-stone-100/80 px-6 text-center">
          <p className="text-xs tracking-[0.16em] text-stone-500 uppercase">
            No images yet
          </p>
          <p className="max-w-sm text-sm text-stone-600">
            Upload a JPEG, PNG, or WebP file to start the gallery.
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {[...images]
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((image, index) => (
              <li
                key={image.id}
                className="overflow-hidden rounded-sm border border-stone-300 bg-white"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.adminPreviewPath}
                  alt={image.alt ?? "Product image"}
                  className="aspect-[4/3] w-full bg-stone-100 object-cover"
                />
                <div className="space-y-2 p-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    {image.isPrimary ? (
                      <span className="bg-primary text-primary-foreground rounded-sm px-2 py-0.5">
                        Primary
                      </span>
                    ) : null}
                    <span>
                      {image.width ?? "?"}×{image.height ?? "?"}
                    </span>
                    <span>{Math.round(image.originalBytes / 1024)} KB</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!image.isPrimary ? (
                      <AdminButton
                        type="button"
                        variant="secondary"
                        disabled={pending}
                        onClick={() => onSetPrimary(image.id)}
                      >
                        Set primary
                      </AdminButton>
                    ) : null}
                    <AdminButton
                      type="button"
                      variant="secondary"
                      disabled={pending}
                      onClick={() => {
                        setReplaceTargetId(image.id);
                        replaceInputRef.current?.click();
                      }}
                    >
                      Replace
                    </AdminButton>
                    <AdminButton
                      type="button"
                      variant="secondary"
                      disabled={pending || index === 0}
                      onClick={() => moveImage(image.id, -1)}
                    >
                      Move up
                    </AdminButton>
                    <AdminButton
                      type="button"
                      variant="secondary"
                      disabled={pending || index === images.length - 1}
                      onClick={() => moveImage(image.id, 1)}
                    >
                      Move down
                    </AdminButton>
                    <AdminButton
                      type="button"
                      variant="secondary"
                      disabled={pending}
                      onClick={() => onRemove(image.id)}
                    >
                      Remove
                    </AdminButton>
                  </div>
                </div>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
