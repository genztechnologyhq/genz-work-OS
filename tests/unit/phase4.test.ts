import { describe, expect, it } from 'vitest';

import {
  normalizeResourceUrl,
  saveGoalSchema,
  saveLearningRecordSchema,
  saveMentorshipRecordSchema,
  saveSharedResourceSchema,
  saveWeeklyReflectionSchema,
} from '@/features/learning/schemas';
import {
  convertSuggestionSchema,
  createSuggestionSchema,
  saveSessionSchema,
} from '@/features/sessions/schemas';
import { canManageSessions } from '@/lib/auth/permissions';

const uid = '11111111-1111-4111-8111-111111111111';

describe('Phase 4 Learning & Sessions schemas and permissions', () => {
  it('validates personal goals and learning record URLs', () => {
    expect(
      saveGoalSchema.safeParse({
        goalType: 'learning',
        title: 'Deepen Postgres RLS mastery',
        status: 'active',
        targetDate: '2027-01-31',
        isVisibleToManagers: true,
      }).success,
    ).toBe(true);

    expect(
      saveLearningRecordSchema.safeParse({
        title: 'Bad URL test',
        recordType: 'article',
        summary: 'Read an article about XSS.',
        resourceUrl: 'javascript:alert(1)',
        isShared: true,
        learnedOn: '2026-12-19',
      }).success,
    ).toBe(false);

    expect(
      saveLearningRecordSchema.safeParse({
        title: 'Postgres Indexing Internals',
        recordType: 'article',
        summary: 'Learned GIN vs GiST tradeoffs for search vectors.',
        resourceUrl: 'https://www.postgresql.org/docs/current/gin.html',
        skillTags: ['postgres', 'performance'],
        isShared: true,
        learnedOn: '2026-12-19',
      }).success,
    ).toBe(true);
  });

  it('validates weekly reflections and mentorship records', () => {
    expect(
      saveWeeklyReflectionSchema.safeParse({
        weekStartDate: '2026-12-14',
        wins: 'Shipped Phase 4 schema and RLS policies.',
        visibility: 'managers',
      }).success,
    ).toBe(true);

    expect(
      saveWeeklyReflectionSchema.safeParse({
        weekStartDate: '12/14/2026',
        visibility: 'private',
      }).success,
    ).toBe(false);

    expect(
      saveMentorshipRecordSchema.safeParse({
        menteeId: uid,
        sessionDate: '2026-12-19',
        topics: 'Code review clarity and API contract design',
        nextCheckIn: '2026-12-26',
      }).success,
    ).toBe(true);
  });

  it('validates sessions, safe location links, and external guest requirements', () => {
    expect(
      saveSessionSchema.safeParse({
        title: 'Friday Sharing: Offline Sync',
        sessionKind: 'friday_sharing',
        status: 'scheduled',
        scheduledDate: '2026-12-25',
        scheduledTime: '14:00',
        durationMinutes: 60,
        locationOrLink: 'javascript:alert(1)',
      }).success,
    ).toBe(false);

    expect(
      saveSessionSchema.safeParse({
        title: 'Weekly Sync #1',
        sessionKind: 'team_meeting',
        status: 'scheduled',
        scheduledDate: '2026-12-21',
        scheduledTime: '10:00',
        durationMinutes: 45,
        locationOrLink: 'Addis Office — Main Room',
      }).success,
    ).toBe(true);

    expect(
      createSuggestionSchema.safeParse({
        title: 'Scaling AgriX webhooks',
        suggestionType: 'external_guest',
        guestName: '',
      }).success,
    ).toBe(false);

    expect(
      createSuggestionSchema.safeParse({
        title: 'Scaling AgriX webhooks',
        suggestionType: 'external_guest',
        guestName: 'Dr. Selam Tesfaye',
        guestExpertise: 'Distributed Systems',
        guestContact: 'selam@example.org',
      }).success,
    ).toBe(true);

    expect(
      convertSuggestionSchema.safeParse({
        suggestionId: uid,
        scheduledDate: '2026-12-25',
        scheduledTime: '14:00',
        durationMinutes: 60,
        locationOrLink: 'https://meet.google.com/abc-defg-hij',
      }).success,
    ).toBe(true);
  });

  it('enforces canManageSessions role matrix', () => {
    expect(canManageSessions({ role: 'founder_admin', status: 'active' })).toBe(true);
    expect(canManageSessions({ role: 'product_manager', status: 'active' })).toBe(true);
    expect(canManageSessions({ role: 'project_lead', status: 'active' })).toBe(true);
    expect(canManageSessions({ role: 'developer', status: 'active' })).toBe(false);
    expect(canManageSessions({ role: 'designer', status: 'active' })).toBe(false);
    expect(canManageSessions({ role: 'intern', status: 'active' })).toBe(false);
    expect(canManageSessions({ role: 'founder_admin', status: 'deactivated' })).toBe(false);
  });

  it('normalizes bare domains and validates shared resource links safely', () => {
    expect(normalizeResourceUrl('roadmap.sh')).toBe('https://roadmap.sh');
    expect(normalizeResourceUrl('https://docs.flutter.dev')).toBe('https://docs.flutter.dev');
    expect(normalizeResourceUrl('javascript:alert(1)')).toBe('javascript:alert(1)');

    expect(
      saveSharedResourceSchema.safeParse({
        title: 'Roadmap.sh',
        resourceUrl: 'roadmap.sh/backend',
        recordType: 'course',
        skillTags: ['backend'],
        learnedOn: '2026-12-22',
      }).success,
    ).toBe(true);

    expect(
      saveSharedResourceSchema.safeParse({
        title: 'Unsafe',
        resourceUrl: 'javascript:alert(1)',
        recordType: 'article',
        learnedOn: '2026-12-22',
      }).success,
    ).toBe(false);

    expect(
      saveSharedResourceSchema.safeParse({
        title: 'Missing link',
        resourceUrl: '',
        recordType: 'video',
        learnedOn: '2026-12-22',
      }).success,
    ).toBe(false);
  });
});
