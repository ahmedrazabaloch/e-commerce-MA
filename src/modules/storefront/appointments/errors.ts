export type AppointmentDomainErrorCode =
  | "VALIDATION"
  | "RATE_LIMITED"
  | "CONFLICT"
  | "NOT_FOUND"
  | "INVALID_TRANSITION"
  | "ACTOR_REQUIRED"
  | "INTERNAL";

export class AppointmentDomainError extends Error {
  readonly code: AppointmentDomainErrorCode;

  constructor(code: AppointmentDomainErrorCode, message: string) {
    super(message);
    this.name = "AppointmentDomainError";
    this.code = code;
  }
}
