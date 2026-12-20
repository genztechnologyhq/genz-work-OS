'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Info } from 'lucide-react';

import { RoleBadge } from '@/components/shared/role-badge';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Button } from '@/components/ui/button';
import type {
  PulseMemberRow,
  PulseTimeframe,
  TeamPerformancePulse,
} from '@/features/performance/queries';
import { formatDateOnly } from '@/lib/dates';
import { cn } from '@/lib/utils';

interface TeamPulsePanelProps {
  pulse: TeamPerformancePulse;
  onStartReview: (member: PulseMemberRow, timeframe: PulseTimeframe) => void;
}

const TIMEFRAME_OPTIONS: Array<{ key: PulseTimeframe; label: string; hint: string }> = [
  { key: 'today', label: 'Today', hint: 'Today vs. yesterday & 7-day average' },
  { key: 'week', label: 'This Week', hint: 'Daily output over the last 7 days' },
  { key: 'month', label: 'This Month', hint: '3-day trend buckets over the last 30 days' },
  { key: 'overall', label: 'Overall', hint: 'Weekly delivery & updates over 12 weeks' },
];

const STATUS_COLORS: Record<string, string> = {
  completed: 'bg-emerald-500',
  in_review: 'bg-amber-400',
  in_progress: 'bg-genz-accent',
  todo: 'bg-genz-border-lavender',
  blocked: 'bg-red-500',
  backlog: 'bg-genz-muted/40',
};

export function TeamPulsePanel({ pulse, onStartReview }: TeamPulsePanelProps) {
  const [timeframe, setTimeframe] = useState<PulseTimeframe>('week');
  const [showGuide, setShowGuide] = useState(false);

  const stats = pulse.statsByPeriod[timeframe];
  const series = pulse.seriesByPeriod[timeframe];
  const members = pulse.membersByPeriod[timeframe];
  const activeOption = TIMEFRAME_OPTIONS.find((o) => o.key === timeframe) ?? TIMEFRAME_OPTIONS[1]!;

  const maxBar = Math.max(
    1,
    ...series.flatMap((point) => [point.tasksCompleted, point.journalsSubmitted]),
  );

  const totalTasksInPipeline = pulse.statusBreakdown.reduce((sum, seg) => sum + seg.count, 0);

  return (
    <div className="space-y-5">
      {/* Top Bar: Timeframe Switcher + Collapsible Guide */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Performance timeframe"
          className="bg-genz-stone border-genz-border-subtle inline-flex items-center rounded-xl border p-1"
        >
          {TIMEFRAME_OPTIONS.map((opt) => {
            const active = timeframe === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTimeframe(opt.key)}
                className={cn(
                  'cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-[background-color,color] duration-150',
                  active
                    ? 'bg-genz-surface text-genz-dark-text shadow-xs'
                    : 'text-genz-muted hover:text-genz-dark-text',
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowGuide((prev) => !prev)}
          className="text-genz-muted hover:text-genz-accent inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium transition-[color]"
        >
          <Info className="size-3.5" />
          <span>How tracking works</span>
          <ChevronDown
            className={cn('size-3.5 transition-transform duration-150', showGuide && 'rotate-180')}
          />
        </button>
      </div>

      {/* Collapsible Plain-English Guide */}
      {showGuide ? (
        <div className="bg-genz-surface border-genz-border-lavender/70 grid gap-4 rounded-2xl border p-5 text-xs sm:grid-cols-3">
          <div className="space-y-1">
            <div className="text-genz-accent font-mono text-[10px] font-semibold tracking-[0.12em] uppercase">
              01 · Real Output Only
            </div>
            <p className="text-genz-body-secondary leading-relaxed">
              Numbers update automatically as the team completes tasks, logs daily work updates, and
              shares docs or learnings. No keystroke tracking or spying.
            </p>
          </div>
          <div className="space-y-1">
            <div className="text-genz-accent font-mono text-[10px] font-semibold tracking-[0.12em] uppercase">
              02 · Spot Blockers Early
            </div>
            <p className="text-genz-body-secondary leading-relaxed">
              Switch between <strong>Today</strong>, <strong>Week</strong>, <strong>Month</strong>,
              and <strong>Overall</strong> to check momentum and spot blocked or overdue work before
              deadlines slip.
            </p>
          </div>
          <div className="space-y-1">
            <div className="text-genz-accent font-mono text-[10px] font-semibold tracking-[0.12em] uppercase">
              03 · Coach With Evidence
            </div>
            <p className="text-genz-body-secondary leading-relaxed">
              People are never auto-ranked. Click <strong>Review</strong> on any teammate to write a
              private weekly or monthly check-in backed by real links and feedback.
            </p>
          </div>
        </div>
      ) : null}

      {/* Minimal 4-Stat Strip */}
      <div className="bg-genz-surface border-genz-border-subtle grid grid-cols-2 divide-y rounded-2xl border sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4 sm:p-5">
          <div className="text-genz-muted text-xs">Tasks completed</div>
          <div className="font-display text-genz-dark-text mt-1 text-2xl font-bold tracking-[-0.03em] tabular-nums">
            {stats.tasksCompleted}
          </div>
          <div className="text-genz-muted mt-0.5 text-[11px]">{activeOption.label}</div>
        </div>

        <div className="border-genz-border-subtle border-l p-4 sm:border-l-0 sm:p-5">
          <div className="text-genz-muted text-xs">Work updates logged</div>
          <div className="font-display text-genz-dark-text mt-1 text-2xl font-bold tracking-[-0.03em] tabular-nums">
            {stats.journalsSubmitted}
          </div>
          <div className="text-genz-muted mt-0.5 text-[11px]">Submitted journals</div>
        </div>

        <div className="border-genz-border-subtle p-4 sm:p-5">
          <div className="text-genz-muted text-xs">Docs &amp; learnings</div>
          <div className="font-display text-genz-dark-text mt-1 text-2xl font-bold tracking-[-0.03em] tabular-nums">
            {stats.knowledgeShared + stats.learningShared}
          </div>
          <div className="text-genz-muted mt-0.5 text-[11px] tabular-nums">
            {stats.knowledgeShared} docs · {stats.learningShared} learnings
          </div>
        </div>

        <div className="border-genz-border-subtle border-l p-4 sm:border-l-0 sm:p-5">
          <div className="text-genz-muted text-xs">Active / attention</div>
          <div className="font-display text-genz-dark-text mt-1 flex items-baseline gap-2 text-2xl font-bold tracking-[-0.03em] tabular-nums">
            <span>{stats.activeTasks}</span>
            {stats.blockedTasks > 0 || stats.overdueTasks > 0 ? (
              <span className="text-genz-error text-xs font-semibold">
                {stats.blockedTasks} blocked · {stats.overdueTasks} overdue
              </span>
            ) : null}
          </div>
          <div className="text-genz-muted mt-0.5 text-[11px]">
            {stats.blockedTasks === 0 && stats.overdueTasks === 0
              ? 'All clear right now'
              : 'Current open workload'}
          </div>
        </div>
      </div>

      {/* Graphs Grid: Dual-Bar Trend + Task Flow Breakdown */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Main Trend Bar Chart */}
        <section className="bg-genz-surface border-genz-border-subtle rounded-2xl border p-5 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-genz-dark-text text-sm font-bold tracking-[-0.02em]">
                Output trend
              </h2>
              <p className="text-genz-muted mt-0.5 text-xs">{activeOption.hint}</p>
            </div>
            <div className="flex items-center gap-4 text-[11px]">
              <span className="text-genz-body-secondary inline-flex items-center gap-1.5">
                <span className="bg-emerald-500 size-2 rounded-sm" aria-hidden="true" />
                Tasks done
              </span>
              <span className="text-genz-body-secondary inline-flex items-center gap-1.5">
                <span className="bg-genz-accent size-2 rounded-sm" aria-hidden="true" />
                Updates logged
              </span>
            </div>
          </div>

          <div className="mt-6">
            <div className="border-genz-border-subtle flex h-44 items-end gap-2 border-b pb-2 sm:gap-3">
              {series.map((point) => {
                const taskHeight =
                  point.tasksCompleted > 0
                    ? Math.max(8, Math.round((point.tasksCompleted / maxBar) * 100))
                    : 0;
                const journalHeight =
                  point.journalsSubmitted > 0
                    ? Math.max(8, Math.round((point.journalsSubmitted / maxBar) * 100))
                    : 0;

                return (
                  <div
                    key={`${timeframe}-${point.label}`}
                    className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                  >
                    {/* Hover tooltip */}
                    <div className="bg-popover border-genz-border-lavender text-popover-foreground pointer-events-none absolute -top-2 left-1/2 z-10 hidden -translate-x-1/2 -translate-y-full rounded-lg border px-2.5 py-1.5 text-[11px] whitespace-nowrap shadow-lg group-hover:block">
                      <div className="font-semibold">{point.sublabel ?? point.label}</div>
                      <div className="text-genz-body-secondary mt-0.5 tabular-nums">
                        {point.tasksCompleted} tasks · {point.journalsSubmitted} updates
                      </div>
                    </div>

                    <div className="flex h-full w-full max-w-10 items-end justify-center gap-1">
                      <div
                        className="w-full rounded-t bg-emerald-500/90 transition-[height,opacity] duration-300 ease-out group-hover:opacity-100"
                        style={{
                          height: `${taskHeight}%`,
                          minHeight: point.tasksCompleted === 0 ? '2px' : undefined,
                          opacity: point.tasksCompleted === 0 ? 0.16 : 0.9,
                        }}
                      />
                      <div
                        className="bg-genz-accent/90 w-full rounded-t transition-[height,opacity] duration-300 ease-out group-hover:opacity-100"
                        style={{
                          height: `${journalHeight}%`,
                          minHeight: point.journalsSubmitted === 0 ? '2px' : undefined,
                          opacity: point.journalsSubmitted === 0 ? 0.16 : 0.9,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-2 flex gap-2 sm:gap-3">
              {series.map((point) => (
                <div
                  key={`${timeframe}-lbl-${point.label}`}
                  className="text-genz-muted min-w-0 flex-1 truncate text-center text-[10px] tabular-nums"
                >
                  {point.label}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Task Flow Breakdown */}
        <section className="bg-genz-surface border-genz-border-subtle flex flex-col justify-between gap-4 rounded-2xl border p-5 lg:col-span-4">
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-genz-dark-text text-sm font-bold tracking-[-0.02em]">
                Task pipeline
              </h2>
              <p className="text-genz-muted mt-0.5 text-xs tabular-nums">
                {totalTasksInPipeline} total tasks across GenZ
              </p>
            </div>

            {totalTasksInPipeline > 0 ? (
              <div className="bg-genz-stone flex h-2.5 w-full overflow-hidden rounded-full">
                {pulse.statusBreakdown.map((seg) => {
                  if (seg.count === 0) return null;
                  const pct = (seg.count / totalTasksInPipeline) * 100;
                  return (
                    <div
                      key={seg.key}
                      title={`${seg.label}: ${seg.count}`}
                      className={cn(
                        'h-full transition-[width] duration-300 ease-out',
                        STATUS_COLORS[seg.key],
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="bg-genz-stone h-2.5 w-full rounded-full" />
            )}

            <ul className="space-y-2 text-xs">
              {pulse.statusBreakdown.map((seg) => {
                const pct =
                  totalTasksInPipeline > 0
                    ? Math.round((seg.count / totalTasksInPipeline) * 100)
                    : 0;
                return (
                  <li key={seg.key} className="flex items-center justify-between gap-2">
                    <span className="text-genz-body-secondary inline-flex items-center gap-2">
                      <span
                        className={cn('size-2 rounded-full', STATUS_COLORS[seg.key])}
                        aria-hidden="true"
                      />
                      {seg.label}
                    </span>
                    <span className="text-genz-dark-text font-medium tabular-nums">
                      {seg.count} <span className="text-genz-muted font-normal">({pct}%)</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="border-genz-border-subtle text-genz-muted border-t pt-3 text-[11px] tabular-nums">
            {pulse.coveredMembers30d} / {members.length} team members reviewed in the last 30 days
          </div>
        </section>
      </div>

      {/* Per-Member Contributions Table (Strictly Alphabetical — Never Ranked) */}
      <section className="bg-genz-surface border-genz-border-subtle overflow-hidden rounded-2xl border">
        <div className="border-genz-border-subtle flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
          <div>
            <h2 className="font-display text-genz-dark-text text-sm font-bold tracking-[-0.02em]">
              Team contributions · {activeOption.label}
            </h2>
            <p className="text-genz-muted mt-0.5 text-xs">
              Listed alphabetically by name — factual outcomes only, no rankings or scores.
            </p>
          </div>
          <span className="text-genz-muted text-[11px] tabular-nums">
            {members.length} active member{members.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-genz-stone/50 text-genz-muted border-genz-border-subtle border-b">
              <tr>
                <th className="px-5 py-2.5 font-medium">Member</th>
                <th className="px-3 py-2.5 text-right font-medium">Tasks done</th>
                <th className="px-3 py-2.5 text-right font-medium">Updates</th>
                <th className="px-3 py-2.5 text-right font-medium">Docs / Learning</th>
                <th className="px-3 py-2.5 text-right font-medium">Open / Blocked</th>
                <th className="px-3 py-2.5 text-right font-medium">Last review</th>
                <th className="px-5 py-2.5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-genz-border-subtle divide-y">
              {members.map((m) => (
                <tr key={m.userId} className="hover:bg-genz-stone/35 transition-[background-color]">
                  <td className="px-5 py-3">
                    <Link href={`/team/${m.userId}`} className="group flex items-center gap-2.5">
                      <UserAvatar name={m.fullName} src={m.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-genz-dark-text group-hover:text-genz-accent truncate font-medium">
                            {m.fullName}
                          </span>
                          <RoleBadge role={m.role} />
                        </div>
                        <div className="text-genz-muted truncate text-[11px]">
                          {m.jobTitle || m.department || 'Team Member'}
                        </div>
                      </div>
                    </Link>
                  </td>
                  <td className="text-genz-dark-text px-3 py-3 text-right font-semibold tabular-nums">
                    {m.tasksCompleted}
                  </td>
                  <td className="text-genz-dark-text px-3 py-3 text-right tabular-nums">
                    {m.journalsSubmitted}
                  </td>
                  <td className="text-genz-dark-text px-3 py-3 text-right tabular-nums">
                    {m.sharedDocsAndLearning}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    <span className="text-genz-body-secondary">{m.activeTasks}</span>
                    {m.blockedTasks > 0 ? (
                      <span className="text-genz-error ml-1 font-semibold">
                        ({m.blockedTasks} blk)
                      </span>
                    ) : null}
                  </td>
                  <td className="text-genz-muted px-3 py-3 text-right tabular-nums">
                    {m.latestReviewDate ? formatDateOnly(m.latestReviewDate, 'MMM d') : '—'}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {m.canStartReview ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2.5 text-[11px]"
                        onClick={() => onStartReview(m, timeframe)}
                      >
                        Review
                      </Button>
                    ) : (
                      <span className="text-genz-muted text-[11px]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
