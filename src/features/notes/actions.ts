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
  publishNoteSchema,
  savePersonalNoteSchema,
  type PublishNoteInput,
  type SavePersonalNoteInput,
} from '@/features/notes/schemas';

export async function savePersonalNoteAction(
  input: SavePersonalNoteInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = savePersonalNoteSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check your note fields.',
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
      .from('personal_notes')
      .update({
        title: parsed.data.title,
        note_type: parsed.data.noteType,
        content: cleanDoc as unknown as Json,
        search_text: searchText,
        bookmark_url: parsed.data.bookmarkUrl || null,
        tags,
        ...(parsed.data.isPinned !== undefined ? { is_pinned: parsed.data.isPinned } : {}),
      })
      .eq('id', parsed.data.id)
      .eq('author_id', ctx.userId)
      .select('id')
      .single();

    if (error || !data) return mapPostgresError(error);
    revalidatePath('/my/notes');
    return ok({ id: data.id });
  }

  const { data, error } = await supabase
    .from('personal_notes')
    .insert({
      org_id: ctx.organization.id,
      author_id: ctx.userId,
      title: parsed.data.title,
      note_type: parsed.data.noteType,
      content: cleanDoc as unknown as Json,
      search_text: searchText,
      bookmark_url: parsed.data.bookmarkUrl || null,
      tags,
      is_pinned: parsed.data.isPinned ?? false,
    })
    .select('id')
    .single();

  if (error || !data) return mapPostgresError(error);

  revalidatePath('/my/notes');
  return ok({ id: data.id });
}

export async function togglePinPersonalNoteAction(input: {
  id: string;
  isPinned: boolean;
}): Promise<ActionResult<{ updated: true }>> {
  const ctx = await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('personal_notes')
    .update({ is_pinned: input.isPinned })
    .eq('id', input.id)
    .eq('author_id', ctx.userId);
  if (error) return mapPostgresError(error);
  revalidatePath('/my/notes');
  return ok({ updated: true });
}

export async function deletePersonalNoteAction(
  id: string,
): Promise<ActionResult<{ deleted: true }>> {
  const ctx = await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('personal_notes')
    .delete()
    .eq('id', id)
    .eq('author_id', ctx.userId);
  if (error) return mapPostgresError(error);
  revalidatePath('/my/notes');
  return ok({ deleted: true });
}

/**
 * Safe one-way copy from a strictly private Personal Note into a new Knowledge Hub draft.
 * Future edits to the private note NEVER mutate the shared article.
 */
export async function copyNoteToKnowledgeDraftAction(
  input: PublishNoteInput,
): Promise<ActionResult<{ articleId: string }>> {
  const ctx = await requireActiveMember();
  const parsed = publishNoteSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Please check the destination article settings.');
  }

  const supabase = await createServerSupabaseClient();
  const { data: note } = await supabase
    .from('personal_notes')
    .select('*')
    .eq('id', parsed.data.noteId)
    .eq('author_id', ctx.userId)
    .maybeSingle();

  if (!note) return fail('NOT_FOUND', 'Personal note not found.');

  const baseSlug = slugifyProjectName(note.title) || 'article';
  const slug = `${baseSlug}-${crypto.randomBytes(3).toString('hex')}`;

  const { data: article, error } = await supabase
    .from('knowledge_articles')
    .insert({
      org_id: ctx.organization.id,
      author_id: ctx.userId,
      updated_by: ctx.userId,
      project_id: parsed.data.projectId || null,
      source_note_id: note.id,
      title: note.title,
      slug,
      category: parsed.data.category,
      tags: note.tags,
      excerpt: parsed.data.excerpt || note.search_text.slice(0, 180) || null,
      content: note.content,
      search_text: note.search_text,
      status: 'draft',
    })
    .select('id')
    .single();

  if (error || !article) return mapPostgresError(error);

  revalidatePath('/knowledge');
  return ok({ articleId: article.id });
}
