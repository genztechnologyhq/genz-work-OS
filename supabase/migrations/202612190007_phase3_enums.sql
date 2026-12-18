-- GenZ Work OS — Phase 3: Enum Additions (committed before referencing in constraints/triggers)

alter type public.entity_type add value if not exists 'work_journal';
alter type public.entity_type add value if not exists 'personal_note';
alter type public.entity_type add value if not exists 'knowledge_article';

alter type public.activity_event_type add value if not exists 'journal.published';
alter type public.activity_event_type add value if not exists 'knowledge.published';
alter type public.activity_event_type add value if not exists 'documentation.uploaded';

create type public.journal_status as enum ('draft', 'submitted');
create type public.journal_visibility as enum ('managers', 'team');
create type public.journal_entry_type as enum (
  'task_work',
  'research',
  'meeting',
  'debugging',
  'exploration',
  'documentation',
  'other'
);

create type public.note_type as enum ('note', 'idea', 'technical', 'research', 'bookmark');

create type public.knowledge_category as enum (
  'documentation',
  'tutorial',
  'troubleshooting',
  'adr',
  'best_practice',
  'learning_resource'
);

create type public.article_status as enum ('draft', 'published', 'archived');
