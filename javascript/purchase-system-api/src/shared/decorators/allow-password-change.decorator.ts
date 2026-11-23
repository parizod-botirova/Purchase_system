import { SetMetadata } from '@nestjs/common';

export const ALLOW_PASSWORD_CHANGE_KEY = 'allow_password_change';

/** Marks the routes reachable while `must_change_password` is true: change-password, me
 * and sign-out. Every other route returns `403 PASSWORD_CHANGE_REQUIRED`. */
export const AllowPasswordChange = () =>
  SetMetadata(ALLOW_PASSWORD_CHANGE_KEY, true);
