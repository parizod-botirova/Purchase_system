import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import jwt from 'jsonwebtoken';
import { env } from '@configs/env.js';

/** Tokens (FEAT-01 Notes): access = short-lived JWT (sub, sid); refresh = opaque, only
 * its HMAC hash is stored. The access token carries no permissions, so permission changes
 * take effect on the next request. */
@Injectable()
export class TokenService {
  /** Sign a short-lived access token carrying the user id (`sub`) and session id (`sid`). */
  issueAccessToken(userId: string, sessionId: string): string {
    return jwt.sign({ sub: userId, sid: sessionId }, env().JWT_ACCESS_SECRET, {
      algorithm: 'HS256',
      expiresIn: env().JWT_ACCESS_TTL,
    });
  }

  /** A fresh opaque refresh token (never stored in clear; see `hashRefreshToken`). */
  generateRefreshToken(): string {
    return randomBytes(32).toString('hex');
  }

  /** HMAC-SHA256 of a refresh token, keyed by `SESSION_TOKEN_SECRET`; this is what we store. */
  hashRefreshToken(token: string): string {
    return createHmac('sha256', env().SESSION_TOKEN_SECRET)
      .update(token)
      .digest('hex');
  }

  /** A new session family id (one family per sign-in; rotation keeps the family). */
  newFamilyId(): string {
    return randomUUID();
  }

  /** Access-token lifetime in seconds (for the `expires_in` field). */
  accessTtlSeconds(): number {
    return env().JWT_ACCESS_TTL;
  }

  /** Absolute expiry for a refresh session. */
  refreshExpiry(): Date {
    return new Date(Date.now() + env().JWT_REFRESH_TTL * 1000);
  }
}
