import crypto from 'node:crypto';

export const INVITE_TTL_DAYS = 7;
export const RESET_LINK_TTL_HOURS = 24;

/**
 * Generates a cryptographically strong URL-safe token (32 random bytes)
 * and its SHA-256 hex digest. Only the digest is persisted in PostgreSQL.
 */
export function generateInviteToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  return {
    rawToken,
    tokenHash: hashInviteToken(rawToken),
  };
}

export function hashInviteToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function getInviteExpiryDate(days = INVITE_TTL_DAYS): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

export function getResetLinkExpiryDate(hours = RESET_LINK_TTL_HOURS): Date {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}
