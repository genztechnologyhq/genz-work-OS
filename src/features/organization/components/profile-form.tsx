'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { updateOwnProfileAction } from '@/features/organization/actions';
import { updateProfileSchema, type UpdateProfileInput } from '@/features/organization/schemas';

interface ProfileFormProps {
  defaultValues: UpdateProfileInput;
  email: string;
  orgTimezone: string;
}

export function ProfileForm({ defaultValues, email, orgTimezone }: ProfileFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues,
  });

  const onSubmit = (values: UpdateProfileInput) => {
    startTransition(async () => {
      const result = await updateOwnProfileAction(values);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Profile updated.');
      router.refresh();
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="profile-full-name">Full name</Label>
          <Input
            id="profile-full-name"
            aria-invalid={Boolean(errors.fullName)}
            {...register('fullName')}
          />
          {errors.fullName ? (
            <p className="text-destructive text-xs">{errors.fullName.message}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="profile-display-name">Display name</Label>
          <Input
            id="profile-display-name"
            placeholder="Preferred short name"
            {...register('displayName')}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="profile-email">Work email</Label>
        <Input id="profile-email" type="email" value={email} disabled />
        <p className="text-muted-foreground text-xs">
          Email changes are managed by the Founder / Admin to preserve account integrity.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="profile-bio">Bio</Label>
        <Textarea
          id="profile-bio"
          placeholder="What you work on at GenZ and what you enjoy building or learning..."
          {...register('bio')}
        />
        {errors.bio ? <p className="text-destructive text-xs">{errors.bio.message}</p> : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="profile-location">Location</Label>
          <Input id="profile-location" placeholder="Addis Ababa, ET" {...register('location')} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="profile-timezone">Timezone</Label>
          <Input id="profile-timezone" placeholder={orgTimezone} {...register('timezone')} />
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={isPending || !isDirty}>
          {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
          {isPending ? 'Saving...' : 'Save profile'}
        </Button>
      </div>
    </form>
  );
}
