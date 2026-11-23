/** Row shapes for refresh-token sessions and sign-in attempts. */

export type RevokeReason = 'sign_out' | 'rotated' | 'reuse' | 'admin' | 'password';

export interface UserSessionRow {
  id: string;
  user_id: string;
  refresh_token_hash: string;
  family_id: string;
  expires_at: string;
  revoked_at: string | null;
  revoke_reason: RevokeReason | null;
}

export type SignInFailureReason =
  | 'wrong_password'
  | 'unknown_user'
  | 'locked'
  | 'inactive';

export interface SignInAttemptInput {
  user_number_entered: string | null;
  user_id: string | null;
  succeeded: boolean;
  failure_reason: SignInFailureReason | null;
  ip: string | null;
  user_agent: string | null;
}
