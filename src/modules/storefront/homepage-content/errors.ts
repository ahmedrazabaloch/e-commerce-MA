export type HomepageContentDomainErrorCode =
  | "VALIDATION"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INVALID_TRANSITION"
  | "ACTOR_REQUIRED";

export class HomepageContentDomainError extends Error {
  readonly code: HomepageContentDomainErrorCode;

  constructor(code: HomepageContentDomainErrorCode, message: string) {
    super(message);
    this.name = "HomepageContentDomainError";
    this.code = code;
  }
}
