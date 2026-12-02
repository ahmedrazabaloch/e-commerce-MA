import { describe, expect, it } from "vitest";
import {
  buildStaffAccessDeniedLoginPath,
  STAFF_ACCESS_DENIED_ERROR,
} from "@/modules/identity/auth-redirect";

describe("admin access-denied recovery URL", () => {
  it("never embeds an /admin callback that would re-enter the shell loop", () => {
    const path = buildStaffAccessDeniedLoginPath();
    expect(path).toContain(`error=${STAFF_ACCESS_DENIED_ERROR}`);
    expect(path).not.toContain("callbackUrl=");
    expect(path).not.toContain("%2Fadmin");
  });
});
