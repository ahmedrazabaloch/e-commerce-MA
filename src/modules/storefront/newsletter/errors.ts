export type NewsletterDomainErrorCode =
  | "VALIDATION"
  | "RATE_LIMITED"
  | "NOT_FOUND"
  | "INVALID_TOKEN"
  | "INVALID_TRANSITION"
  | "ACTOR_REQUIRED"
  | "INTERNAL";

export class NewsletterDomainError extends Error {
  readonly code: NewsletterDomainErrorCode;

  constructor(code: NewsletterDomainErrorCode, message: string) {
    super(message);
    this.name = "NewsletterDomainError";
    this.code = code;
  }
}
