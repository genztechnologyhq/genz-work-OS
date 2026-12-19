'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createSkillAction } from '@/features/organization/actions';
import type { SkillRow } from '@/features/organization/queries';
import { RECOMMENDED_SKILL_CATEGORIES, RECOMMENDED_SKILLS } from '@/lib/auth/team-presets';

interface SkillsAdminPanelProps {
  catalog: SkillRow[];
}

export function SkillsAdminPanel({ catalog }: SkillsAdminPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Engineering');

  const existingNames = useMemo(
    () => new Set(catalog.map((s) => s.name.trim().toLowerCase())),
    [catalog],
  );

  const missingRecommended = useMemo(
    () => RECOMMENDED_SKILLS.filter((s) => !existingNames.has(s.name.toLowerCase())),
    [existingNames],
  );

  const grouped = useMemo(() => {
    const map = new Map<string, SkillRow[]>();
    for (const skill of catalog) {
      const list = map.get(skill.category) ?? [];
      list.push(skill);
      map.set(skill.category, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [catalog]);

  const addSkill = (skillName: string, skillCategory: string) => {
    if (!skillName.trim() || !skillCategory.trim()) return;
    startTransition(async () => {
      const res = await createSkillAction({
        name: skillName.trim(),
        category: skillCategory.trim(),
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success(`Added "${skillName.trim()}" to ${skillCategory.trim()}.`);
      if (skillName === name) setName('');
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      <div className="bg-genz-surface border-genz-border-subtle rounded-2xl border p-6">
        <div className="mb-4">
          <h2 className="font-display text-base font-bold tracking-[-0.02em]">
            Add skills for your teams
          </h2>
          <p className="text-genz-muted mt-1 text-sm">
            Skills appear on team member profiles and directory filters across Engineering, Mobile,
            UI/UX, Voice &amp; IVR, Agronomy, and future teams.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            addSkill(name, category);
          }}
          className="grid gap-3 sm:grid-cols-12 sm:items-end"
        >
          <div className="space-y-1.5 sm:col-span-5">
            <Label htmlFor="admin-skill-name">Skill name</Label>
            <Input
              id="admin-skill-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Asterisk, Crop Advisory, React Native"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-5">
            <Label htmlFor="admin-skill-category">Category</Label>
            <Input
              id="admin-skill-category"
              list="admin-skill-categories"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Voice & IVR, Agronomy, Mobile..."
            />
            <datalist id="admin-skill-categories">
              {RECOMMENDED_SKILL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" className="w-full" disabled={isPending || !name.trim()}>
              {isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Plus className="size-3.5" />
              )}
              Add
            </Button>
          </div>
        </form>

        {missingRecommended.length > 0 ? (
          <div className="border-genz-border-subtle mt-5 space-y-2 border-t pt-4">
            <div className="text-genz-muted text-[11px] font-medium">
              One-click recommended skills for GenZ&apos;s current team
            </div>
            <div className="flex flex-wrap gap-1.5">
              {missingRecommended.map((s) => (
                <button
                  key={`${s.category}-${s.name}`}
                  type="button"
                  disabled={isPending}
                  onClick={() => addSkill(s.name, s.category)}
                  className="border-genz-border-subtle bg-genz-stone/50 text-genz-body-secondary hover:border-genz-border-lavender hover:bg-brand-soft hover:text-genz-accent inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-[background-color,border-color,color]"
                >
                  <Plus className="size-3" />
                  <span>{s.name}</span>
                  <span className="text-genz-muted text-[10px]">· {s.category}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div className="bg-genz-surface border-genz-border-subtle rounded-2xl border p-6">
        <h3 className="font-display text-sm font-bold tracking-[-0.02em]">
          Active skills catalog ({catalog.length})
        </h3>
        <div className="mt-4 space-y-4">
          {grouped.map(([cat, list]) => (
            <div key={cat} className="space-y-2">
              <div className="text-genz-muted font-mono text-[10px] font-semibold tracking-[0.12em] uppercase">
                {cat}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {list.map((skill) => (
                  <Badge key={skill.id} variant="secondary">
                    {skill.name}
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
