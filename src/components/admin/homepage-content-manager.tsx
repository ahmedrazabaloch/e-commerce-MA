"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  notifyAdminMutationFailure,
  notifyAdminMutationSuccess,
} from "@/components/admin/admin-mutation-toast";
import {
  HomepageContentItemEditor,
  type HomepageContentItemDraft,
} from "@/components/admin/homepage-content-item-editor";
import {
  AdminButton,
  AdminField,
  AdminPanel,
  adminInputClass,
} from "@/components/admin/ui";
import type { HomepageContentTone } from "@/generated/prisma/client";
import {
  createTemplatePreviewItemAdminAction,
  deleteTemplatePreviewItemAdminAction,
  listHomepageContentAdminAction,
  removeHomepageContentImageAdminAction,
  reorderTemplatePreviewItemsAdminAction,
  updateHomepageContentItemAdminAction,
  uploadHomepageContentImageAdminAction,
} from "@/modules/storefront/homepage-content/actions";
import { HOMEPAGE_CONTENT_TEMPLATE_MAX_COUNT } from "@/modules/storefront/homepage-content/constants";
import type { HomepageContentItemDto } from "@/modules/storefront/homepage-content/dto";

export function HomepageContentManager({
  initialItems,
  schemaReady,
}: {
  initialItems: HomepageContentItemDto[];
  schemaReady: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [errorFromServer, setErrorFromServer] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const [newTitle, setNewTitle] = useState("");
  const [newEyebrow, setNewEyebrow] = useState("Product detail template");
  const [newDescription, setNewDescription] = useState(
    "Sample layout · Coming soon",
  );
  const [newTone, setNewTone] = useState<HomepageContentTone>("IVORY");

  const justFromAtelier = items.find(
    (item) => item.sectionKey === "JUST_FROM_ATELIER",
  );
  const templateCards = items
    .filter((item) => item.sectionKey === "TEMPLATE_PREVIEW")
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const privateAppointments = items.find(
    (item) => item.sectionKey === "PRIVATE_APPOINTMENTS",
  );
  const brandIntroduction = items.find(
    (item) => item.sectionKey === "BRAND_INTRODUCTION",
  );

  function reloadFromServer() {
    startTransition(async () => {
      const result = await listHomepageContentAdminAction();
      if (!result.ok) {
        notifyAdminMutationFailure(result, {
          id: "admin-homepage-content-refresh",
        });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      setItems(result.data);
      router.refresh();
    });
  }

  function handleSave(itemId: string, draft: HomepageContentItemDraft) {
    setError(null);
    setErrorFromServer(false);
    startTransition(async () => {
      const result = await updateHomepageContentItemAdminAction({
        itemId,
        isEnabled: draft.isEnabled,
        displayMode: draft.displayMode,
        tone: draft.tone,
        eyebrow: draft.eyebrow,
        title: draft.title,
        description: draft.description,
        supportingText: draft.supportingText,
        imageAlt: draft.imageAlt,
        imageObjectPosition: draft.imageObjectPosition,
      });
      if (!result.ok) {
        notifyAdminMutationFailure(result, {
          id: `admin-homepage-content-save-${itemId}`,
        });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      setItems((prev) =>
        prev.map((row) => (row.id === result.data.id ? result.data : row)),
      );
      notifyAdminMutationSuccess("Homepage content saved and published.", {
        id: `admin-homepage-content-save-${itemId}`,
      });
      router.refresh();
    });
  }

  function handleUploadImage(itemId: string, file: File, imageAlt: string) {
    setError(null);
    setErrorFromServer(false);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("itemId", itemId);
      formData.set("file", file);
      formData.set("imageAlt", imageAlt);
      formData.set("activateImage", "true");

      const result = await uploadHomepageContentImageAdminAction(formData);
      if (!result.ok) {
        notifyAdminMutationFailure(result, {
          id: `admin-homepage-content-upload-${itemId}`,
        });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      setItems((prev) =>
        prev.map((row) => (row.id === result.data.id ? result.data : row)),
      );
      notifyAdminMutationSuccess("Editorial image uploaded.", {
        id: `admin-homepage-content-upload-${itemId}`,
      });
      router.refresh();
    });
  }

  function handleRemoveImage(itemId: string) {
    setError(null);
    setErrorFromServer(false);
    startTransition(async () => {
      const result = await removeHomepageContentImageAdminAction(itemId);
      if (!result.ok) {
        notifyAdminMutationFailure(result, {
          id: `admin-homepage-content-remove-${itemId}`,
        });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      setItems((prev) =>
        prev.map((row) => (row.id === result.data.id ? result.data : row)),
      );
      notifyAdminMutationSuccess(
        "Image removed and reverted to Coming Soon.",
        { id: `admin-homepage-content-remove-${itemId}` },
      );
      router.refresh();
    });
  }

  function handleCreateTemplateCard(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setErrorFromServer(false);
    if (!newTitle.trim()) {
      setError("Card title is required.");
      return;
    }

    startTransition(async () => {
      const result = await createTemplatePreviewItemAdminAction({
        title: newTitle.trim(),
        eyebrow: newEyebrow,
        description: newDescription,
        tone: newTone,
      });
      if (!result.ok) {
        notifyAdminMutationFailure(result, {
          id: "admin-homepage-content-create-card",
        });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      setItems((prev) => [...prev, result.data]);
      setNewTitle("");
      notifyAdminMutationSuccess("Template preview card added.", {
        id: `admin-homepage-content-create-${result.data.id}`,
      });
      router.refresh();
    });
  }

  function handleMoveCard(index: number, direction: "up" | "down") {
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= templateCards.length) return;

    const reordered = [...templateCards];
    const current = reordered[index];
    const target = reordered[swapIndex];
    if (!current || !target) return;
    reordered[index] = target;
    reordered[swapIndex] = current;

    const orderedIds = reordered.map((card) => card.id);
    setError(null);
    setErrorFromServer(false);
    startTransition(async () => {
      const result = await reorderTemplatePreviewItemsAdminAction(orderedIds);
      if (!result.ok) {
        notifyAdminMutationFailure(result, {
          id: "admin-homepage-content-reorder",
        });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      setItems(result.data);
      notifyAdminMutationSuccess("Template card order updated.", {
        id: "admin-homepage-content-reorder",
      });
      router.refresh();
    });
  }

  function handleDeleteCard(itemId: string) {
    setError(null);
    setErrorFromServer(false);
    startTransition(async () => {
      const result = await deleteTemplatePreviewItemAdminAction(itemId);
      if (!result.ok) {
        notifyAdminMutationFailure(result, {
          id: `admin-homepage-content-delete-${itemId}`,
        });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }
      setItems((prev) => prev.filter((row) => row.id !== itemId));
      setDeleteTargetId(null);
      notifyAdminMutationSuccess("Template preview card deleted.", {
        id: `admin-homepage-content-delete-${itemId}`,
      });
      router.refresh();
    });
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          Updates preview live here and reflect on the public storefront once
          saved.
        </p>
        <AdminButton
          type="button"
          variant="secondary"
          disabled={pending || !schemaReady}
          onClick={reloadFromServer}
        >
          Refresh content
        </AdminButton>
      </div>

      {error ? (
        <p
          role={errorFromServer ? undefined : "alert"}
          aria-hidden={errorFromServer ? true : undefined}
          className="border-destructive/30 bg-destructive/10 text-destructive rounded-sm border px-4 py-3 text-sm"
        >
          {error}
        </p>
      ) : null}

      <section className="space-y-4">
        <div>
          <h2 className="font-display text-foreground text-2xl">
            1. Just from the Atelier (Empty Catalog Fallback)
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Shown automatically when zero published products exist in the
            catalog. Automatically replaced by the published product grid once
            products are published.
          </p>
        </div>

        {justFromAtelier ? (
          <HomepageContentItemEditor
            item={justFromAtelier}
            badgeLabel="Just from the Atelier Banner"
            schemaReady={schemaReady}
            pending={pending}
            onSave={handleSave}
            onUploadImage={handleUploadImage}
            onRemoveImage={handleRemoveImage}
          />
        ) : null}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="font-display text-foreground text-2xl">
            2. Product Detail Template Preview Cards
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Non-clickable editorial study cards managed independently under Just
            from the Atelier ({templateCards.length}/
            {HOMEPAGE_CONTENT_TEMPLATE_MAX_COUNT}).
          </p>
        </div>

        <AdminPanel>
          <form onSubmit={handleCreateTemplateCard} className="space-y-4">
            <h3 className="text-foreground text-sm font-semibold">
              Add template study card
            </h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <AdminField label="Card title" htmlFor="new-template-title">
                <input
                  id="new-template-title"
                  type="text"
                  maxLength={160}
                  placeholder="e.g. Chiffon Dupatta Study"
                  className={adminInputClass}
                  disabled={
                    pending ||
                    !schemaReady ||
                    templateCards.length >= HOMEPAGE_CONTENT_TEMPLATE_MAX_COUNT
                  }
                  value={newTitle}
                  onChange={(event) => setNewTitle(event.target.value)}
                />
              </AdminField>

              <AdminField label="Eyebrow tag" htmlFor="new-template-eyebrow">
                <input
                  id="new-template-eyebrow"
                  type="text"
                  maxLength={80}
                  className={adminInputClass}
                  disabled={pending || !schemaReady}
                  value={newEyebrow}
                  onChange={(event) => setNewEyebrow(event.target.value)}
                />
              </AdminField>

              <AdminField label="Short caption" htmlFor="new-template-desc">
                <input
                  id="new-template-desc"
                  type="text"
                  maxLength={500}
                  className={adminInputClass}
                  disabled={pending || !schemaReady}
                  value={newDescription}
                  onChange={(event) => setNewDescription(event.target.value)}
                />
              </AdminField>

              <AdminField label="Card tone" htmlFor="new-template-tone">
                <select
                  id="new-template-tone"
                  className={adminInputClass}
                  disabled={pending || !schemaReady}
                  value={newTone}
                  onChange={(event) =>
                    setNewTone(event.target.value as HomepageContentTone)
                  }
                >
                  <option value="IVORY">Warm Ivory</option>
                  <option value="CHAMPAGNE">Champagne Beige</option>
                  <option value="ESPRESSO">Deep Espresso</option>
                </select>
              </AdminField>
            </div>
            <AdminButton
              type="submit"
              disabled={
                pending ||
                !schemaReady ||
                templateCards.length >= HOMEPAGE_CONTENT_TEMPLATE_MAX_COUNT
              }
            >
              Add card
            </AdminButton>
          </form>
        </AdminPanel>

        <div className="space-y-6">
          {templateCards.map((card, index) => (
            <HomepageContentItemEditor
              key={card.id}
              item={card}
              badgeLabel={`Card ${index + 1}: ${card.title ?? "Untitled"}`}
              schemaReady={schemaReady}
              pending={pending}
              canMoveUp={index > 0}
              canMoveDown={index < templateCards.length - 1}
              confirmDelete={deleteTargetId === card.id}
              onSave={handleSave}
              onUploadImage={handleUploadImage}
              onRemoveImage={handleRemoveImage}
              onMove={(dir) => handleMoveCard(index, dir)}
              onRequestDelete={() => setDeleteTargetId(card.id)}
              onCancelDelete={() => setDeleteTargetId(null)}
              onConfirmDelete={() => handleDeleteCard(card.id)}
            />
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="font-display text-foreground text-2xl">
            3. Private Appointments in Karachi
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Controls the editorial copy and the right-column visual panel.
            Booking links and the Karachi atelier address remain preserved in
            the left column.
          </p>
        </div>

        {privateAppointments ? (
          <HomepageContentItemEditor
            item={privateAppointments}
            badgeLabel="Private Appointments Visual & Copy"
            schemaReady={schemaReady}
            pending={pending}
            onSave={handleSave}
            onUploadImage={handleUploadImage}
            onRemoveImage={handleRemoveImage}
          />
        ) : null}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="font-display text-foreground text-2xl">
            4. Brand Introduction
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Controls the left Deep Espresso panel (or uploaded photograph) and
            brand narrative. The story link to /about remains preserved.
          </p>
        </div>

        {brandIntroduction ? (
          <HomepageContentItemEditor
            item={brandIntroduction}
            badgeLabel="Brand Introduction Editorial Block"
            schemaReady={schemaReady}
            pending={pending}
            onSave={handleSave}
            onUploadImage={handleUploadImage}
            onRemoveImage={handleRemoveImage}
          />
        ) : null}
      </section>
    </div>
  );
}
