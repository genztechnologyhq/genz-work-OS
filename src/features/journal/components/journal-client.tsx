'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Copy,
  Lock,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';

import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { deleteJournalEntryAction } from '@/features/journal/actions';
import { JournalEntryDialog } from '@/features/journal/components/journal-entry-dialog';
import type { JournalEntryItem, JournalTaskOption } from '@/features/journal/queries';
import type { PersonSummary } from '@/features/projects/queries';
import { JOURNAL_ENTRY_TYPE_LABELS, JOURNAL_ENTRY_TYPES } from '@/lib/auth/permissions';
import { formatDateOnly, formatRelativeTime } from '@/lib/dates';

interface JournalClientProps {
  myEntries: JournalEntryItem[];
  teamEntries: JournalEntryItem[];
  projects: Array<{ id: string; name: string; code: string }>;
  tasks: JournalTaskOption[];
  teamMembers: PersonSummary[];
  currentUserId: string;
  todayIso: string;
  initialScope?: 'mine' | 'team';
  initialEditId?: string;
}

export function JournalClient({
  myEntries,
  teamEntries,
  projects,
  tasks,
  teamMembers,
  currentUserId,
  todayIso,
  initialScope = 'mine',
  initialEditId,
}: JournalClientProps) {
  const router = useRouter();
  const initialEditEntry = initialEditId
    ? (myEntries.find((e) => e.id === initialEditId && e.userId === currentUserId) ?? null)
    : null;
  const [scope, setScope] = useState<'mine' | 'team'>(initialScope);
  const [query, setQuery] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [memberFilter, setMemberFilter] = useState('all');
  const [blockersOnly, setBlockersOnly] = useState(false);
  const [editorOpen, setEditorOpen] = useState(Boolean(initialEditEntry));
  const [editingEntry, setEditingEntry] = useState<JournalEntryItem | null>(initialEditEntry);
  const [deleteTarget, setDeleteTarget] = useState<JournalEntryItem | null>(null);
  const [isPending, startTransition] = useTransition();

  const sourceList = scope === 'mine' ? myEntries : teamEntries;

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return sourceList.filter((e) => {
      if (projectFilter !== 'all' && e.projectId !== projectFilter) return false;
      if (typeFilter !== 'all' && e.entryType !== typeFilter) return false;
      if (scope === 'team' && memberFilter !== 'all' && e.userId !== memberFilter) return false;
      if (blockersOnly && !e.hasBlockers) return false;
      if (!needle) return true;
      const hay = [
        e.workedOn,
        e.accomplished ?? '',
        e.remaining ?? '',
        e.blockers ?? '',
        e.learned ?? '',
        e.nextSteps ?? '',
        e.projectName ?? '',
        e.taskKey ?? '',
        e.authorName,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [sourceList, scope, query, projectFilter, typeFilter, memberFilter, blockersOnly]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, JournalEntryItem[]>();
    for (const entry of filtered) {
      const list = map.get(entry.entryDate) ?? [];
      list.push(entry);
      map.set(entry.entryDate, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const copyDailyRecap = async (date: string, entries: JournalEntryItem[]) => {
    const lines: string[] = [`Work Recap — ${formatDateOnly(date, 'EEEE, MMM d, yyyy')}`, ''];
    for (const e of entries) {
      const prefix = e.projectCode ? `[${e.projectCode}] ` : '';
      const taskPart = e.taskKey ? ` (${e.taskKey})` : '';
      lines.push(`• ${prefix}${e.workedOn}${taskPart}`);
      if (e.accomplished) lines.push(`  Accomplished: ${e.accomplished}`);
      if (e.blockers) lines.push(`  Blockers: ${e.blockers}`);
      if (e.nextSteps) lines.push(`  Next: ${e.nextSteps}`);
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      toast.success('Daily recap copied to clipboard.');
    } catch {
      toast.error('Clipboard copy unavailable.');
    }
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const result = await deleteJournalEntryAction(deleteTarget.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setDeleteTarget(null);
      toast.success('Journal entry deleted.');
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={scope} onValueChange={(v) => setScope(v as 'mine' | 'team')}>
          <TabsList>
            <TabsTrigger value="mine">My Journal ({myEntries.length})</TabsTrigger>
            <TabsTrigger value="team">Team &amp; Shared ({teamEntries.length})</TabsTrigger>
          </TabsList>
        </Tabs>

        <Button
          size="sm"
          onClick={() => {
            setEditingEntry(null);
            setEditorOpen(true);
          }}
        >
          <Plus className="size-4" />
          New entry
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1 max-w-xs">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search entries, blockers, learnings..."
            className="h-9 pl-9"
          />
        </div>

        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger className="h-9 w-40 text-xs">
            <SelectValue placeholder="Project" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All projects</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="h-9 w-36 text-xs">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {JOURNAL_ENTRY_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {JOURNAL_ENTRY_TYPE_LABELS[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {scope === 'team' ? (
          <Select value={memberFilter} onValueChange={setMemberFilter}>
            <SelectTrigger className="h-9 w-40 text-xs">
              <SelectValue placeholder="Member" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All members</SelectItem>
              {teamMembers.map((m) => (
                <SelectItem key={m.userId} value={m.userId}>
                  {m.fullName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}

        <button
          type="button"
          onClick={() => setBlockersOnly((prev) => !prev)}
          className={
            blockersOnly
              ? 'border-destructive/40 bg-destructive/10 text-destructive h-9 cursor-pointer rounded-md border px-3 text-xs font-medium'
              : 'border-input bg-background hover:bg-accent h-9 cursor-pointer rounded-md border px-3 text-xs font-medium'
          }
        >
          Blockers only
        </button>
      </div>

      {groupedByDate.length === 0 ? (
        <EmptyState
          icon={NotebookPen}
          title={scope === 'mine' ? 'No journal entries yet' : 'No shared journal entries yet'}
          description={
            scope === 'mine'
              ? 'Take 3–5 minutes to capture what you worked on, accomplished, learned, or hit as a blocker today.'
              : 'Team-shared entries (and managers-only entries for authorized leads) will appear here.'
          }
          action={
            scope === 'mine' ? (
              <Button
                size="sm"
                onClick={() => {
                  setEditingEntry(null);
                  setEditorOpen(true);
                }}
              >
                <Plus className="size-4" />
                Log today&apos;s work
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-6">
          {groupedByDate.map(([date, entries]) => {
            const projectsTouched = new Set(entries.map((e) => e.projectCode).filter(Boolean)).size;
            const blockersCount = entries.filter((e) => e.hasBlockers).length;

            return (
              <section key={date} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold tracking-tight">
                      {date === todayIso
                        ? `Today · ${formatDateOnly(date, 'EEEE, MMM d')}`
                        : formatDateOnly(date, 'EEEE, MMM d, yyyy')}
                    </h2>
                    <Badge variant="muted">
                      {entries.length} entr{entries.length === 1 ? 'y' : 'ies'}
                    </Badge>
                    {projectsTouched > 0 ? (
                      <Badge variant="outline">
                        {projectsTouched} project{projectsTouched === 1 ? '' : 's'}
                      </Badge>
                    ) : null}
                    {blockersCount > 0 ? (
                      <Badge variant="destructive">
                        {blockersCount} blocker{blockersCount === 1 ? '' : 's'}
                      </Badge>
                    ) : null}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void copyDailyRecap(date, entries)}
                  >
                    <Copy className="size-3.5" />
                    Copy recap
                  </Button>
                </div>

                <div className="space-y-3">
                  {entries.map((entry) => {
                    const isMine = entry.userId === currentUserId;
                    return (
                      <article key={entry.id} className="bg-card space-y-3 rounded-xl border p-5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar
                              name={entry.authorName}
                              src={entry.authorAvatarUrl}
                              size="sm"
                            />
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2 text-sm">
                                <span className="font-semibold">{entry.authorName}</span>
                                <Badge variant="muted" className="text-[10px]">
                                  {JOURNAL_ENTRY_TYPE_LABELS[entry.entryType]}
                                </Badge>
                                {entry.status === 'draft' ? (
                                  <Badge variant="warning" className="text-[10px]">
                                    Draft (Private)
                                  </Badge>
                                ) : entry.visibility === 'team' ? (
                                  <Badge variant="brand" className="gap-1 text-[10px]">
                                    <Users className="size-2.5" />
                                    Team
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="gap-1 text-[10px]">
                                    <Lock className="size-2.5" />
                                    Managers
                                  </Badge>
                                )}
                              </div>
                              <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-[11px]">
                                {entry.projectName ? (
                                  <span>
                                    <span className="font-mono">{entry.projectCode}</span>{' '}
                                    {entry.projectName}
                                  </span>
                                ) : (
                                  <span>General work</span>
                                )}
                                {entry.taskKey ? (
                                  <span className="font-mono">· {entry.taskKey}</span>
                                ) : null}
                                <span>· Updated {formatRelativeTime(entry.updatedAt)}</span>
                              </div>
                            </div>
                          </div>

                          {isMine ? (
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => {
                                  setEditingEntry(entry);
                                  setEditorOpen(true);
                                }}
                                aria-label="Edit journal entry"
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => setDeleteTarget(entry)}
                                aria-label="Delete journal entry"
                                className="text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          ) : null}
                        </div>

                        <div className="space-y-2.5 text-sm">
                          <div>
                            <div className="text-muted-foreground text-[11px] font-medium uppercase">
                              Worked on
                            </div>
                            <p className="mt-0.5 leading-relaxed whitespace-pre-wrap">
                              {entry.workedOn || (
                                <span className="italic text-muted-foreground">Empty draft</span>
                              )}
                            </p>
                          </div>

                          {entry.accomplished ? (
                            <div>
                              <div className="text-muted-foreground text-[11px] font-medium uppercase">
                                Accomplished
                              </div>
                              <p className="mt-0.5 leading-relaxed whitespace-pre-wrap">
                                {entry.accomplished}
                              </p>
                            </div>
                          ) : null}

                          {entry.blockers ? (
                            <div className="border-destructive/30 bg-destructive/5 rounded-lg border px-3 py-2 text-xs">
                              <div className="text-destructive flex items-center gap-1.5 font-semibold">
                                <AlertTriangle className="size-3.5" />
                                Blockers / challenges
                              </div>
                              <p className="mt-1 whitespace-pre-wrap text-foreground/90">
                                {entry.blockers}
                              </p>
                            </div>
                          ) : null}

                          {entry.remaining || entry.learned || entry.nextSteps ? (
                            <div className="grid gap-3 border-t pt-2.5 text-xs sm:grid-cols-3">
                              {entry.remaining ? (
                                <div>
                                  <div className="text-muted-foreground font-medium">Remains</div>
                                  <p className="mt-0.5 whitespace-pre-wrap">{entry.remaining}</p>
                                </div>
                              ) : null}
                              {entry.learned ? (
                                <div>
                                  <div className="text-muted-foreground font-medium">Learned</div>
                                  <p className="mt-0.5 whitespace-pre-wrap">{entry.learned}</p>
                                </div>
                              ) : null}
                              {entry.nextSteps ? (
                                <div>
                                  <div className="text-muted-foreground font-medium">
                                    Next steps
                                  </div>
                                  <p className="mt-0.5 whitespace-pre-wrap">{entry.nextSteps}</p>
                                </div>
                              ) : null}
                            </div>
                          ) : null}

                          {entry.attachments.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5 border-t pt-2.5">
                              {entry.attachments.map((att) => (
                                <a
                                  key={att.id}
                                  href={
                                    att.kind === 'link' && att.externalUrl
                                      ? att.externalUrl
                                      : `/api/files/${att.id}`
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="bg-muted hover:bg-accent rounded-md border px-2 py-1 text-[11px] font-medium"
                                >
                                  {att.title}
                                </a>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {editorOpen ? (
        <JournalEntryDialog
          open={editorOpen}
          onOpenChange={setEditorOpen}
          projects={projects}
          tasks={tasks}
          todayIso={todayIso}
          initialEntry={editingEntry}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete journal entry?"
        description="This entry will be permanently deleted."
        confirmLabel="Delete"
        destructive
        pending={isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
