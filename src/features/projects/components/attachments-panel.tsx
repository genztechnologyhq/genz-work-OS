'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  Paperclip,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';

import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  addEntityLinkAction,
  deleteAttachmentAction,
  uploadEntityFileAction,
} from '@/features/projects/actions';
import type { AttachmentItem } from '@/features/projects/queries';
import { formatBytes } from '@/lib/files';

interface AttachmentsPanelProps {
  entityType:
    | 'project'
    | 'milestone'
    | 'task'
    | 'task_evidence'
    | 'work_journal'
    | 'personal_note'
    | 'knowledge_article'
    | 'team_session';
  entityId: string;
  attachments: AttachmentItem[];
  canEdit: boolean;
  onChanged?: () => void;
}

export function AttachmentsPanel({
  entityType,
  entityId,
  attachments,
  canEdit,
  onChanged,
}: AttachmentsPanelProps) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AttachmentItem | null>(null);
  const [isPending, startTransition] = useTransition();

  const refresh = () => {
    router.refresh();
    onChanged?.();
  };

  const handleUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.set('entityType', entityType);
    formData.set('entityId', entityId);
    formData.set('file', file);

    startTransition(async () => {
      const result = await uploadEntityFileAction(formData);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success(`Uploaded ${result.data.title}.`);
      refresh();
    });
    event.target.value = '';
  };

  const handleAddLink = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await addEntityLinkAction({
        entityType,
        entityId,
        title: linkTitle,
        url: linkUrl,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setLinkTitle('');
      setLinkUrl('');
      setLinkOpen(false);
      toast.success('Link attached.');
      refresh();
    });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const result = await deleteAttachmentAction(deleteTarget.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setDeleteTarget(null);
      toast.success('Attachment removed.');
      refresh();
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-sm font-medium">
          <Paperclip className="text-muted-foreground size-4" />
          <span>Files &amp; Links ({attachments.length})</span>
        </div>
        {canEdit ? (
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              onChange={handleUpload}
              className="hidden"
              aria-label="Upload attachment file"
            />
            <Button
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => fileRef.current?.click()}
            >
              {isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Upload className="size-3.5" />
              )}
              Upload file
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => setLinkOpen((prev) => !prev)}
            >
              <Plus className="size-3.5" />
              Add link
            </Button>
          </div>
        ) : null}
      </div>

      {linkOpen && canEdit ? (
        <form
          onSubmit={handleAddLink}
          className="bg-muted/40 grid gap-3 rounded-lg border p-3 sm:grid-cols-2"
        >
          <div className="space-y-1">
            <Label htmlFor={`link-title-${entityId}`} className="text-xs">
              Title
            </Label>
            <Input
              id={`link-title-${entityId}`}
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              placeholder="PR #42, Figma spec, API doc..."
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`link-url-${entityId}`} className="text-xs">
              URL
            </Label>
            <Input
              id={`link-url-${entityId}`}
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://..."
              required
            />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button variant="ghost" size="sm" onClick={() => setLinkOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isPending}>
              Save link
            </Button>
          </div>
        </form>
      ) : null}

      {attachments.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border border-dashed px-4 py-5 text-center text-xs">
          No files or links attached yet.
        </p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {attachments.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
            >
              <a
                href={
                  item.kind === 'link' && item.externalUrl
                    ? item.externalUrl
                    : `/api/files/${item.id}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="group flex min-w-0 flex-1 items-center gap-2.5"
              >
                {item.kind === 'link' ? (
                  <Link2 className="text-muted-foreground size-4 shrink-0" />
                ) : (
                  <FileText className="text-muted-foreground size-4 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="group-hover:text-brand truncate text-xs font-medium transition-colors">
                    {item.title}
                  </div>
                  <div className="text-muted-foreground text-[11px]">
                    {item.kind === 'link' ? 'External link' : formatBytes(item.sizeBytes)} ·{' '}
                    {item.uploadedByName}
                  </div>
                </div>
                <ExternalLink className="text-muted-foreground ml-auto size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
              </a>
              {canEdit ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setDeleteTarget(item)}
                  aria-label={`Remove ${item.title}`}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Remove attachment?"
        description={`"${deleteTarget?.title ?? ''}" will be permanently removed.`}
        confirmLabel="Remove"
        destructive
        pending={isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
