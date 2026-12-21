import type { EmailOtpType } from '@supabase/supabase-js';

export const ALLOWED_OTP_TYPES: ReadonlySet<EmailOtpType> = new Set<EmailOtpType>([
  'recovery',
  'email',
  'signup',
  'invite',
  'magiclink',
  'email_change',
]);

export type CallbackFailureDetail = 'missing_token' | 'pkce_mismatch' | 'expired_or_used';

export function isAllowedOtpType(value: string | null | undefined): value is EmailOtpType {
  if (!value) return false;
  return ALLOWED_OTP_TYPES.has(value as EmailOtpType);
}

export function classifyCallbackFailure(message: string | undefined): CallbackFailureDetail {
  const normalized = (message ?? '').toLowerCase();
  if (
    normalized.includes('code verifier') ||
    normalized.includes('pkce') ||
    normalized.includes('flow state')
  ) {
    return 'pkce_mismatch';
  }
  return 'expired_or_used';
}
