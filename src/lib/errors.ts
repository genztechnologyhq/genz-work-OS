export type ActionErrorCode =
  'UNAUTHORIZED' | 'FORBIDDEN' | 'VALIDATION' | 'NOT_FOUND' | 'CONFLICT' | 'CONFIG' | 'INTERNAL';

export type ActionError = {
  code: ActionErrorCode;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: ActionError };

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function fail<T>(
  code: ActionErrorCode,
  message: string,
  fieldErrors?: Record<string, string[]>,
): ActionResult<T> {
  return {
    ok: false,
    error: fieldErrors ? { code, message, fieldErrors } : { code, message },
  };
}

export function mapPostgresError<T>(
  error: { code?: string; message?: string; details?: string; hint?: string } | null,
): ActionResult<T> {
  if (!error) {
    return fail('INTERNAL', 'An unexpected error occurred.');
  }

  switch (error.code) {
    case '23505':
      return fail('CONFLICT', 'A matching record already exists.');
    case '23503':
      return fail('VALIDATION', 'A referenced record does not exist.');
    case '22P02':
      return fail('VALIDATION', 'One or more values are invalid.');
    case '42501':
      console.error('[mapPostgresError:42501]', {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      return fail('FORBIDDEN', 'You do not have permission to perform this action.');
    case 'P0001':
      return fail('CONFLICT', error.message ?? 'Operation violated an organization safeguard.');
    default:
      console.error('[mapPostgresError]', {
        code: error.code,
        message: error.message,
        details: error.details,
      });
      return fail('INTERNAL', 'Something went wrong while saving your changes. Please try again.');
  }
}
