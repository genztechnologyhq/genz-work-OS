import { describe, expect, it } from 'vitest';

import {
  canContributeByRole,
  canCreateProject,
  canDeleteProject,
  canManageProjectByRole,
} from '@/lib/auth/permissions';
import { isOverdueDate } from '@/lib/dates';
import { deriveProjectCode, sanitizeFileName, slugifyProjectName } from '@/lib/files';
import { extractPlainTextFromTipTap, isSafeHttpUrl, sanitizeTipTapDoc } from '@/lib/tiptap';
import { addAttachmentLinkSchema, createProjectSchema } from '@/features/projects/schemas';
import { createTaskSchema, moveTaskSchema } from '@/features/tasks/schemas';

describe('Phase 2 RBAC helpers', () => {
  const founder = { role: 'founder_admin' as const, status: 'active' as const };
  const pm = { role: 'product_manager' as const, status: 'active' as const };
  const dev = { role: 'developer' as const, status: 'active' as const };

  it('scopes project creation, governance, deletion, and viewer restrictions', () => {
    expect(canCreateProject(founder)).toBe(true);
    expect(canCreateProject(pm)).toBe(true);
    expect(canCreateProject(dev)).toBe(false);

    expect(canDeleteProject(founder)).toBe(true);
    expect(canDeleteProject(pm)).toBe(false);

    expect(canManageProjectByRole(dev, 'lead')).toBe(true);
    expect(canManageProjectByRole(dev, 'member')).toBe(false);

    expect(canContributeByRole(dev, 'member')).toBe(true);
    expect(canContributeByRole(dev, 'viewer')).toBe(false);
    expect(canContributeByRole(founder, 'viewer')).toBe(false);
  });
});

describe('TipTap XSS sanitization & plain-text extraction', () => {
  it('strips dangerous node types and javascript: links', () => {
    const dirty = {
      type: 'doc',
      content: [
        { type: 'script', content: [{ type: 'text', text: 'alert(1)' }] },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Evil link',
              marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
            },
            {
              type: 'text',
              text: ' Safe link',
              marks: [{ type: 'link', attrs: { href: 'https://genz.et' } }],
            },
          ],
        },
      ],
    };

    const clean = sanitizeTipTapDoc(dirty);
    expect(clean.content).toHaveLength(1);
    expect(clean.content?.[0]?.content?.[0]?.marks).toBeUndefined();
    expect(clean.content?.[0]?.content?.[1]?.marks?.[0]?.attrs?.href).toBe('https://genz.et');
    expect(extractPlainTextFromTipTap(clean)).toBe('Evil link Safe link');
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('https://github.com/genztechnologyhq')).toBe(true);
  });
});

describe('File & project helpers', () => {
  it('sanitizes filenames and generates project slugs/codes', () => {
    expect(sanitizeFileName('../../etc/passwd')).toBe('passwd');
    expect(sanitizeFileName('my spec (v2).pdf')).toBe('my_spec_v2_.pdf');
    expect(slugifyProjectName('AgriX Mobile Platform')).toBe('agrix-mobile-platform');
    expect(deriveProjectCode('AgriX')).toBe('AGRI');
    expect(deriveProjectCode('Client Portal App')).toBe('CPA');
  });

  it('detects overdue tasks accurately while ignoring completed tasks', () => {
    expect(isOverdueDate('2026-12-10', 'in_progress', '2026-12-19')).toBe(true);
    expect(isOverdueDate('2026-12-19', 'in_progress', '2026-12-19')).toBe(false);
    expect(isOverdueDate('2026-12-10', 'completed', '2026-12-19')).toBe(false);
    expect(isOverdueDate(null, 'todo', '2026-12-19')).toBe(false);
  });
});

describe('Phase 2 Zod schemas', () => {
  const uid1 = '11111111-1111-4111-8111-111111111111';
  const uid2 = '22222222-2222-4222-8222-222222222222';

  it('enforces responsible owner outside backlog and valid date ranges', () => {
    expect(
      createTaskSchema.safeParse({
        projectId: uid1,
        title: 'API endpoint',
        status: 'todo',
        priority: 'high',
        ownerId: '',
      }).success,
    ).toBe(false);

    expect(
      createTaskSchema.safeParse({
        projectId: uid1,
        title: 'Future idea',
        status: 'backlog',
        priority: 'low',
        ownerId: '',
      }).success,
    ).toBe(true);

    expect(
      createTaskSchema.safeParse({
        projectId: uid1,
        title: 'Bad dates',
        status: 'todo',
        priority: 'medium',
        ownerId: uid2,
        startDate: '2026-12-20',
        dueDate: '2026-12-10',
      }).success,
    ).toBe(false);

    expect(
      moveTaskSchema.safeParse({
        taskId: uid1,
        status: 'in_progress',
        position: 1000,
        expectedVersion: 2,
      }).success,
    ).toBe(true);
  });

  it('validates project creation and rejects unsafe attachment link schemes', () => {
    expect(
      createProjectSchema.safeParse({
        name: 'AgriX',
        code: 'AGX',
        projectType: 'internal_product',
        status: 'active',
        priority: 'high',
        visibility: 'org',
        projectManagerId: uid1,
      }).success,
    ).toBe(true);

    expect(
      addAttachmentLinkSchema.safeParse({
        entityType: 'task',
        entityId: uid1,
        title: 'Bad link',
        url: 'javascript:alert(1)',
      }).success,
    ).toBe(false);
  });
});
