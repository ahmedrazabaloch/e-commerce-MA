export type QuotationDomainErrorCode =
  | "VALIDATION"
  | "RATE_LIMITED"
  | "CONFLICT"
  | "NOT_FOUND"
  | "INVALID_TRANSITION"
  | "ACTOR_REQUIRED"
  | "INTERNAL";

export class QuotationDomainError extends Error {
  readonly code: QuotationDomainErrorCode;

  constructor(code: QuotationDomainErrorCode, message: string) {
    super(message);
    this.name = "QuotationDomainError";
    this.code = code;
  }
}
