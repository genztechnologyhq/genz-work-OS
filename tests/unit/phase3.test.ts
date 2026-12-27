import { describe, expect, it } from 'vitest';

import { saveJournalSchema } from '@/features/journal/schemas';
import { saveKnowledgeArticleSchema } from '@/features/knowledge/schemas';
import { publishNoteSchema, savePersonalNoteSchema } from '@/features/notes/schemas';
import { ALLOWED_ATTACHMENT_MIME_TYPES, isImageMime } from '@/lib/files';

const uid = '11111111-1111-4111-8111-111111111111';

describe('Phase 3 Documentation Zod schemas', () => {
  it('allows empty draft journals but requires workedOn on submit', () => {
    expect(
      saveJournalSchema.safeParse({
        entryDate: '2026-12-19',
        entryType: 'research',
        workedOn: '',
        visibility: 'managers',
        status: 'draft',
      }).success,
    ).toBe(true);

    expect(
      saveJournalSchema.safeParse({
        entryDate: '2026-12-19',
        entryType: 'research',
        workedOn: '   ',
        visibility: 'team',
        status: 'submitted',
      }).success,
    ).toBe(false);

    expect(
      saveJournalSchema.safeParse({
        entryDate: '2026-12-19',
        entryType: 'debugging',
        workedOn: 'Resolved RLS recursion on comments policy.',
        visibility: 'team',
        status: 'submitted',
      }).success,
    ).toBe(true);
  });

  it('rejects javascript: bookmark URLs on personal notes', () => {
    expect(
      savePersonalNoteSchema.safeParse({
        title: 'Bad bookmark',
        noteType: 'bookmark',
        bookmarkUrl: 'javascript:alert(1)',
      }).success,
    ).toBe(false);

    expect(
      savePersonalNoteSchema.safeParse({
        title: 'Supabase Docs',
        noteType: 'bookmark',
        bookmarkUrl: 'https://supabase.com/docs',
      }).success,
    ).toBe(true);
  });

  it('validates note copy and Knowledge Hub article schemas', () => {
    expect(
      publishNoteSchema.safeParse({
        noteId: uid,
        category: 'adr',
      }).success,
    ).toBe(true);

    expect(
      saveKnowledgeArticleSchema.safeParse({
        title: 'ADR-001: Offline Sync',
        category: 'adr',
        status: 'published',
        tags: ['flutter', 'agrix'],
      }).success,
    ).toBe(true);
  });

  it('allows safe screenshot image MIME types and rejects SVG/HTML', () => {
    expect(isImageMime('image/png')).toBe(true);
    expect(isImageMime('image/jpeg')).toBe(true);
    expect(isImageMime('image/webp')).toBe(true);
    expect(isImageMime('image/svg+xml')).toBe(false);
    expect(isImageMime('text/html')).toBe(false);
    expect((ALLOWED_ATTACHMENT_MIME_TYPES as readonly string[]).includes('image/png')).toBe(true);
    expect((ALLOWED_ATTACHMENT_MIME_TYPES as readonly string[]).includes('image/svg+xml')).toBe(
      false,
    );
  });
});
