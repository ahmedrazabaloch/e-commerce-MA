export type HeroDomainErrorCode =
  | "VALIDATION"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INVALID_TRANSITION"
  | "ACTOR_REQUIRED";

export class HeroDomainError extends Error {
  readonly code: HeroDomainErrorCode;

  constructor(code: HeroDomainErrorCode, message: string) {
    super(message);
    this.name = "HeroDomainError";
    this.code = code;
  }
}
