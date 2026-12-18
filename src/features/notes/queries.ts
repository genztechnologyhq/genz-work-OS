import type { NoteType } from '@/lib/auth/permissions';
import type { Json } from '@/lib/supabase/database.types';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { AttachmentItem } from '@/features/projects/queries';

export type PersonalNoteItem = {
  id: string;
  title: string;
  noteType: NoteType;
  content: Json;
  searchText: string;
  bookmarkUrl: string | null;
  tags: string[];
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
  attachments: AttachmentItem[];
};

export async function listMyPersonalNotes(
  orgId: string,
  userId: string,
): Promise<PersonalNoteItem[]> {
  const supabase = await createServerSupabaseClient();
  const { data: rows } = await supabase
    .from('personal_notes')
    .select('*')
    .eq('org_id', orgId)
    .eq('author_id', userId)
    .order('is_pinned', { ascending: false })
    .order('updated_at', { ascending: false });

  if (!rows || rows.length === 0) return [];

  const noteIds = rows.map((r) => r.id);
  const { data: attachments } = await supabase
    .from('attachments')
    .select('*')
    .eq('entity_type', 'personal_note')
    .in('entity_id', noteIds)
    .order('created_at', { ascending: false });

  const attachmentsByNote = new Map<string, AttachmentItem[]>();
  for (const a of attachments ?? []) {
    const list = attachmentsByNote.get(a.entity_id) ?? [];
    list.push({
      id: a.id,
      entityType: 'personal_note',
      entityId: a.entity_id,
      kind: a.kind,
      title: a.title,
      externalUrl: a.external_url,
      mimeType: a.mime_type,
      sizeBytes: a.size_bytes,
      uploadedBy: a.uploaded_by,
      uploadedByName: 'You',
      createdAt: a.created_at,
    });
    attachmentsByNote.set(a.entity_id, list);
  }

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    noteType: r.note_type,
    content: r.content,
    searchText: r.search_text,
    bookmarkUrl: r.bookmark_url,
    tags: r.tags,
    isPinned: r.is_pinned,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    attachments: attachmentsByNote.get(r.id) ?? [],
  }));
}
