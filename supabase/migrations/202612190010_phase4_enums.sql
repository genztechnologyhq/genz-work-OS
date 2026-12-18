-- GenZ Work OS — Phase 4: Enum Additions (committed ahead of referencing constraints/triggers)

alter type public.entity_type add value if not exists 'learning_record';
alter type public.entity_type add value if not exists 'team_session';
alter type public.entity_type add value if not exists 'session_topic_suggestion';

alter type public.activity_event_type add value if not exists 'learning.shared';
alter type public.activity_event_type add value if not exists 'session.outcomes_published';

create type public.goal_type as enum ('learning', 'growth', 'delivery');
create type public.goal_status as enum ('active', 'completed', 'paused');

create type public.learning_record_type as enum (
  'article',
  'course',
  'video',
  'experiment',
  'book',
  'project_lesson',
  'workshop'
);

create type public.reflection_visibility as enum ('private', 'managers', 'team');

create type public.session_kind as enum (
  'friday_sharing',
  'team_meeting',
  'client_sync',
  'planning',
  'retrospective'
);

create type public.session_status as enum ('scheduled', 'completed', 'cancelled');

create type public.attendance_status as enum (
  'invited',
  'attending',
  'present',
  'absent',
  'excused'
);

create type public.suggestion_type as enum ('internal_topic', 'external_guest');
create type public.suggestion_status as enum ('proposed', 'planned', 'scheduled', 'declined');
