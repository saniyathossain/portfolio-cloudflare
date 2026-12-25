/** `event` of every security log record. security.json `abuseProtection.strikes` may only use these names. */
export enum SecurityEventName {
  ScannerProbe = "scanner_probe",
  PathTraversal = "path_traversal",
  ControlCharacters = "control_characters",
  BadEncoding = "bad_encoding",
  MethodBlocked = "method_blocked",
  UrlTooLong = "url_too_long",
  CrossOriginPostBlocked = "cross_origin_post_blocked",
  OversizedBodyBlocked = "oversized_body_blocked",
  HoneypotTriggered = "honeypot_triggered",
  CaptchaFailed = "captcha_failed",
  RateLimitExceeded = "rate_limit_exceeded",
  AdminAuthFailed = "admin_auth_failed",
  AdminLockedOut = "admin_locked_out",
  PreviewTokenRejected = "preview_token_rejected",
  CspViolation = "csp_violation",
  ClientBanned = "client_banned",
}
