'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { requireActiveMember } from '@/lib/auth/session';
import { fail, mapPostgresError, ok, type ActionResult } from '@/lib/errors';
import { slugifyProjectName } from '@/lib/files';
import type { Json } from '@/lib/supabase/database.types';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { extractPlainTextFromTipTap, sanitizeTipTapDoc } from '@/lib/tiptap';
import {
  saveKnowledgeArticleSchema,
  type SaveKnowledgeArticleInput,
} from '@/features/knowledge/schemas';

export async function saveKnowledgeArticleAction(
  input: SaveKnowledgeArticleInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = saveKnowledgeArticleSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check the article details.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const cleanDoc = sanitizeTipTapDoc(parsed.data.content);
  const searchText = extractPlainTextFromTipTap(cleanDoc);
  const tags = Array.from(
    new Set((parsed.data.tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean)),
  );
  const supabase = await createServerSupabaseClient();

  if (parsed.data.id) {
    const { data, error } = await supabase
      .from('knowledge_articles')
      .update({
        updated_by: ctx.userId,
        project_id: parsed.data.projectId || null,
        title: parsed.data.title,
        category: parsed.data.category,
        tags,
        excerpt: parsed.data.excerpt || null,
        content: cleanDoc as unknown as Json,
        search_text: searchText,
        status: parsed.data.status,
      })
      .eq('id', parsed.data.id)
      .eq('org_id', ctx.organization.id)
      .select('id')
      .maybeSingle();

    if (error) return mapPostgresError(error);
    if (!data) return fail('FORBIDDEN', 'You do not have permission to edit this article.');

    revalidatePath('/knowledge');
    revalidatePath(`/knowledge/${data.id}`);
    if (parsed.data.status === 'published') {
      revalidatePath('/activity');
      revalidatePath('/overview');
    }
    return ok({ id: data.id });
  }

  const baseSlug = slugifyProjectName(parsed.data.title) || 'article';
  const slug = `${baseSlug}-${crypto.randomBytes(3).toString('hex')}`;

  const { data, error } = await supabase
    .from('knowledge_articles')
    .insert({
      org_id: ctx.organization.id,
      author_id: ctx.userId,
      updated_by: ctx.userId,
      project_id: parsed.data.projectId || null,
      title: parsed.data.title,
      slug,
      category: parsed.data.category,
      tags,
      excerpt: parsed.data.excerpt || null,
      content: cleanDoc as unknown as Json,
      search_text: searchText,
      status: parsed.data.status,
    })
    .select('id')
    .single();

  if (error || !data) return mapPostgresError(error);

  revalidatePath('/knowledge');
  if (parsed.data.status === 'published') revalidatePath('/activity');
  return ok({ id: data.id });
}

export async function deleteKnowledgeArticleAction(
  articleId: string,
): Promise<ActionResult<{ deleted: true }>> {
  const ctx = await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('knowledge_articles')
    .delete()
    .eq('id', articleId)
    .eq('org_id', ctx.organization.id);
  if (error) return mapPostgresError(error);
  revalidatePath('/knowledge');
  return ok({ deleted: true });
}
