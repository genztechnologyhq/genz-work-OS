'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { canViewTeamPerformance } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import { fail, mapPostgresError, ok, type ActionResult } from '@/lib/errors';
import { createServerSupabaseClient } from '@/lib/supabase/server';

const updateDimensionSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]*$/),
  label: z.string().trim().min(2, 'Enter a dimension label.').max(80),
  description: z.string().trim().min(4, 'Enter a description.').max(400),
  evidenceGuidance: z.string().trim().min(4, 'Enter evidence guidance.').max(400),
});

export async function updatePerformanceDimensionAction(
  input: z.infer<typeof updateDimensionSchema>,
): Promise<ActionResult<{ updated: true }>> {
  const ctx = await requireActiveMember();
  if (!canViewTeamPerformance(ctx.membership)) {
    return fail('FORBIDDEN', 'Only the primary Admin can edit performance dimensions.');
  }

  const parsed = updateDimensionSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Check the label, description, and evidence guidance.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('performance_dimensions')
    .update({
      label: parsed.data.label,
      description: parsed.data.description,
      evidence_guidance: parsed.data.evidenceGuidance,
    })
    .eq('key', parsed.data.key);

  if (error) return mapPostgresError(error);
  revalidatePath('/settings/admin');
  revalidatePath('/performance', 'layout');
  return ok({ updated: true });
}
