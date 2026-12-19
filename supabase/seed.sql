-- GenZ Work OS — Production-Safe Seed Data (No fake users or passwords)
-- Safe to run repeatedly (idempotent via ON CONFLICT DO NOTHING).

-- 1. Single GenZ Technology organization
insert into public.organizations (
  id,
  name,
  slug,
  tagline,
  timezone,
  week_start_day,
  weekly_meeting_target,
  friday_session_default_time
)
values (
  '00000000-0000-0000-0000-000000000001',
  'GenZ Technology',
  'genz',
  'Work. Document. Learn. Grow.',
  'Africa/Addis_Ababa',
  1,
  3,
  '15:00'
)
on conflict (slug) do nothing;

-- 2. Eight transparent, evidence-based performance dimensions (used in Phase 5)
insert into public.performance_dimensions (key, label, description, evidence_guidance, sort_order)
values
  (
    'delivery_consistency',
    'Delivery Consistency',
    'Reliably progresses commitments and meets agreed expectations across tasks and milestones.',
    'Reference completed tasks, milestone timeliness, and journal continuity — never raw task counts alone.',
    1
  ),
  (
    'quality_of_work',
    'Quality of Work',
    'Produces maintainable, well-tested, accurate, and thoughtfully crafted outcomes.',
    'Link PRs, Figma files, task completion evidence, review feedback, and defect follow-through.',
    2
  ),
  (
    'ownership',
    'Ownership',
    'Takes end-to-end responsibility for assigned work, risks, blockers, and follow-through.',
    'Cite instances of proactive blocker escalation, clear completion notes, and seeing tasks past release.',
    3
  ),
  (
    'communication',
    'Communication',
    'Shares clear, timely context in work journals, task updates, meetings, and documentation.',
    'Reference concise journal entries, written PR/task context, and clear updates when plans change.',
    4
  ),
  (
    'collaboration',
    'Collaboration',
    'Helps teammates succeed through constructive reviews, pairing, handoffs, and mutual respect.',
    'Cite code/design reviews, recognitions, cross-discipline pairing, and unblock contributions.',
    5
  ),
  (
    'problem_solving',
    'Problem-Solving',
    'Breaks down ambiguous issues, investigates root causes, and evaluates pragmatic tradeoffs.',
    'Link troubleshooting logs, ADRs, debugging journals, and architectural discussions.',
    6
  ),
  (
    'learning_improvement',
    'Learning & Improvement',
    'Actively deepens technical or craft skill, applies feedback, and shares learnings with the team.',
    'Reference learning records, goal progress, Friday peer-to-peer sessions, and Knowledge Hub articles.',
    7
  ),
  (
    'initiative',
    'Initiative',
    'Identifies meaningful improvements, proposes solutions, and helps elevate team workflows.',
    'Cite process improvements, topic suggestions, reusable docs, or thoughtful product proposals.',
    8
  )
on conflict (key) do nothing;

-- 3. Starter technical & product skills catalog
insert into public.skills (org_id, name, category)
select org.id, s.name, s.category
from public.organizations org
cross join (
  values
    ('TypeScript', 'Frontend'),
    ('Next.js', 'Frontend'),
    ('React', 'Frontend'),
    ('Tailwind CSS', 'Frontend'),
    ('Node.js', 'Backend'),
    ('PostgreSQL', 'Backend'),
    ('Supabase', 'Backend'),
    ('REST APIs', 'Backend'),
    ('Flutter', 'Mobile'),
    ('Dart', 'Mobile'),
    ('React Native', 'Mobile'),
    ('Android', 'Mobile'),
    ('iOS', 'Mobile'),
    ('Full-Stack Development', 'Full-Stack'),
    ('IVR Systems', 'Voice & IVR'),
    ('SIP / Asterisk', 'Voice & IVR'),
    ('Voice UX', 'Voice & IVR'),
    ('Africa''s Talking', 'Voice & IVR'),
    ('Twilio', 'Voice & IVR'),
    ('Multilingual Audio', 'Voice & IVR'),
    ('Agronomy', 'Agronomy'),
    ('Crop Advisory', 'Agronomy'),
    ('Soil & Pest Science', 'Agronomy'),
    ('Field Research', 'Agronomy'),
    ('Farmer Training', 'Agronomy'),
    ('System Design', 'Engineering'),
    ('Testing & QA', 'Engineering'),
    ('Security', 'Engineering'),
    ('Git & CI/CD', 'DevOps'),
    ('Figma', 'Design'),
    ('UI/UX Research', 'Design'),
    ('Design Systems', 'Design'),
    ('Product Management', 'Product')
) as s(name, category)
where org.slug = 'genz'
on conflict (org_id, lower(name)) do nothing;
