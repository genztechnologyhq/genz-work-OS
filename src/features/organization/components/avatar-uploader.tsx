'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';

import { UserAvatar } from '@/components/shared/user-avatar';
import { Button } from '@/components/ui/button';
import { removeOwnAvatarAction, uploadOwnAvatarAction } from '@/features/organization/actions';

interface AvatarUploaderProps {
  name: string;
  initialAvatarUrl: string | null;
}

export function AvatarUploader({ name, initialAvatarUrl }: AvatarUploaderProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl);
  const [isPending, startTransition] = useTransition();

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.set('avatar', file);

    startTransition(async () => {
      const result = await uploadOwnAvatarAction(formData);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setAvatarUrl(result.data.avatarUrl);
      toast.success('Profile photo updated.');
      router.refresh();
    });
    event.target.value = '';
  };

  const handleRemove = () => {
    startTransition(async () => {
      const result = await removeOwnAvatarAction();
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setAvatarUrl(null);
      toast.success('Profile photo removed.');
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
      <UserAvatar name={name} src={avatarUrl} size="xl" />
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Upload avatar image"
          />
          <Button
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() => inputRef.current?.click()}
          >
            {isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Upload className="size-3.5" />
            )}
            Upload photo
          </Button>
          {avatarUrl ? (
            <Button variant="ghost" size="sm" disabled={isPending} onClick={handleRemove}>
              <Trash2 className="size-3.5" />
              Remove
            </Button>
          ) : null}
        </div>
        <p className="text-muted-foreground text-xs">
          PNG, JPEG, or WebP up to 5 MB. Stored privately and visible only to active GenZ members.
        </p>
      </div>
    </div>
  );
}
