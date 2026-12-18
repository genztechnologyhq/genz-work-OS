'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  ExternalLink,
  GraduationCap,
  Handshake,
  Loader2,
  Lock,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';

import { EmptyState } from '@/components/shared/empty-state';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  createMentorshipRecordAction,
  deleteLearningRecordAction,
  saveLearningRecordAction,
  saveWeeklyReflectionAction,
} from '@/features/learning/actions';
import type {
  LearningRecordItem,
  MemberGoalItem,
  MentorshipRecordItem,
  WeeklyReflectionItem,
} from '@/features/learning/queries';
import { createSkillAction } from '@/features/organization/actions';
import type { SkillRow } from '@/features/organization/queries';
import type { PersonSummary } from '@/features/projects/queries';
import {
  LEARNING_RECORD_TYPE_LABELS,
  LEARNING_RECORD_TYPES,
  type LearningRecordType,
  type ReflectionVisibility,
} from '@/lib/auth/permissions';
import { formatDateOnly } from '@/lib/dates';

interface LearningClientProps {
  records: LearningRecordItem[];
  reflections: WeeklyReflectionItem[];
  mentorships: MentorshipRecordItem[];
  myGoals: MemberGoalItem[];
  projects: Array<{ id: string; name: string; code: string }>;
  teamMembers: PersonSummary[];
  skillsCatalog: SkillRow[];
  canManageSkills: boolean;
  currentUserId: string;
  todayIso: string;
  currentWeekStartIso: string;
}

export function LearningClient({
  records,
  reflections,
  mentorships,
  myGoals,
  projects,
  teamMembers,
  skillsCatalog,
  canManageSkills,
  currentUserId,
  todayIso,
  currentWeekStartIso,
}: LearningClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Learning Record modal
  const [recordOpen, setRecordOpen] = useState(false);
  const [recTitle, setRecTitle] = useState('');
  const [recType, setRecType] = useState<LearningRecordType>('article');
  const [recSummary, setRecSummary] = useState('');
  const [recTakeaways, setRecTakeaways] = useState('');
  const [recUrl, setRecUrl] = useState('');
  const [recProjectId, setRecProjectId] = useState('none');
  const [recGoalId, setRecGoalId] = useState('none');
  const [recTagsRaw, setRecTagsRaw] = useState('');
  const [recShared, setRecShared] = useState(true);
  const [recDate, setRecDate] = useState(todayIso);

  // Weekly reflection form
  const [weekStart, setWeekStart] = useState(currentWeekStartIso);
  const [wins, setWins] = useState('');
  const [challenges, setChallenges] = useState('');
  const [keyLearnings, setKeyLearnings] = useState('');
  const [nextWeekFocus, setNextWeekFocus] = useState('');
  const [refVis, setRefVis] = useState<ReflectionVisibility>('managers');

  // Mentorship form
  const [mentorOpen, setMentorOpen] = useState(false);
  const [menteeId, setMenteeId] = useState(
    teamMembers.find((m) => m.userId !== currentUserId)?.userId ?? '',
  );
  const [mDate, setMDate] = useState(todayIso);
  const [mTopics, setMTopics] = useState('');
  const [mFeedback, setMFeedback] = useState('');
  const [mActions, setMActions] = useState('');
  const [mNext, setMNext] = useState('');

  // Skills catalog quick-add (mgmt only)
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCat, setNewSkillCat] = useState('Engineering');

  const handleSaveRecord = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await saveLearningRecordAction({
        title: recTitle,
        recordType: recType,
        summary: recSummary,
        keyTakeaways: recTakeaways,
        resourceUrl: recUrl,
        projectId: recProjectId === 'none' ? null : recProjectId,
        goalId: recGoalId === 'none' ? null : recGoalId,
        skillTags: recTagsRaw
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        isShared: recShared,
        learnedOn: recDate,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setRecordOpen(false);
      setRecTitle('');
      setRecSummary('');
      setRecTakeaways('');
      setRecUrl('');
      setRecTagsRaw('');
      toast.success(
        recShared ? 'Learning record shared with the team!' : 'Private learning record saved.',
      );
      router.refresh();
    });
  };

  const handleSaveReflection = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await saveWeeklyReflectionAction({
        weekStartDate: weekStart,
        wins,
        challenges,
        keyLearnings,
        nextWeekFocus,
        visibility: refVis,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Weekly reflection saved.');
      router.refresh();
    });
  };

  const handleCreateMentorship = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await createMentorshipRecordAction({
        menteeId,
        sessionDate: mDate,
        topics: mTopics,
        feedbackSummary: mFeedback,
        actionItems: mActions,
        nextCheckIn: mNext || null,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setMentorOpen(false);
      setMTopics('');
      setMFeedback('');
      setMActions('');
      setMNext('');
      toast.success('Mentorship note logged (private to participants & Founder).');
      router.refresh();
    });
  };

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await createSkillAction({ name: newSkillName, category: newSkillCat });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setNewSkillName('');
      toast.success('Skill added to organization catalog.');
      router.refresh();
    });
  };

  return (
    <Tabs defaultValue="records" className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="records">Learning Records ({records.length})</TabsTrigger>
          <TabsTrigger value="reflections">Weekly Reflections ({reflections.length})</TabsTrigger>
          <TabsTrigger value="mentorship">Mentorship ({mentorships.length})</TabsTrigger>
          {canManageSkills ? (
            <TabsTrigger value="skills">Skills Catalog ({skillsCatalog.length})</TabsTrigger>
          ) : null}
        </TabsList>

        <Button size="sm" onClick={() => setRecordOpen(true)}>
          <Plus className="size-4" />
          Log learning
        </Button>
      </div>

      {/* Tab 1: Learning Records */}
      <TabsContent value="records" className="space-y-4">
        {records.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="No learning records yet"
            description="Capture articles, courses, technical experiments, project lessons, and workshops. Share insights to inspire the team."
            action={
              <Button size="sm" onClick={() => setRecordOpen(true)}>
                <Plus className="size-4" />
                Log first learning
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {records.map((r) => (
              <article key={r.id} className="bg-card space-y-3 rounded-xl border p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="brand" className="text-[10px]">
                      {LEARNING_RECORD_TYPE_LABELS[r.recordType]}
                    </Badge>
                    {r.isShared ? (
                      <Badge variant="success" className="gap-1 text-[10px]">
                        <Users className="size-2.5" />
                        Shared
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="gap-1 text-[10px]">
                        <Lock className="size-2.5" />
                        Private
                      </Badge>
                    )}
                    {r.projectCode ? (
                      <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 font-mono text-[10px]">
                        {r.projectCode}
                      </span>
                    ) : null}
                  </div>
                  {r.userId === currentUserId ? (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-muted-foreground hover:text-destructive size-7"
                      onClick={() => {
                        startTransition(async () => {
                          await deleteLearningRecordAction(r.id);
                          toast.success('Deleted learning record.');
                          router.refresh();
                        });
                      }}
                      aria-label="Delete learning record"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  ) : null}
                </div>

                <div>
                  <h2 className="text-base font-semibold tracking-tight">{r.title}</h2>
                  <p className="text-muted-foreground mt-1 text-sm leading-relaxed">{r.summary}</p>
                </div>

                {r.keyTakeaways ? (
                  <div className="bg-muted/40 rounded-lg border px-3 py-2 text-xs">
                    <span className="font-semibold">Key takeaway:</span> {r.keyTakeaways}
                  </div>
                ) : null}

                {r.resourceUrl ? (
                  <a
                    href={r.resourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand inline-flex items-center gap-1 text-xs hover:underline"
                  >
                    Open resource
                    <ExternalLink className="size-3" />
                  </a>
                ) : null}

                <div className="flex items-center justify-between border-t pt-3 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <UserAvatar
                      name={r.authorName}
                      src={r.authorAvatarUrl}
                      size="sm"
                      className="size-5 text-[9px]"
                    />
                    {r.authorName}
                  </span>
                  <span>{formatDateOnly(r.learnedOn)}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </TabsContent>

      {/* Tab 2: Weekly Reflections */}
      <TabsContent value="reflections" className="space-y-5">
        <form onSubmit={handleSaveReflection} className="bg-card space-y-4 rounded-xl border p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Write weekly reflection</h2>
              <p className="text-muted-foreground text-xs">
                Step back once a week to capture wins, challenges, and next week&apos;s focus.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={weekStart}
                onChange={(e) => setWeekStart(e.target.value)}
                className="h-8 w-36 text-xs"
              />
              <Select value={refVis} onValueChange={(v) => setRefVis(v as ReflectionVisibility)}>
                <SelectTrigger className="h-8 w-32 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="private">Private</SelectItem>
                  <SelectItem value="managers">Managers</SelectItem>
                  <SelectItem value="team">Team</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">Wins this week</Label>
              <Textarea
                value={wins}
                onChange={(e) => setWins(e.target.value)}
                className="min-h-20"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Challenges</Label>
              <Textarea
                value={challenges}
                onChange={(e) => setChallenges(e.target.value)}
                className="min-h-20"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Key learnings</Label>
              <Textarea
                value={keyLearnings}
                onChange={(e) => setKeyLearnings(e.target.value)}
                className="min-h-20"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Next week focus</Label>
              <Textarea
                value={nextWeekFocus}
                onChange={(e) => setNextWeekFocus(e.target.value)}
                className="min-h-20"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Save reflection
            </Button>
          </div>
        </form>

        <div className="space-y-3">
          {reflections.map((ref) => (
            <article key={ref.id} className="bg-card space-y-3 rounded-xl border p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserAvatar name={ref.authorName} src={ref.authorAvatarUrl} size="sm" />
                  <div>
                    <div className="text-sm font-semibold">{ref.authorName}</div>
                    <div className="text-muted-foreground text-xs">
                      Week of {formatDateOnly(ref.weekStartDate)}
                    </div>
                  </div>
                </div>
                <Badge variant="outline" className="capitalize text-[10px]">
                  {ref.visibility}
                </Badge>
              </div>
              <div className="grid gap-3 text-xs sm:grid-cols-2">
                {ref.wins ? (
                  <div>
                    <div className="text-muted-foreground font-medium">Wins</div>
                    <p className="mt-0.5 whitespace-pre-wrap">{ref.wins}</p>
                  </div>
                ) : null}
                {ref.challenges ? (
                  <div>
                    <div className="text-muted-foreground font-medium">Challenges</div>
                    <p className="mt-0.5 whitespace-pre-wrap">{ref.challenges}</p>
                  </div>
                ) : null}
                {ref.keyLearnings ? (
                  <div>
                    <div className="text-muted-foreground font-medium">Key learnings</div>
                    <p className="mt-0.5 whitespace-pre-wrap">{ref.keyLearnings}</p>
                  </div>
                ) : null}
                {ref.nextWeekFocus ? (
                  <div>
                    <div className="text-muted-foreground font-medium">Next week focus</div>
                    <p className="mt-0.5 whitespace-pre-wrap">{ref.nextWeekFocus}</p>
                  </div>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </TabsContent>

      {/* Tab 3: Mentorship Records */}
      <TabsContent value="mentorship" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-muted-foreground text-xs">
            Strictly private to the mentor, mentee, and Founder / Admin.
          </p>
          <Button size="sm" variant="outline" onClick={() => setMentorOpen(true)}>
            <Plus className="size-3.5" />
            Log mentorship session
          </Button>
        </div>

        {mentorships.length === 0 ? (
          <EmptyState
            icon={Handshake}
            title="No mentorship notes yet"
            description="Record pairing check-ins, technical guidance, feedback, and next steps for teammates or interns."
          />
        ) : (
          <div className="space-y-3">
            {mentorships.map((m) => (
              <article key={m.id} className="bg-card space-y-2.5 rounded-xl border p-5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold">
                    {m.mentorName} → {m.menteeName}
                  </div>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {formatDateOnly(m.sessionDate)}
                  </span>
                </div>
                <p>
                  <span className="text-muted-foreground font-medium">Topics:</span> {m.topics}
                </p>
                {m.feedbackSummary ? (
                  <p className="text-muted-foreground text-xs leading-relaxed">
                    {m.feedbackSummary}
                  </p>
                ) : null}
                {m.actionItems ? (
                  <div className="bg-muted/40 rounded-lg border px-3 py-2 text-xs">
                    <span className="font-semibold">Action items:</span> {m.actionItems}
                  </div>
                ) : null}
                {m.nextCheckIn ? (
                  <div className="text-muted-foreground text-[11px]">
                    Next check-in: {formatDateOnly(m.nextCheckIn)}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </TabsContent>

      {/* Tab 4: Skills Catalog (mgmt only) */}
      {canManageSkills ? (
        <TabsContent value="skills" className="space-y-4">
          <form
            onSubmit={handleAddSkill}
            className="bg-card flex flex-wrap gap-2 rounded-xl border p-4"
          >
            <Input
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              placeholder="New skill (e.g., PostGIS, Riverpod)"
              className="flex-1 min-w-48 h-9"
              required
            />
            <Input
              value={newSkillCat}
              onChange={(e) => setNewSkillCat(e.target.value)}
              placeholder="Category"
              className="w-40 h-9"
              required
            />
            <Button type="submit" size="sm" disabled={isPending || !newSkillName.trim()}>
              Add skill
            </Button>
          </form>
          <div className="bg-card flex flex-wrap gap-2 rounded-xl border p-5">
            {skillsCatalog.map((s) => (
              <Badge key={s.id} variant="secondary">
                {s.name}
                <span className="text-muted-foreground ml-1 font-normal">· {s.category}</span>
              </Badge>
            ))}
          </div>
        </TabsContent>
      ) : null}

      {/* New Learning Record Dialog */}
      <Dialog open={recordOpen} onOpenChange={setRecordOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Log learning record</DialogTitle>
            <DialogDescription>
              Shared learning records inspire the team and appear once in the Activity Feed.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveRecord} className="space-y-3">
            <div className="space-y-1">
              <Label>Title</Label>
              <Input value={recTitle} onChange={(e) => setRecTitle(e.target.value)} required />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Type</Label>
                <Select value={recType} onValueChange={(v) => setRecType(v as LearningRecordType)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LEARNING_RECORD_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {LEARNING_RECORD_TYPE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Date learned</Label>
                <Input type="date" value={recDate} onChange={(e) => setRecDate(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Summary</Label>
              <Textarea
                value={recSummary}
                onChange={(e) => setRecSummary(e.target.value)}
                required
                className="min-h-20"
              />
            </div>
            <div className="space-y-1">
              <Label>Key takeaways (optional)</Label>
              <Textarea
                value={recTakeaways}
                onChange={(e) => setRecTakeaways(e.target.value)}
                className="min-h-16"
              />
            </div>
            <div className="space-y-1">
              <Label>Resource URL (optional)</Label>
              <Input
                type="url"
                value={recUrl}
                onChange={(e) => setRecUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Project (optional)</Label>
                <Select value={recProjectId} onValueChange={setRecProjectId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">General</SelectItem>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.code} · {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Linked goal (optional)</Label>
                <Select value={recGoalId} onValueChange={setRecGoalId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {myGoals.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Skill tags (comma-separated)</Label>
              <Input
                value={recTagsRaw}
                onChange={(e) => setRecTagsRaw(e.target.value)}
                placeholder="postgres, nextjs, flutter"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={recShared}
                onChange={(e) => setRecShared(e.target.checked)}
                className="size-4 rounded border"
              />
              Share with the GenZ team (emits to Activity Feed)
            </label>
            <DialogFooter>
              <Button variant="outline" onClick={() => setRecordOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending || !recTitle.trim() || !recSummary.trim()}>
                {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                Save record
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Mentorship Dialog */}
      <Dialog open={mentorOpen} onOpenChange={setMentorOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Log mentorship check-in</DialogTitle>
            <DialogDescription>Private to you, the mentee, and Founder / Admin.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateMentorship} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Mentee</Label>
                <Select value={menteeId} onValueChange={setMenteeId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {teamMembers
                      .filter((m) => m.userId !== currentUserId)
                      .map((m) => (
                        <SelectItem key={m.userId} value={m.userId}>
                          {m.fullName}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Session date</Label>
                <Input type="date" value={mDate} onChange={(e) => setMDate(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Topics discussed</Label>
              <Input value={mTopics} onChange={(e) => setMTopics(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Feedback summary</Label>
              <Textarea
                value={mFeedback}
                onChange={(e) => setMFeedback(e.target.value)}
                className="min-h-20"
              />
            </div>
            <div className="space-y-1">
              <Label>Action items</Label>
              <Textarea
                value={mActions}
                onChange={(e) => setMActions(e.target.value)}
                className="min-h-16"
              />
            </div>
            <div className="space-y-1">
              <Label>Next check-in (optional)</Label>
              <Input type="date" value={mNext} onChange={(e) => setMNext(e.target.value)} />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setMentorOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending || !mTopics.trim() || !menteeId}>
                Save check-in
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Tabs>
  );
}
