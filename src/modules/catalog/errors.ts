export type CatalogDomainErrorCode =
  | "VALIDATION"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INVALID_TRANSITION"
  | "FORBIDDEN_STATUS_CHANGE"
  | "INACTIVE_REFERENCE"
  | "ACTOR_REQUIRED";

export class CatalogDomainError extends Error {
  readonly code: CatalogDomainErrorCode;

  constructor(code: CatalogDomainErrorCode, message: string) {
    super(message);
    this.name = "CatalogDomainError";
    this.code = code;
  }
}
