import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { DataSource } from 'typeorm';
import { migrate } from '../../src/database/migrate.js';
import { seed } from '../../src/database/seed.js';
import { AuthService } from '../../src/modules/identity/services/auth.service.js';
import { PasswordService } from '../../src/modules/identity/services/password.service.js';
import { ErrorCode } from '../../src/shared/constants/errors.js';
import { DATA_SOURCE } from '../../src/shared/constants/tokens.js';
import { bootTestApp } from '../helpers.js';

/**
 * FEAT-01 — identity at the service layer against real infrastructure: sign-in (an unknown
 * user and a wrong password both return the same 401; the 5th failure locks the account),
 * refresh-token rotation and reuse, and change-password (wrong current, weak, reused, and a
 * success that clears must_change_password). The test seeds a known password onto the admin
 * AD-00001, snapshots its security row first, and restores it afterwards so the dev database
 * is left as it was (and it never depends on the database's existing admin password).
 */
describe('Identity 01 — auth flows (e2e, real infrastructure)', () => {
  let app: NestFastifyApplication;
  let db: DataSource;
  let auth: AuthService;
  let adId: string;
  let snapshot: Record<string, unknown> | undefined;
  const ctx = { ip: null, userAgent: null };
  const START_PW = 'StartPass123';
  // unique per run: password history outlives the test, so a fixed value would be "reused" next time
  const NEW_PW = `FreshPass${Date.now()}`;
  let startedAt: Date;

  beforeAll(async () => {
    app = await bootTestApp([]);
    db = app.get(DATA_SOURCE);
    await migrate(db);
    await seed(db, false);
    auth = app.get(AuthService);
    startedAt = new Date();
    [{ id: adId }] = await db.query<{ id: string }[]>("SELECT id FROM users WHERE number = 'AD-00001'");
    [snapshot] = await db.query<Record<string, unknown>[]>(
      `SELECT password_hash, must_change_password, failed_sign_in_count, locked_until, temp_password_expires_at
         FROM user_security WHERE user_id = $1`,
      [adId],
    );
    // seed a known starting password so the test never depends on the DB's existing admin password
    const startHash = await app.get(PasswordService).hash(START_PW);
    await db.query(
      `UPDATE user_security SET password_hash = $1, must_change_password = true,
         failed_sign_in_count = 0, locked_until = NULL, temp_password_expires_at = NULL
       WHERE user_id = $2`,
      [startHash, adId],
    );
  }, 60000);

  afterAll(async () => {
    // drop the password history this test added, so the database is left as it was
    await db.query('DELETE FROM password_history WHERE user_id = $1 AND created_at >= $2', [adId, startedAt]);
    if (snapshot) {
      await db.query(
        `UPDATE user_security SET password_hash = $1, must_change_password = $2,
           failed_sign_in_count = $3, locked_until = $4, temp_password_expires_at = $5
         WHERE user_id = $6`,
        [
          snapshot.password_hash,
          snapshot.must_change_password,
          snapshot.failed_sign_in_count,
          snapshot.locked_until,
          snapshot.temp_password_expires_at,
          adId,
        ],
      );
    }
    await app.close();
  }, 30000);

  it('sign-in 401s, refresh rotation + reuse, change-password guards, and lockout', async () => {
    // unknown user and wrong password: the same 401 (no enumeration)
    await expect(auth.signIn('ZZ-99999', START_PW, ctx)).rejects.toMatchObject({ code: ErrorCode.AUTH_INVALID_CREDENTIALS });
    await expect(auth.signIn('AD-00001', 'nope', ctx)).rejects.toMatchObject({ code: ErrorCode.AUTH_INVALID_CREDENTIALS });

    // correct sign-in: token pair + must_change_password (we seeded it true)
    const signed = await auth.signIn('AD-00001', START_PW, ctx);
    expect(signed.must_change_password).toBe(true);
    expect(signed.access_token).toBeTruthy();
    const refresh1 = signed.refresh_token;

    // refresh rotates the token; reusing the old one revokes the whole family
    const pair2 = await auth.refresh(refresh1, ctx);
    expect(pair2.refresh_token).not.toBe(refresh1);
    await expect(auth.refresh(refresh1, ctx)).rejects.toMatchObject({ code: ErrorCode.AUTH_REFRESH_REUSED });
    // the reuse ended the whole sign-in: the rotated token is dead too
    await expect(auth.refresh(pair2.refresh_token, ctx)).rejects.toMatchObject({ code: ErrorCode.AUTH_REFRESH_REUSED });

    // sign in again for a live session for change-password (it is kept; the others are revoked)
    await auth.signIn('AD-00001', START_PW, ctx);
    const [{ id: sessionId }] = await db.query<{ id: string }[]>(
      'SELECT id FROM user_sessions WHERE user_id = $1 AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 1',
      [adId],
    );

    // change-password guards
    await expect(auth.changePassword(adId, sessionId, 'wrong-current-9', NEW_PW)).rejects.toMatchObject({ code: ErrorCode.PASSWORD_WRONG_CURRENT });
    await expect(auth.changePassword(adId, sessionId, START_PW, 'weak')).rejects.toMatchObject({ code: ErrorCode.PASSWORD_TOO_WEAK });

    // a successful change clears must_change_password
    await auth.changePassword(adId, sessionId, START_PW, NEW_PW);
    expect((await auth.signIn('AD-00001', NEW_PW, ctx)).must_change_password).toBe(false);

    // the new password is now in history: reusing it is refused
    await expect(auth.changePassword(adId, sessionId, NEW_PW, NEW_PW)).rejects.toMatchObject({ code: ErrorCode.PASSWORD_REUSED });

    // lockout: the 5th wrong password locks the account (default lockout_attempts = 5)
    for (let i = 0; i < 4; i += 1) {
      await expect(auth.signIn('AD-00001', 'nope', ctx)).rejects.toMatchObject({ code: ErrorCode.AUTH_INVALID_CREDENTIALS });
    }
    await expect(auth.signIn('AD-00001', 'nope', ctx)).rejects.toMatchObject({ code: ErrorCode.ACCOUNT_LOCKED });
    // locked: even the right password is refused until locked_until passes
    await expect(auth.signIn('AD-00001', NEW_PW, ctx)).rejects.toMatchObject({ code: ErrorCode.ACCOUNT_LOCKED });
  }, 30000); // ~15 password hashes
});
