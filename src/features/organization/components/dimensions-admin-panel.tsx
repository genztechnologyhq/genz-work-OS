'use client';

import { useState, useTransition } from 'react';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { updatePerformanceDimensionAction } from '@/features/organization/dimensions-actions';

export type EditableDimension = {
  key: string;
  label: string;
  description: string;
  evidenceGuidance: string;
  sortOrder: number;
};

interface DimensionsAdminPanelProps {
  dimensions: EditableDimension[];
}

export function DimensionsAdminPanel({ dimensions }: DimensionsAdminPanelProps) {
  const [drafts, setDrafts] = useState<Record<string, EditableDimension>>(() =>
    Object.fromEntries(dimensions.map((d) => [d.key, d])),
  );
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSave = (key: string) => {
    const draft = drafts[key];
    if (!draft) return;
    setSavingKey(key);
    startTransition(async () => {
      const res = await updatePerformanceDimensionAction({
        key: draft.key,
        label: draft.label,
        description: draft.description,
        evidenceGuidance: draft.evidenceGuidance,
      });
      setSavingKey(null);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success(`Updated “${draft.label}”.`);
    });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Evaluation dimensions</CardTitle>
          <CardDescription>
            Customize the descriptions and evidence guidance shown in Performance &amp; Growth
            reviews. Keys remain stable for historical consistency.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          {dimensions.map((dim) => {
            const d = drafts[dim.key] ?? dim;
            const isSaving = isPending && savingKey === dim.key;
            return (
              <div key={dim.key} className="space-y-3 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="bg-muted text-muted-foreground rounded px-2 py-0.5 font-mono text-[11px]">
                    {dim.key}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => handleSave(dim.key)}
                  >
                    {isSaving ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Save className="size-3.5" />
                    )}
                    Save
                  </Button>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`dim-label-${dim.key}`}>Label</Label>
                  <Input
                    id={`dim-label-${dim.key}`}
                    value={d.label}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [dim.key]: { ...d, label: e.target.value },
                      }))
                    }
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor={`dim-desc-${dim.key}`}>Description</Label>
                    <Textarea
                      id={`dim-desc-${dim.key}`}
                      rows={2}
                      value={d.description}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [dim.key]: { ...d, description: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`dim-guide-${dim.key}`}>Evidence guidance</Label>
                    <Textarea
                      id={`dim-guide-${dim.key}`}
                      rows={2}
                      value={d.evidenceGuidance}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [dim.key]: { ...d, evidenceGuidance: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
