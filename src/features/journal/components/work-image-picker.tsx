'use client';

import { useRef } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { isImageMime, MAX_ATTACHMENT_BYTES } from '@/lib/files';
import { cn } from '@/lib/utils';

export interface PendingWorkImage {
  id: string;
  file: File;
  previewUrl: string;
}

export function validateAndBuildPendingImages(files: FileList | File[]): PendingWorkImage[] {
  const list = Array.from(files);
  const accepted: PendingWorkImage[] = [];

  for (const file of list) {
    if (!isImageMime(file.type)) {
      toast.error(`"${file.name}" isn't a supported image (use PNG, JPEG, or WebP).`);
      continue;
    }
    if (file.size === 0 || file.size > MAX_ATTACHMENT_BYTES) {
      toast.error(`"${file.name}" must be 15 MB or smaller.`);
      continue;
    }
    accepted.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      file,
      previewUrl: URL.createObjectURL(file),
    });
  }

  return accepted;
}

export function extractImageFilesFromClipboard(
  event: React.ClipboardEvent<HTMLElement>,
): File[] {
  const items = Array.from(event.clipboardData?.items ?? []);
  const images: File[] = [];
  for (const item of items) {
    if (item.kind === 'file' && isImageMime(item.type)) {
      const raw = item.getAsFile();
      if (!raw) continue;
      const ext =
        raw.type === 'image/jpeg' ? 'jpg' : raw.type === 'image/webp' ? 'webp' : 'png';
      const named =
        raw.name && raw.name !== 'image.png'
          ? raw
          : new File([raw], `screenshot-${Date.now()}.${ext}`, { type: raw.type });
      images.push(named);
    }
  }
  return images;
}

interface WorkImagePickerProps {
  images: PendingWorkImage[];
  onAddFiles: (files: FileList | File[]) => void;
  onRemove: (id: string) => void;
  disabled?: boolean;
  compact?: boolean;
  showButton?: boolean;
}

export function WorkImagePicker({
  images,
  onAddFiles,
  onRemove,
  disabled = false,
  compact = false,
  showButton = true,
}: WorkImagePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-2">
      {showButton ? (
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            className="hidden"
            aria-label="Attach screenshot or image"
            onChange={(e) => {
              if (e.target.files?.length) {
                onAddFiles(e.target.files);
              }
              e.target.value = '';
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className={cn(compact ? 'h-7 px-2.5 text-xs' : 'h-8 text-xs')}
          >
            <ImagePlus className="size-3.5" strokeWidth={1.75} />
            Add screenshot
          </Button>
          <span className="text-muted-foreground text-[11px]">
            PNG, JPG, WebP · or paste / drop
          </span>
        </div>
      ) : null}

      {images.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {images.map((img) => (
            <div
              key={img.id}
              className="group border-genz-border-subtle bg-genz-stone/40 relative overflow-hidden rounded-lg border"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.previewUrl}
                alt={img.file.name}
                className={cn(
                  'object-cover',
                  compact ? 'h-16 w-24' : 'h-20 w-28',
                )}
              />
              <button
                type="button"
                onClick={() => onRemove(img.id)}
                disabled={disabled}
                aria-label={`Remove ${img.file.name}`}
                className="bg-background/90 text-foreground hover:bg-destructive hover:text-destructive-foreground absolute top-1 right-1 inline-flex size-5 cursor-pointer items-center justify-center rounded-full shadow-sm transition-colors"
              >
                <X className="size-3" />
              </button>
              <div className="bg-background/85 max-w-28 truncate px-1.5 py-0.5 text-[10px] backdrop-blur-xs">
                {img.file.name}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
