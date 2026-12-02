export type ReelDomainErrorCode =
  "VALIDATION" | "NOT_FOUND" | "CONFLICT" | "ACTOR_REQUIRED" | "LIMIT";

export class ReelDomainError extends Error {
  readonly code: ReelDomainErrorCode;

  constructor(code: ReelDomainErrorCode, message: string) {
    super(message);
    this.name = "ReelDomainError";
    this.code = code;
  }
}
