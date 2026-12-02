import { afterEach, describe, expect, it, vi } from "vitest";

const toast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  info: vi.fn(),
  dismiss: vi.fn(),
  clear: vi.fn(),
}));

vi.mock("@/components/notifications/toast", () => ({
  toast,
}));

describe("admin mutation toast helpers", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("emits success only through toast.success with a stable id", async () => {
    const { notifyAdminMutationSuccess } =
      await import("@/components/admin/admin-mutation-toast");
    notifyAdminMutationSuccess("Product created.", {
      id: "admin-product-created-1",
    });
    expect(toast.success).toHaveBeenCalledWith("Product created.", {
      id: "admin-product-created-1",
    });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("maps RATE_LIMITED failures to warning toasts", async () => {
    const { notifyAdminMutationFailure } =
      await import("@/components/admin/admin-mutation-toast");
    notifyAdminMutationFailure(
      {
        ok: false,
        error: "Too many admin actions. Please wait and try again.",
        code: "RATE_LIMITED",
      },
      { id: "admin-catalog-rate" },
    );
    expect(toast.warning).toHaveBeenCalledWith(
      "Too many admin actions. Please wait and try again.",
      { id: "admin-catalog-rate" },
    );
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("maps other failures to error toasts using the safe result message", async () => {
    const { notifyAdminMutationFailure } =
      await import("@/components/admin/admin-mutation-toast");
    notifyAdminMutationFailure(
      {
        ok: false,
        error: "Product slug is already in use.",
        code: "CONFLICT",
      },
      { id: "admin-product-save" },
    );
    expect(toast.error).toHaveBeenCalledWith(
      "Product slug is already in use.",
      {
        id: "admin-product-save",
      },
    );
  });

  it("emits warning toasts for safe follow-up messages after confirmed mutations", async () => {
    const { notifyAdminMutationWarning } =
      await import("@/components/admin/admin-mutation-toast");
    notifyAdminMutationWarning(
      "Status updated, but the customer notification email could not be delivered. The appointment status was kept.",
      { id: "admin-appointment-confirm-email-1" },
    );
    expect(toast.warning).toHaveBeenCalledWith(
      "Status updated, but the customer notification email could not be delivered. The appointment status was kept.",
      { id: "admin-appointment-confirm-email-1" },
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });
});
