'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { updateOrganizationSettingsAction } from '@/features/organization/actions';
import {
  updateOrganizationSchema,
  type UpdateOrganizationInput,
} from '@/features/organization/schemas';

export function OrgSettingsForm({ defaultValues }: { defaultValues: UpdateOrganizationInput }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isDirty },
  } = useForm<UpdateOrganizationInput>({
    resolver: zodResolver(updateOrganizationSchema),
    defaultValues,
  });

  const weekStartDay = useWatch({ control, name: 'weekStartDay' });

  const onSubmit = (values: UpdateOrganizationInput) => {
    startTransition(async () => {
      const result = await updateOrganizationSettingsAction(values);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Organization settings saved.');
      router.refresh();
    });
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="bg-card space-y-5 rounded-xl border p-6"
      noValidate
    >
      <div>
        <h2 className="text-base font-semibold tracking-tight">
          Organization profile &amp; cadence
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Controls workspace identity, calendar date boundaries, and weekly meeting targets.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="org-name">Organization name</Label>
          <Input id="org-name" {...register('name')} />
          {errors.name ? <p className="text-destructive text-xs">{errors.name.message}</p> : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="org-tagline">Tagline</Label>
          <Input id="org-tagline" {...register('tagline')} />
          {errors.tagline ? (
            <p className="text-destructive text-xs">{errors.tagline.message}</p>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="org-timezone">Primary timezone (IANA)</Label>
          <Input id="org-timezone" placeholder="Africa/Addis_Ababa" {...register('timezone')} />
          {errors.timezone ? (
            <p className="text-destructive text-xs">{errors.timezone.message}</p>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="org-week-start">Week starts on</Label>
          <Select
            value={String(weekStartDay)}
            onValueChange={(value) =>
              setValue('weekStartDay', Number(value), { shouldDirty: true })
            }
          >
            <SelectTrigger id="org-week-start">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">Monday</SelectItem>
              <SelectItem value="7">Sunday</SelectItem>
              <SelectItem value="6">Saturday</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="org-meeting-target">Weekly team meeting target</Label>
          <Input
            id="org-meeting-target"
            type="number"
            min={0}
            max={14}
            {...register('weeklyMeetingTarget', { valueAsNumber: true })}
          />
          {errors.weeklyMeetingTarget ? (
            <p className="text-destructive text-xs">{errors.weeklyMeetingTarget.message}</p>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="org-friday-time">Default Friday knowledge-sharing time</Label>
          <Input id="org-friday-time" type="time" {...register('fridaySessionDefaultTime')} />
          {errors.fridaySessionDefaultTime ? (
            <p className="text-destructive text-xs">{errors.fridaySessionDefaultTime.message}</p>
          ) : null}
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={isPending || !isDirty}>
          {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
          {isPending ? 'Saving...' : 'Save organization settings'}
        </Button>
      </div>
    </form>
  );
}
