/** Row shape for the user_delegations table. */
export interface DelegationRow {
  id: string;
  user_id: string;
  delegate_id: string;
  starts_on: string;
  ends_on: string;
  reason: string;
  created_by: string | null;
  created_at: string;
  revoked_at: string | null;
  revoked_by: string | null;
}
