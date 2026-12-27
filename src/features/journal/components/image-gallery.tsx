'use client';

import { useState } from 'react';
import { ExternalLink, FileText, Link2 } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { isImageMime } from '@/lib/files';
import { cn } from '@/lib/utils';

export interface GalleryAttachment {
  id: string;
  kind: 'file' | 'link';
  title: string;
  mimeType: string | null;
  externalUrl: string | null;
}

interface WorkImageGalleryProps {
  attachments: GalleryAttachment[];
  compact?: boolean;
}

export function WorkImageGallery({ attachments, compact = false }: WorkImageGalleryProps) {
  const [activeImage, setActiveImage] = useState<GalleryAttachment | null>(null);

  if (attachments.length === 0) return null;

  const images = attachments.filter((a) => a.kind === 'file' && isImageMime(a.mimeType));
  const others = attachments.filter((a) => !(a.kind === 'file' && isImageMime(a.mimeType)));

  return (
    <div className="space-y-2">
      {images.length > 0 ? (
        <div
          className={cn(
            'grid gap-2',
            images.length === 1
              ? compact
                ? 'max-w-sm grid-cols-1'
                : 'max-w-lg grid-cols-1'
              : images.length === 2
                ? 'grid-cols-2 max-w-2xl'
                : 'grid-cols-2 sm:grid-cols-3 max-w-2xl',
          )}
        >
          {images.map((img) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActiveImage(img)}
              className="group border-genz-border-subtle bg-genz-stone/40 hover:border-genz-border-lavender relative cursor-pointer overflow-hidden rounded-xl border text-left transition-[border-color,transform] duration-150 ease-out active:scale-[0.99]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/files/${img.id}`}
                alt={img.title}
                loading="lazy"
                className={cn(
                  'w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]',
                  images.length === 1
                    ? compact
                      ? 'max-h-52'
                      : 'max-h-72'
                    : compact
                      ? 'h-32'
                      : 'h-40',
                )}
              />
            </button>
          ))}
        </div>
      ) : null}

      {others.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {others.map((att) => (
            <a
              key={att.id}
              href={
                att.kind === 'link' && att.externalUrl
                  ? att.externalUrl
                  : `/api/files/${att.id}`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="bg-muted hover:bg-accent inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors"
            >
              {att.kind === 'link' ? (
                <Link2 className="size-3 shrink-0" />
              ) : (
                <FileText className="size-3 shrink-0" />
              )}
              <span className="max-w-48 truncate">{att.title}</span>
            </a>
          ))}
        </div>
      ) : null}

      <Dialog
        open={Boolean(activeImage)}
        onOpenChange={(open) => {
          if (!open) setActiveImage(null);
        }}
      >
        <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto p-4 sm:p-5">
          <DialogHeader className="flex flex-row items-center justify-between gap-3 pr-8">
            <DialogTitle className="truncate text-sm font-semibold">
              {activeImage?.title ?? 'Screenshot'}
            </DialogTitle>
            {activeImage ? (
              <a
                href={`/api/files/${activeImage.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-genz-accent hover:text-genz-accent-hover inline-flex shrink-0 items-center gap-1 text-xs font-medium hover:underline"
              >
                Open original
                <ExternalLink className="size-3.5" />
              </a>
            ) : null}
          </DialogHeader>
          {activeImage ? (
            <div className="bg-genz-stone/40 flex items-center justify-center overflow-hidden rounded-lg border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/files/${activeImage.id}`}
                alt={activeImage.title}
                className="max-h-[75vh] w-auto max-w-full object-contain"
              />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
