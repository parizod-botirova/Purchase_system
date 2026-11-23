/** The signed-in principal attached to the request by `JwtAuthGuard` (FEAT-01). */
export interface AuthUser {
  id: string;
  session_id: string;
  /** Effective permission codes (own roles + active delegations), loaded per request. */
  permissions: string[];
  must_change_password: boolean;
}
