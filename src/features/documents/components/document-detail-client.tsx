'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Archive,
  ArrowLeft,
  Bell,
  CheckCircle2,
  Download,
  FileText,
  History,
  MessageSquare,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';

import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  addDocumentCommentAction,
  cancelOrArchiveDocumentAction,
  deleteDocumentAction,
  markDocumentViewedAction,
  reviewSignatoryAction,
  sendDocumentReminderAction,
  signDocumentAction,
} from '@/features/documents/actions';
import {
  SignaturePad,
  type LiveSignatureValues,
} from '@/features/documents/components/signature-pad';
import {
  DOCUMENT_CATEGORY_LABELS,
  DOCUMENT_STATUS_LABELS,
  SIGNATURE_FIELD_TYPE_LABELS,
  SIGNATORY_ROLE_LABELS,
  type DocumentCategory,
  type DocumentStatus,
  type SignatureFieldType,
  type SignatoryRole,
} from '@/features/documents/schemas';

interface DocumentDetailClientProps {
  detail: {
    document: {
      id: string;
      reference_number: string;
      title: string;
      description: string | null;
      category: string;
      status: string;
      source_type: string;
      current_version: number;
      requires_acknowledgment: boolean;
      allow_comments: boolean;
      due_at: string | null;
      completed_at: string | null;
      completed_sha256: string | null;
    };
    latestVersion: {
      rendered_body: string | null;
      sha256_hash: string | null;
    } | null;
    pdfPreviewUrl: string | null;
    completedPdfUrl: string | null;
    originalFileUrl: string | null;
    signatories: Array<{
      id: string;
      user_id: string;
      userName: string;
      userEmail: string;
      avatarUrl: string | null;
      signatory_role: string;
      signing_order: number;
      is_required: boolean;
      status: string;
      signed_at: string | null;
    }>;
    fields: Array<{
      id: string;
      signatory_role: string;
      field_type: string;
      page_number: number;
      x_pct: number;
      y_pct: number;
      width_pct: number;
      height_pct: number;
      label: string | null;
    }>;
    mySignatory: {
      id: string;
      signatory_role: string;
      status: string;
    } | null;
    comments: Array<{
      id: string;
      authorName: string;
      avatarUrl: string | null;
      body: string;
      is_internal: boolean;
      created_at: string;
    }>;
    activities: Array<{
      id: string;
      actorName: string;
      action: string;
      document_version: number;
      created_at: string;
    }>;
    canISignNow: boolean;
  };
  currentUserName: string;
  todayIso: string;
  canManage: boolean;
  canDelete: boolean;
  canApprove: boolean;
}

export function DocumentDetailClient({
  detail,
  currentUserName,
  todayIso,
  canManage,
  canDelete,
  canApprove,
}: DocumentDetailClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [commentBody, setCommentBody] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [confirmAction, setConfirmAction] = useState<'cancel' | 'archive' | 'delete' | null>(null);
  const [previewMode, setPreviewMode] = useState<'overlay' | 'scroll'>('overlay');
  const [previewPage, setPreviewPage] = useState(1);
  const [liveSig, setLiveSig] = useState<LiveSignatureValues>({
    method: detail.document.requires_acknowledgment ? 'acknowledged' : 'typed',
    typedName: currentUserName,
    initials: currentUserName
      .split(/\s+/)
      .map((w) => w[0] ?? '')
      .join('')
      .slice(0, 4)
      .toUpperCase(),
    filledDate: todayIso,
    signatureDataUrl: null,
  });

  const doc = detail.document;
  const myFields = detail.mySignatory
    ? detail.fields.filter((f) => f.signatory_role === detail.mySignatory?.signatory_role)
    : [];
  const fieldPages = Array.from(new Set(myFields.map((f) => f.page_number))).sort((a, b) => a - b);
  const showOverlay = Boolean(detail.canISignNow && myFields.length > 0 && !detail.completedPdfUrl);
  const visibleOverlayFields = myFields.filter((f) => f.page_number === previewPage);

  function focusFieldInput(fieldType: string) {
    const targetId =
      fieldType === 'date'
        ? 'sig-filled-date'
        : fieldType === 'initials'
          ? 'sig-initials'
          : 'sig-full-name';
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
    } else {
      document.getElementById('sign-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  useEffect(() => {
    void markDocumentViewedAction(doc.id);
  }, [doc.id]);

  function handleSign(payload: Parameters<typeof signDocumentAction>[0] extends infer P ? Omit<P, 'documentId'> : never) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await signDocumentAction({ documentId: doc.id, ...payload });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setNotice(
        res.data.completed
          ? 'Document signed and finalized! Executed PDF is ready for download.'
          : 'Signature recorded. Waiting for remaining signatories.',
      );
      router.refresh();
    });
  }

  function handleReview(decision: 'approve' | 'reject') {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await reviewSignatoryAction({
        documentId: doc.id,
        decision,
        reason: rejectReason.trim() || null,
      });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setNotice(decision === 'approve' ? 'Document approved.' : 'Document rejected.');
      router.refresh();
    });
  }

  function handleReminder() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await sendDocumentReminderAction(doc.id);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setNotice(`Sent reminder notifications to ${res.data.reminded} pending signatory(ies).`);
      router.refresh();
    });
  }

  function handleComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentBody.trim()) return;
    setError(null);
    startTransition(async () => {
      const res = await addDocumentCommentAction({
        documentId: doc.id,
        body: commentBody.trim(),
        isInternal: isInternalNote,
      });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setCommentBody('');
      router.refresh();
    });
  }

  function handleCancelOrArchive() {
    if (!confirmAction) return;
    const action = confirmAction;
    startTransition(async () => {
      if (action === 'delete') {
        const res = await deleteDocumentAction(doc.id);
        if (!res.ok) {
          setError(res.error.message);
          return;
        }
        setConfirmAction(null);
        router.push('/documents');
        return;
      }
      const res = await cancelOrArchiveDocumentAction(doc.id, action);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setConfirmAction(null);
      setNotice(action === 'cancel' ? 'Document cancelled.' : 'Document archived.');
      router.refresh();
    });
  }

  const activePdfUrl = detail.completedPdfUrl ?? detail.pdfPreviewUrl;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/documents">
                <ArrowLeft className="size-3.5" />
                Documents
              </Link>
            </Button>
            <Badge variant="outline">{doc.reference_number}</Badge>
            <Badge variant="secondary">
              {DOCUMENT_CATEGORY_LABELS[doc.category as DocumentCategory] ?? doc.category}
            </Badge>
            <Badge variant={doc.status === 'completed' ? 'default' : 'outline'}>
              {DOCUMENT_STATUS_LABELS[doc.status as DocumentStatus] ?? doc.status}
            </Badge>
            <Badge variant="outline">v{doc.current_version}</Badge>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">{doc.title}</h1>
          {doc.description ? (
            <p className="text-sm text-muted-foreground">{doc.description}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {detail.completedPdfUrl ? (
            <Button asChild size="sm">
              <a href={detail.completedPdfUrl} target="_blank" rel="noreferrer">
                <Download className="size-3.5" />
                Download Signed PDF
              </a>
            </Button>
          ) : detail.pdfPreviewUrl ? (
            <Button asChild variant="outline" size="sm">
              <a href={detail.pdfPreviewUrl} target="_blank" rel="noreferrer">
                <Download className="size-3.5" />
                Download PDF
              </a>
            </Button>
          ) : null}

          {detail.originalFileUrl && detail.originalFileUrl !== detail.pdfPreviewUrl ? (
            <Button asChild variant="outline" size="sm">
              <a href={detail.originalFileUrl} target="_blank" rel="noreferrer">
                <FileText className="size-3.5" />
                Original File
              </a>
            </Button>
          ) : null}

          {canManage && !['completed', 'cancelled', 'archived'].includes(doc.status) ? (
            <Button variant="outline" size="sm" onClick={handleReminder} disabled={isPending}>
              <Bell className="size-3.5" />
              Remind
            </Button>
          ) : null}

          {canDelete && !['cancelled', 'archived'].includes(doc.status) ? (
            <>
              {doc.status !== 'completed' ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmAction('cancel')}
                  disabled={isPending}
                >
                  <XCircle className="size-3.5" />
                  Cancel
                </Button>
              ) : null}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmAction('archive')}
                disabled={isPending}
              >
                <Archive className="size-3.5" />
                Archive
              </Button>
              {doc.status !== 'completed' ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setConfirmAction('delete')}
                  disabled={isPending}
                >
                  <Trash2 className="size-3.5" />
                  Delete
                </Button>
              ) : null}
            </>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Document Preview</CardTitle>
              {showOverlay && activePdfUrl ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {fieldPages.length > 1 ? (
                    <div className="flex items-center gap-1 pr-2 text-xs">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                        disabled={previewPage <= 1}
                        onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                      >
                        Prev
                      </Button>
                      <span className="px-1 font-medium">Page {previewPage}</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                        onClick={() => setPreviewPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant={previewMode === 'overlay' ? 'default' : 'outline'}
                    className="h-7 text-xs"
                    onClick={() => setPreviewMode('overlay')}
                  >
                    Preview Your Fields
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={previewMode === 'scroll' ? 'default' : 'outline'}
                    className="h-7 text-xs"
                    onClick={() => setPreviewMode('scroll')}
                  >
                    Scroll / Read PDF
                  </Button>
                </div>
              ) : null}
            </CardHeader>
            <CardContent>
              {activePdfUrl ? (
                showOverlay && previewMode === 'overlay' ? (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">
                      Click any highlighted field on the page to jump to its input below, or switch to &ldquo;Scroll / Read PDF&rdquo; to read the full document.
                    </p>
                    <div className="relative mx-auto aspect-[1/1.41] max-h-[720px] w-full max-w-[540px] overflow-hidden rounded-lg border bg-white shadow-sm">
                      <iframe
                        key={`${activePdfUrl}-${previewPage}`}
                        src={`${activePdfUrl}#page=${previewPage}&toolbar=0&navpanes=0&view=Fit`}
                        title={doc.title}
                        className="pointer-events-none h-full w-full border-0"
                      />
                      {visibleOverlayFields.map((f) => {
                        const fieldValue =
                          f.field_type === 'date'
                            ? liveSig.filledDate || 'YYYY-MM-DD'
                            : f.field_type === 'initials'
                              ? liveSig.initials || 'Initials'
                              : f.field_type === 'name'
                                ? liveSig.typedName || currentUserName
                                : liveSig.typedName || currentUserName;
                        const boxColor =
                          f.field_type === 'name'
                            ? 'border-sky-600 bg-sky-50/90 text-sky-950'
                            : f.field_type === 'date'
                              ? 'border-emerald-600 bg-emerald-50/90 text-emerald-950'
                              : f.field_type === 'initials'
                                ? 'border-amber-600 bg-amber-50/90 text-amber-950'
                                : 'border-primary bg-primary/10 text-slate-900';

                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => focusFieldInput(f.field_type)}
                            style={{
                              left: `${Number(f.x_pct)}%`,
                              top: `${Number(f.y_pct)}%`,
                              width: `${Number(f.width_pct)}%`,
                              height: `${Number(f.height_pct)}%`,
                            }}
                            title={`Click to fill ${f.label || SIGNATURE_FIELD_TYPE_LABELS[f.field_type as SignatureFieldType] || f.field_type}`}
                            className={`absolute flex cursor-pointer items-center justify-center overflow-hidden rounded border-2 px-1.5 text-center shadow-xs transition-opacity hover:opacity-100 ${boxColor}`}
                          >
                            {f.field_type === 'signature' && liveSig.signatureDataUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={liveSig.signatureDataUrl}
                                alt="Signature preview"
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <span
                                className={`truncate text-xs ${
                                  f.field_type === 'signature'
                                    ? 'font-serif italic text-sm'
                                    : f.field_type === 'initials'
                                      ? 'italic font-medium'
                                      : f.field_type === 'name'
                                        ? 'font-semibold'
                                        : 'font-medium'
                                }`}
                              >
                                {fieldValue}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <iframe
                    src={activePdfUrl}
                    title={doc.title}
                    className="h-[620px] w-full rounded-lg border bg-white"
                  />
                )
              ) : detail.latestVersion?.rendered_body ? (
                <div className="prose prose-sm max-w-none whitespace-pre-wrap rounded-lg border bg-muted/20 p-5">
                  {detail.latestVersion.rendered_body}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No preview available.</p>
              )}
              {doc.completed_sha256 ? (
                <p className="mt-2 font-mono text-[11px] text-muted-foreground">
                  Executed PDF SHA-256: {doc.completed_sha256}
                </p>
              ) : null}
            </CardContent>
          </Card>

          {detail.canISignNow ? (
            <Card id="sign-card" className="border-primary/40">
              <CardHeader>
                <CardTitle className="text-base">Sign &amp; Fill Agreement</CardTitle>
              </CardHeader>
              <CardContent>
                <SignaturePad
                  defaultName={currentUserName}
                  defaultDate={todayIso}
                  requiresAcknowledgment={doc.requires_acknowledgment}
                  pending={isPending}
                  assignedFields={myFields.map((f) => ({
                    fieldType: f.field_type,
                    label: f.label,
                    pageNumber: f.page_number,
                  }))}
                  onLiveChange={setLiveSig}
                  onSubmit={handleSign}
                />
              </CardContent>
            </Card>
          ) : null}

          {doc.allow_comments ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MessageSquare className="size-4" />
                  Comments & Clarifications
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {detail.comments.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No comments yet.</p>
                ) : (
                  <div className="space-y-3">
                    {detail.comments.map((c) => (
                      <div key={c.id} className="rounded-lg border p-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <UserAvatar name={c.authorName} src={c.avatarUrl} size="sm" />
                            <span className="font-medium">{c.authorName}</span>
                            {c.is_internal ? <Badge variant="secondary">Internal HR</Badge> : null}
                          </div>
                          <span suppressHydrationWarning className="text-xs text-muted-foreground">
                            {new Date(c.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="mt-2 text-sm">{c.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleComment} className="space-y-2">
                  <Input
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    placeholder="Ask a clarification question or add a note..."
                    disabled={isPending}
                  />
                  <div className="flex items-center justify-between gap-2">
                    {canManage ? (
                      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={isInternalNote}
                          onChange={(e) => setIsInternalNote(e.target.checked)}
                        />
                        Internal HR note (hidden from employee)
                      </label>
                    ) : (
                      <span />
                    )}
                    <Button type="submit" size="sm" variant="outline" disabled={isPending}>
                      Post Comment
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div className="space-y-6 lg:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Signing Workflow</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {detail.signatories.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted font-semibold">
                      {s.signing_order}
                    </span>
                    <UserAvatar name={s.userName} src={s.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate font-medium">{s.userName}</div>
                      <div className="text-muted-foreground">
                        {SIGNATORY_ROLE_LABELS[s.signatory_role as SignatoryRole] ?? s.signatory_role}
                      </div>
                    </div>
                  </div>
                  <Badge variant={s.status === 'signed' || s.status === 'approved' ? 'default' : 'outline'}>
                    {s.status}
                  </Badge>
                </div>
              ))}

              {canApprove && !['completed', 'cancelled', 'archived'].includes(doc.status) ? (
                <div className="space-y-2 border-t pt-3">
                  <Input
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Rejection reason (optional)"
                    className="h-8 text-xs"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => handleReview('approve')}
                      disabled={isPending}
                    >
                      <CheckCircle2 className="size-3.5" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      className="flex-1"
                      onClick={() => handleReview('reject')}
                      disabled={isPending}
                    >
                      <ShieldAlert className="size-3.5" />
                      Reject
                    </Button>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <History className="size-4" />
                Immutable Audit Trail
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {detail.activities.map((a) => (
                <div key={a.id} className="border-l-2 border-border pl-3 text-xs">
                  <div className="font-medium">
                    {a.action.replace(/_/g, ' ')} (v{a.document_version})
                  </div>
                  <div suppressHydrationWarning className="text-muted-foreground">
                    {a.actorName} · {new Date(a.created_at).toLocaleString()}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
        title={
          confirmAction === 'delete'
            ? 'Delete document permanently?'
            : confirmAction === 'cancel'
              ? 'Cancel document?'
              : 'Archive document?'
        }
        description={
          confirmAction === 'delete'
            ? 'This will permanently delete the document and its uploaded files.'
            : 'This action will be permanently recorded in the document audit trail.'
        }
        confirmLabel={
          confirmAction === 'delete'
            ? 'Delete'
            : confirmAction === 'cancel'
              ? 'Cancel Document'
              : 'Archive'
        }
        destructive={confirmAction === 'cancel' || confirmAction === 'delete'}
        pending={isPending}
        onConfirm={handleCancelOrArchive}
      />
    </div>
  );
}
