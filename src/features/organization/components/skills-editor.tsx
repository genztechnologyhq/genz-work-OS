'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { saveOwnSkillsAction } from '@/features/organization/actions';
import type { SkillRow } from '@/features/organization/queries';
import { SKILL_PROFICIENCY_LABELS, type SkillProficiency } from '@/lib/auth/permissions';
import { cn } from '@/lib/utils';

type SelectedSkill = {
  proficiency: SkillProficiency;
  isInterest: boolean;
};

interface SkillsEditorProps {
  catalog: SkillRow[];
  initialSkills: Array<{
    skill_id: string;
    proficiency: SkillProficiency;
    is_interest: boolean;
  }>;
}

export function SkillsEditor({ catalog, initialSkills }: SkillsEditorProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Map<string, SelectedSkill>>(() => {
    const map = new Map<string, SelectedSkill>();
    for (const s of initialSkills) {
      map.set(s.skill_id, { proficiency: s.proficiency, isInterest: s.is_interest });
    }
    return map;
  });

  const grouped = useMemo(() => {
    const map = new Map<string, SkillRow[]>();
    for (const skill of catalog) {
      const list = map.get(skill.category) ?? [];
      list.push(skill);
      map.set(skill.category, list);
    }
    return Array.from(map.entries());
  }, [catalog]);

  const toggleSkill = (skillId: string) => {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(skillId)) next.delete(skillId);
      else next.set(skillId, { proficiency: 'working', isInterest: false });
      return next;
    });
  };

  const updateSkill = (skillId: string, patch: Partial<SelectedSkill>) => {
    setSelected((prev) => {
      const current = prev.get(skillId);
      if (!current) return prev;
      const next = new Map(prev);
      next.set(skillId, { ...current, ...patch });
      return next;
    });
  };

  const handleSave = () => {
    startTransition(async () => {
      const payload = Array.from(selected.entries()).map(([skillId, value]) => ({
        skillId,
        proficiency: value.proficiency,
        isInterest: value.isInterest,
      }));
      const result = await saveOwnSkillsAction({ skills: payload });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success(`Saved ${result.data.count} skill${result.data.count === 1 ? '' : 's'}.`);
      router.refresh();
    });
  };

  if (catalog.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        No skills have been seeded in the organization catalog yet.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {grouped.map(([category, skills]) => (
        <div key={category} className="space-y-2.5">
          <h3 className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
            {category}
          </h3>
          <div className="flex flex-wrap gap-2">
            {skills.map((skill) => {
              const active = selected.has(skill.id);
              return (
                <button
                  key={skill.id}
                  type="button"
                  onClick={() => toggleSkill(skill.id)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'bg-background text-foreground hover:bg-accent',
                  )}
                >
                  {active ? <Check className="size-3" /> : null}
                  {skill.name}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {selected.size > 0 ? (
        <div className="space-y-2 border-t pt-4">
          <h3 className="text-xs font-semibold">Set proficiency &amp; learning interests</h3>
          <div className="divide-y rounded-lg border">
            {Array.from(selected.entries()).map(([skillId, value]) => {
              const skill = catalog.find((s) => s.id === skillId);
              if (!skill) return null;
              return (
                <div
                  key={skillId}
                  className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="text-sm font-medium">{skill.name}</span>
                  <div className="flex items-center gap-2">
                    <Select
                      value={value.proficiency}
                      onValueChange={(next) =>
                        updateSkill(skillId, { proficiency: next as SkillProficiency })
                      }
                    >
                      <SelectTrigger className="h-8 w-36 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(SKILL_PROFICIENCY_LABELS) as SkillProficiency[]).map(
                          (level) => (
                            <SelectItem key={level} value={level}>
                              {SKILL_PROFICIENCY_LABELS[level]}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>

                    <button
                      type="button"
                      onClick={() => updateSkill(skillId, { isInterest: !value.isInterest })}
                      className={cn(
                        'inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors',
                        value.isInterest
                          ? 'border-blue-200 bg-brand-soft text-blue-700 dark:border-blue-900 dark:text-blue-300'
                          : 'bg-background text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <Sparkles className="size-3" />
                      Interest
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={isPending}>
          {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
          {isPending ? 'Saving skills...' : 'Save skills'}
        </Button>
      </div>
    </div>
  );
}
