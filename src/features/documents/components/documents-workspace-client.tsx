'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  FilePlus2,
  FileSignature,
  FileText,
  PenTool,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';

import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { EmptyState } from '@/components/shared/empty-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  createInternalDocumentAction,
  createOnboardingRuleAction,
  createTemplateAction,
  previewDocxAction,
  uploadExternalDocumentAction,
} from '@/features/documents/actions';
import type {
  DocumentListItem,
  DocumentTemplateItem,
  OnboardingRuleItem,
  OrgMemberOption,
} from '@/features/documents/queries';
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_CATEGORY_LABELS,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_STATUSES,
  SIGNATURE_FIELD_TYPE_LABELS,
  SIGNATURE_FIELD_TYPES,
  SIGNATORY_ROLE_LABELS,
  SIGNATORY_ROLES,
  TEMPLATE_PLACEHOLDERS,
  type DocumentCategory,
  type DocumentStatus,
  type SignatureFieldInput,
  type SignatureFieldType,
  type SignatoryRole,
} from '@/features/documents/schemas';
import { extractPlainTextFromTipTap, type TipTapNode } from '@/lib/tiptap';

interface DocumentsWorkspaceClientProps {
  data: {
    items: DocumentListItem[];
    stats: {
      total: number;
      pendingSignatures: number;
      completed: number;
      overdue: number;
      pendingApproval: number;
    };
    templates: DocumentTemplateItem[];
    onboardingRules: OnboardingRuleItem[];
    members: OrgMemberOption[];
    departments: string[];
  };
  canManage: boolean;
}

const DEFAULT_DOC_NODE: TipTapNode = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: 'Employment Agreement' }],
    },
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'This agreement is entered into between {{company_name}} and {{employee_name}} ({{job_title}}, {{department}}) effective {{agreement_date}}.',
        },
      ],
    },
  ],
};

function plainTextToTipTap(text: string): TipTapNode {
  const lines = text.split('\n').filter((l) => l.trim().length > 0);
  return {
    type: 'doc',
    content:
      lines.length > 0
        ? lines.map((line) => ({
            type: 'paragraph',
            content: [{ type: 'text', text: line }],
          }))
        : [{ type: 'paragraph' }],
  };
}

export function DocumentsWorkspaceClient({
  data,
  canManage,
}: DocumentsWorkspaceClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [scopeTab, setScopeTab] = useState<'all' | 'mine' | 'pending' | 'completed'>('all');

  // 3-Step Wizard state
  const [createOpen, setCreateOpen] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [prepMethod, setPrepMethod] = useState<'internal' | 'upload'>('internal');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('employment_agreement');
  const [department, setDepartment] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [richDoc, setRichDoc] = useState<TipTapNode>(DEFAULT_DOC_NODE);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [requiresAcknowledgment, setRequiresAcknowledgment] = useState(false);
  const [signingOrderEnforced, setSigningOrderEnforced] = useState(true);

  const [signatories, setSignatories] = useState<
    Array<{
      userId: string;
      signatoryRole: SignatoryRole;
      signingOrder: number;
      isRequired: boolean;
      requiresApproval: boolean;
    }>
  >([]);

  const [fields, setFields] = useState<SignatureFieldInput[]>([
    {
      signatoryRole: 'employee',
      fieldType: 'signature',
      pageNumber: 1,
      xPct: 10,
      yPct: 76,
      widthPct: 36,
      heightPct: 9,
      label: 'Employee Signature',
    },
  ]);
  const [activeFieldIdx, setActiveFieldIdx] = useState(0);
  const [newFieldRole, setNewFieldRole] = useState<SignatoryRole>('employee');
  const [previewPage, setPreviewPage] = useState(1);
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewMode, setPreviewMode] = useState<'place' | 'scroll'>('place');
  const dragBoxIdxRef = useRef<number | null>(null);
  const resizeBoxRef = useRef<{
    idx: number;
    startX: number;
    startY: number;
    startW: number;
    startH: number;
  } | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  function addField(fieldType: SignatureFieldType, roleOverride?: SignatoryRole) {
    const role = roleOverride ?? newFieldRole;
    const defaults: Record<
      SignatureFieldType,
      { widthPct: number; heightPct: number; yPct: number; label: string }
    > = {
      signature: {
        widthPct: 34,
        heightPct: 8,
        yPct: 76,
        label: `${SIGNATORY_ROLE_LABELS[role]} Signature`,
      },
      name: {
        widthPct: 32,
        heightPct: 5,
        yPct: 68,
        label: `${SIGNATORY_ROLE_LABELS[role]} Full Name`,
      },
      date: {
        widthPct: 22,
        heightPct: 5,
        yPct: 86,
        label: 'Date',
      },
      initials: {
        widthPct: 16,
        heightPct: 5,
        yPct: 86,
        label: 'Initials',
      },
    };
    const preset = defaults[fieldType];
    const nextIdx = fields.length;
    setFields((prev) => [
      ...prev,
      {
        signatoryRole: role,
        fieldType,
        pageNumber: previewPage,
        xPct: role === 'company_rep' ? 54 : 10,
        yPct: preset.yPct,
        widthPct: preset.widthPct,
        heightPct: preset.heightPct,
        label: preset.label,
      },
    ]);
    setActiveFieldIdx(nextIdx);
  }

  function resizeBoxToClientPoint(clientX: number, clientY: number) {
    const drag = resizeBoxRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dxPct = ((clientX - drag.startX) / rect.width) * 100;
    const dyPct = ((clientY - drag.startY) / rect.height) * 100;
    const widthPct = Math.round(Math.min(Math.max(drag.startW + dxPct, 8), 80) * 10) / 10;
    const heightPct = Math.round(Math.min(Math.max(drag.startH + dyPct, 3), 30) * 10) / 10;
    setFields((prev) =>
      prev.map((f, i) => (i === drag.idx ? { ...f, widthPct, heightPct } : f)),
    );
  }

  useEffect(() => {
    return () => {
      if (previewPdfUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(previewPdfUrl);
      }
    };
  }, [previewPdfUrl]);

  // Template & Onboarding state
  const [tplTitle, setTplTitle] = useState('');
  const [tplCategory, setTplCategory] = useState<DocumentCategory>('nda');
  const [tplContent, setTplContent] = useState(
    'NON-DISCLOSURE AGREEMENT\n\nEmployee: {{employee_name}}\nRole: {{job_title}}\nCompany: {{company_name}}\nDate: {{agreement_date}}',
  );
  const [ruleTemplateId, setRuleTemplateId] = useState(data.templates[0]?.id ?? '');
  const [ruleTitle, setRuleTitle] = useState('');
  const [ruleDueDays, setRuleDueDays] = useState(7);

  const myPendingDocs = data.items.filter((i) =>
    ['pending', 'viewed'].includes(i.mySignatoryStatus ?? ''),
  );

  const filtered = data.items.filter((item) => {
    if (scopeTab === 'mine' && !item.mySignatoryStatus) return false;
    if (
      scopeTab === 'pending' &&
      !['pending', 'viewed'].includes(item.mySignatoryStatus ?? '')
    ) {
      return false;
    }
    if (scopeTab === 'completed' && item.status !== 'completed') return false;
    if (categoryFilter && item.category !== categoryFilter) return false;
    if (statusFilter && item.status !== statusFilter) return false;
    if (departmentFilter && item.department !== departmentFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (
        !item.title.toLowerCase().includes(q) &&
        !item.referenceNumber.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  function openWizard(mode: 'internal' | 'upload') {
    setPrepMethod(mode);
    setStep(1);
    setCreateOpen(true);
  }

  function applyTemplate(id: string) {
    setTemplateId(id);
    const tpl = data.templates.find((t) => t.id === id);
    if (tpl) {
      setTitle(tpl.title);
      setCategory(tpl.category as DocumentCategory);
      setRichDoc(plainTextToTipTap(tpl.contentMarkdown));
    }
  }

  function toggleSignatory(member: OrgMemberOption) {
    setSignatories((prev) => {
      const exists = prev.some((s) => s.userId === member.userId);
      if (exists) {
        return prev
          .filter((s) => s.userId !== member.userId)
          .map((s, idx) => ({ ...s, signingOrder: idx + 1 }));
      }
      return [
        ...prev,
        {
          userId: member.userId,
          signatoryRole: 'employee',
          signingOrder: prev.length + 1,
          isRequired: true,
          requiresApproval: false,
        },
      ];
    });
  }

  function assignWholeDepartment(dept: string) {
    const deptMembers = data.members.filter((m) => !dept || m.department === dept);
    setSignatories(
      deptMembers.map((m) => ({
        userId: m.userId,
        signatoryRole: 'employee' as SignatoryRole,
        signingOrder: 1,
        isRequired: true,
        requiresApproval: false,
      })),
    );
    toast.success(`Selected ${deptMembers.length} team member(s).`);
  }

  function moveBoxToClientPoint(idx: number, clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const target = fields[idx];
    if (!target) return;
    const rawX = ((clientX - rect.left) / rect.width) * 100 - target.widthPct / 2;
    const rawY = ((clientY - rect.top) / rect.height) * 100 - target.heightPct / 2;
    const xPct = Math.round(Math.min(Math.max(rawX, 2), 96 - target.widthPct));
    const yPct = Math.round(Math.min(Math.max(rawY, 2), 96 - target.heightPct));
    setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, xPct, yPct } : f)));
  }

  function handleCanvasClick(e: React.MouseEvent<HTMLDivElement>) {
    if (fields.length === 0 || dragBoxIdxRef.current !== null || resizeBoxRef.current !== null) return;
    const target = fields[activeFieldIdx];
    if (!target || target.pageNumber !== previewPage) return;
    moveBoxToClientPoint(activeFieldIdx, e.clientX, e.clientY);
  }

  async function goToPlacementStep() {
    setStep(3);
    setPreviewPage(1);
    if (signatories[0]?.signatoryRole) {
      setNewFieldRole(signatories[0].signatoryRole);
    }
    if (prepMethod !== 'upload' || !uploadFile) {
      if (previewPdfUrl?.startsWith('blob:')) URL.revokeObjectURL(previewPdfUrl);
      setPreviewPdfUrl(null);
      return;
    }

    if (uploadFile.type === 'application/pdf' || uploadFile.name.toLowerCase().endsWith('.pdf')) {
      if (previewPdfUrl?.startsWith('blob:')) URL.revokeObjectURL(previewPdfUrl);
      setPreviewPdfUrl(URL.createObjectURL(uploadFile));
      return;
    }

    setPreviewLoading(true);
    try {
      const fd = new FormData();
      fd.set('file', uploadFile);
      fd.set('title', title || uploadFile.name.replace(/\.[^.]+$/, ''));
      fd.set('category', category);
      const res = await previewDocxAction(fd);
      if (res.ok) {
        const binary = atob(res.data.pdfBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: 'application/pdf' });
        if (previewPdfUrl?.startsWith('blob:')) URL.revokeObjectURL(previewPdfUrl);
        setPreviewPdfUrl(URL.createObjectURL(blob));
      } else {
        toast.error(res.error.message);
      }
    } finally {
      setPreviewLoading(false);
    }
  }

  function handleSubmitWizard() {
    const bodyText = extractPlainTextFromTipTap(richDoc).trim();

    if (prepMethod === 'internal' && (!title.trim() || bodyText.length < 10)) {
      toast.error('Please enter a title and agreement content.');
      setStep(1);
      return;
    }
    if (prepMethod === 'upload' && !uploadFile) {
      toast.error('Please upload a PDF or DOCX file.');
      setStep(1);
      return;
    }

    startTransition(async () => {
      if (prepMethod === 'internal') {
        const res = await createInternalDocumentAction({
          title: title.trim(),
          description: description.trim() || null,
          category,
          templateId: templateId || null,
          bodyText,
          department: department || null,
          requiresAcknowledgment,
          allowComments: true,
          requiresCompanyRep: signatories.some((s) => s.signatoryRole === 'company_rep'),
          signingOrderEnforced,
          dueAt: dueAt ? new Date(dueAt).toISOString() : null,
          signatories,
          fields,
          publishImmediately: true,
        });
        if (!res.ok) {
          toast.error(res.error.message);
          return;
        }
        toast.success('Agreement created and sent for signing.');
        setCreateOpen(false);
        router.push(`/documents/${res.data.id}`);
        return;
      }

      const fd = new FormData();
      fd.set('file', uploadFile!);
      fd.set('title', title.trim() || uploadFile!.name.replace(/\.[^.]+$/, ''));
      fd.set('category', category);
      if (description.trim()) fd.set('description', description.trim());
      if (department) fd.set('department', department);
      if (dueAt) fd.set('dueAt', new Date(dueAt).toISOString());
      fd.set('signatoriesJson', JSON.stringify(signatories));
      fd.set('fieldsJson', JSON.stringify(fields));

      const res = await uploadExternalDocumentAction(fd);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success('Document uploaded and sent for signing.');
      setCreateOpen(false);
      router.push(`/documents/${res.data.id}`);
    });
  }

  function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createTemplateAction({
        title: tplTitle,
        category: tplCategory,
        contentMarkdown: tplContent,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setTplTitle('');
      toast.success('Template saved.');
      router.refresh();
    });
  }

  function handleCreateRule(e: React.FormEvent) {
    e.preventDefault();
    if (!ruleTemplateId) return;
    startTransition(async () => {
      const res = await createOnboardingRuleAction({
        templateId: ruleTemplateId,
        title: ruleTitle,
        dueDays: ruleDueDays,
        requiresCompanyRep: false,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setRuleTitle('');
      toast.success('Onboarding rule added.');
      router.refresh();
    });
  }

  function exportCsv() {
    const header = ['Reference', 'Title', 'Category', 'Status', 'Department', 'Due', 'Signed/Total'];
    const rows = filtered.map((d) => [
      d.referenceNumber,
      `"${d.title.replace(/"/g, '""')}"`,
      d.category,
      d.status,
      d.department ?? '',
      d.dueAt ?? '',
      `${d.signedCount}/${d.signatoryCount}`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `documents-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {myPendingDocs.length > 0 ? (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="flex items-center gap-3">
              <PenTool className="size-5 text-primary" />
              <div>
                <div className="font-semibold text-sm">
                  You have {myPendingDocs.length} document{myPendingDocs.length === 1 ? '' : 's'} waiting for your signature
                </div>
                <div className="text-xs text-muted-foreground">
                  Open and review your assigned agreements to sign them online.
                </div>
              </div>
            </div>
            <Button size="sm" onClick={() => setScopeTab('pending')}>
              View Pending ({myPendingDocs.length})
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">Total Documents</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">{data.stats.total}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">Pending Signatures</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">{data.stats.pendingSignatures}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">Completed</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold text-emerald-600">{data.stats.completed}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">Overdue</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold text-destructive">{data.stats.overdue}</CardContent>
        </Card>
      </div>

      <Tabs defaultValue="documents">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="documents">Documents</TabsTrigger>
            {canManage ? <TabsTrigger value="templates">Templates</TabsTrigger> : null}
            {canManage ? <TabsTrigger value="onboarding">Onboarding</TabsTrigger> : null}
          </TabsList>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="size-3.5" />
              Export CSV
            </Button>
            {canManage ? (
              <>
                <Button variant="outline" size="sm" onClick={() => openWizard('upload')}>
                  <UploadCloud className="size-3.5" />
                  Upload PDF / DOCX
                </Button>
                <Button size="sm" onClick={() => openWizard('internal')}>
                  <Plus className="size-3.5" />
                  Write Agreement
                </Button>
              </>
            ) : null}
          </div>
        </div>

        <TabsContent value="documents" className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'mine', 'pending', 'completed'] as const).map((tab) => (
              <Button
                key={tab}
                size="sm"
                variant={scopeTab === tab ? 'default' : 'outline'}
                onClick={() => setScopeTab(tab)}
              >
                {tab === 'all'
                  ? 'All Visible'
                  : tab === 'mine'
                    ? 'My Documents'
                    : tab === 'pending'
                      ? 'Needs My Signature'
                      : 'Completed'}
              </Button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="relative">
              <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or ref..."
                className="pl-8"
              />
            </div>
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="">All Categories</option>
              {DOCUMENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {DOCUMENT_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              {DOCUMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {DOCUMENT_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
            >
              <option value="">All Departments</option>
              {data.departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={FileSignature}
              title="No documents yet"
              description={
                canManage
                  ? 'Click "Write Agreement" or "Upload PDF / DOCX" to send your first document.'
                  : 'Documents assigned to you will appear here.'
              }
            />
          ) : (
            <div className="space-y-3">
              {filtered.map((d) => (
                <Link key={d.id} href={`/documents/${d.id}`} className="block">
                  <Card className="transition-colors hover:border-primary/40">
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-muted-foreground">
                            {d.referenceNumber}
                          </span>
                          <Badge variant="secondary">
                            {DOCUMENT_CATEGORY_LABELS[d.category as DocumentCategory] ?? d.category}
                          </Badge>
                          <Badge variant={d.status === 'completed' ? 'default' : 'outline'}>
                            {DOCUMENT_STATUS_LABELS[d.status as DocumentStatus] ?? d.status}
                          </Badge>
                        </div>
                        <div className="font-semibold">{d.title}</div>
                      </div>

                      <div className="text-right text-xs text-muted-foreground">
                        <div>
                          Signed: {d.signedCount} of {d.signatoryCount}
                        </div>
                        {d.dueAt ? (
                          <div suppressHydrationWarning>
                            Due {new Date(d.dueAt).toLocaleDateString()}
                          </div>
                        ) : null}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </TabsContent>

        {canManage ? (
          <TabsContent value="templates" className="mt-4 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Create Reusable Template</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateTemplate} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Template Name</Label>
                      <Input
                        value={tplTitle}
                        onChange={(e) => setTplTitle(e.target.value)}
                        placeholder="e.g., Standard Employee NDA"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Category</Label>
                      <select
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                        value={tplCategory}
                        onChange={(e) => setTplCategory(e.target.value as DocumentCategory)}
                      >
                        {DOCUMENT_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {DOCUMENT_CATEGORY_LABELS[c]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">Insert placeholder:</span>
                    {TEMPLATE_PLACEHOLDERS.map((ph) => (
                      <Button
                        key={ph}
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => setTplContent((prev) => `${prev} ${ph}`)}
                      >
                        {ph}
                      </Button>
                    ))}
                  </div>
                  <textarea
                    className="min-h-[140px] w-full rounded-md border border-input bg-background p-3 text-sm"
                    value={tplContent}
                    onChange={(e) => setTplContent(e.target.value)}
                    required
                  />
                  <Button type="submit" disabled={isPending}>
                    Save Template
                  </Button>
                </form>
              </CardContent>
            </Card>

            <div className="grid gap-4 sm:grid-cols-2">
              {data.templates.map((t) => (
                <Card key={t.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">{t.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs text-muted-foreground">
                    <Badge variant="secondary">
                      {DOCUMENT_CATEGORY_LABELS[t.category as DocumentCategory] ?? t.category}
                    </Badge>
                    <p className="line-clamp-3 whitespace-pre-wrap">{t.contentMarkdown}</p>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        applyTemplate(t.id);
                        openWizard('internal');
                      }}
                    >
                      Use This Template
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        ) : null}

        {canManage ? (
          <TabsContent value="onboarding" className="mt-4 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="size-4 text-primary" />
                  Automatic Onboarding Agreements
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateRule} className="grid gap-3 sm:grid-cols-4">
                  <select
                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                    value={ruleTemplateId}
                    onChange={(e) => setRuleTemplateId(e.target.value)}
                    required
                  >
                    <option value="">Choose Template...</option>
                    {data.templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                  <Input
                    value={ruleTitle}
                    onChange={(e) => setRuleTitle(e.target.value)}
                    placeholder="Package name (e.g. New Hire NDA)"
                    required
                  />
                  <Input
                    type="number"
                    min={1}
                    max={90}
                    value={ruleDueDays}
                    onChange={(e) => setRuleDueDays(Number(e.target.value))}
                    placeholder="Due in days"
                  />
                  <Button type="submit" disabled={isPending || !ruleTemplateId}>
                    Save Rule
                  </Button>
                </form>
              </CardContent>
            </Card>

            <div className="space-y-2">
              {data.onboardingRules.map((r) => (
                <Card key={r.id}>
                  <CardContent className="flex items-center justify-between py-3 text-sm">
                    <div>
                      <span className="font-medium">{r.title}</span>
                      <span className="ml-2 text-xs text-muted-foreground">
                        Template: {r.templateTitle} · Due in {r.dueDays} days
                      </span>
                    </div>
                    <Badge variant={r.isActive ? 'default' : 'secondary'}>
                      {r.isActive ? 'Active' : 'Paused'}
                    </Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        ) : null}
      </Tabs>

      {/* Clean 3-Step Guided Wizard */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {step === 1
                ? 'Step 1 of 3 — Prepare Document'
                : step === 2
                  ? 'Step 2 of 3 — Choose Who Signs'
                  : 'Step 3 of 3 — Place Signature Boxes & Send'}
            </DialogTitle>
          </DialogHeader>

          <div className="flex gap-2">
            {([1, 2, 3] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setStep(n)}
                className={`flex-1 rounded-full py-1 text-xs font-medium transition-colors ${
                  step === n
                    ? 'bg-primary text-primary-foreground'
                    : step > n
                      ? 'bg-primary/20 text-primary'
                      : 'bg-muted text-muted-foreground'
                }`}
              >
                {n === 1 ? '1. Document' : n === 2 ? '2. Signers' : '3. Placement & Send'}
              </button>
            ))}
          </div>

          {step === 1 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPrepMethod('internal')}
                  className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                    prepMethod === 'internal'
                      ? 'border-primary bg-primary/5'
                      : 'hover:bg-muted/40'
                  }`}
                >
                  <FilePlus2 className="size-5 shrink-0 text-primary" />
                  <div>
                    <div className="text-sm font-semibold">Write Agreement</div>
                    <div className="text-xs text-muted-foreground">
                      Rich-text editor & templates
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPrepMethod('upload')}
                  className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                    prepMethod === 'upload'
                      ? 'border-primary bg-primary/5'
                      : 'hover:bg-muted/40'
                  }`}
                >
                  <UploadCloud className="size-5 shrink-0 text-primary" />
                  <div>
                    <div className="text-sm font-semibold">Upload PDF or DOCX</div>
                    <div className="text-xs text-muted-foreground">
                      Drag & drop an existing file
                    </div>
                  </div>
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Document Title</Label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Employment Agreement — Abebe"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Category</Label>
                  <select
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                  >
                    {DOCUMENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {DOCUMENT_CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Department (optional)</Label>
                  <Input
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g., Engineering"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Signing Deadline (optional)</Label>
                  <Input type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label>Short Note for Signers (optional)</Label>
                  <Input
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g., Please review and sign by Friday."
                  />
                </div>
              </div>

              {prepMethod === 'internal' ? (
                <div className="space-y-2">
                  {data.templates.length > 0 ? (
                    <div className="space-y-1">
                      <Label className="text-xs">Start from a Template (optional)</Label>
                      <select
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                        value={templateId}
                        onChange={(e) => applyTemplate(e.target.value)}
                      >
                        <option value="">Blank document</option>
                        {data.templates.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}
                  <Label className="text-xs">Agreement Content</Label>
                  <div className="rounded-lg border">
                    <RichTextEditor
                      value={richDoc}
                      onChange={setRichDoc}
                      placeholder="Write or paste the agreement text here..."
                      minHeightClass="min-h-44"
                    />
                  </div>
                </div>
              ) : (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    const f = e.dataTransfer.files?.[0];
                    if (f) setUploadFile(f);
                  }}
                  className={`rounded-xl border-2 border-dashed p-6 text-center text-sm ${
                    dragActive ? 'border-primary bg-primary/5' : 'border-border'
                  }`}
                >
                  <FileText className="mx-auto mb-2 size-7 text-muted-foreground" />
                  <p className="mb-3 font-medium">Drag & drop a PDF or DOCX file here</p>
                  <Input
                    type="file"
                    accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                  />
                  {uploadFile ? (
                    <div className="mt-3 flex items-center justify-center gap-2">
                      <span className="text-xs font-medium text-primary">
                        Ready: {uploadFile.name} ({Math.round(uploadFile.size / 1024)} KB)
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setUploadFile(null)}
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                        Remove
                      </Button>
                    </div>
                  ) : null}
                </div>
              )}

              <div className="flex justify-end">
                <Button type="button" onClick={() => setStep(2)}>
                  Next: Choose Signers
                  <ArrowRight className="size-4" />
                </Button>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="flex items-center gap-1.5 text-sm font-semibold">
                  <Users className="size-4 text-primary" />
                  Select Employees & Signers
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => assignWholeDepartment('')}
                  >
                    Select All ({data.members.length})
                  </Button>
                  {data.departments.map((d) => (
                    <Button
                      key={d}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => assignWholeDepartment(d)}
                    >
                      All {d}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="max-h-52 space-y-1.5 overflow-y-auto rounded-lg border p-2">
                {data.members.map((m) => {
                  const selected = signatories.some((s) => s.userId === m.userId);
                  return (
                    <button
                      key={m.userId}
                      type="button"
                      onClick={() => toggleSignatory(m)}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                        selected ? 'bg-primary/10 text-foreground' : 'hover:bg-muted/50'
                      }`}
                    >
                      <div>
                        <span className="font-medium">{m.fullName}</span>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {m.jobTitle || m.role}
                          {m.department ? ` · ${m.department}` : ''}
                        </span>
                      </div>
                      {selected ? <Check className="size-4 text-primary" /> : null}
                    </button>
                  );
                })}
              </div>

              {signatories.length > 0 ? (
                <div className="space-y-2 rounded-lg border p-3">
                  <Label className="text-xs font-semibold">
                    Signing Order & Roles ({signatories.length} selected)
                  </Label>
                  {signatories.map((s, idx) => {
                    const member = data.members.find((m) => m.userId === s.userId);
                    return (
                      <div key={s.userId} className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="w-6 text-center font-semibold">#{s.signingOrder}</span>
                        <span className="min-w-32 flex-1 font-medium">
                          {member?.fullName ?? 'Member'}
                        </span>
                        <select
                          className="h-8 rounded border px-2"
                          value={s.signatoryRole}
                          onChange={(e) =>
                            setSignatories((prev) =>
                              prev.map((row, i) =>
                                i === idx
                                  ? { ...row, signatoryRole: e.target.value as SignatoryRole }
                                  : row,
                              ),
                            )
                          }
                        >
                          {SIGNATORY_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {SIGNATORY_ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                        <Input
                          type="number"
                          min={1}
                          max={20}
                          className="h-8 w-16 text-xs"
                          value={s.signingOrder}
                          onChange={(e) =>
                            setSignatories((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, signingOrder: Number(e.target.value) } : row,
                              ),
                            )
                          }
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setSignatories((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          <Trash2 className="size-3.5 text-destructive" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              <div className="flex flex-wrap gap-4 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={signingOrderEnforced}
                    onChange={(e) => setSigningOrderEnforced(e.target.checked)}
                  />
                  Require signers to sign in order (#1 → #2 → ...)
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={requiresAcknowledgment}
                    onChange={(e) => setRequiresAcknowledgment(e.target.checked)}
                  />
                  Allow quick &ldquo;Acknowledge&rdquo; button
                </label>
              </div>

              <div className="flex justify-between">
                <Button type="button" variant="outline" onClick={() => setStep(1)}>
                  <ArrowLeft className="size-4" />
                  Back
                </Button>
                <Button type="button" onClick={() => void goToPlacementStep()}>
                  Next: Place Signatures
                  <ArrowRight className="size-4" />
                </Button>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-12">
                {/* Left Sidebar: Field Palette */}
                <div className="space-y-3 lg:col-span-4">
                  <div className="space-y-2.5 rounded-xl border bg-muted/20 p-3">
                    <div className="text-xs font-semibold">Add Fillable Fields</div>
                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground">
                        Assign new field to:
                      </Label>
                      <select
                        className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                        value={newFieldRole}
                        onChange={(e) => setNewFieldRole(e.target.value as SignatoryRole)}
                      >
                        {SIGNATORY_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {SIGNATORY_ROLE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="justify-start border-sky-500/40 text-xs hover:bg-sky-500/10"
                        onClick={() => addField('name')}
                      >
                        + Full Name
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="justify-start border-primary/40 text-xs hover:bg-primary/10"
                        onClick={() => addField('signature')}
                      >
                        + Signature
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="justify-start border-emerald-500/40 text-xs hover:bg-emerald-500/10"
                        onClick={() => addField('date')}
                      >
                        + Date
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="justify-start border-amber-500/40 text-xs hover:bg-amber-500/10"
                        onClick={() => addField('initials')}
                      >
                        + Initials
                      </Button>
                    </div>
                    <p className="text-[11px] leading-snug text-muted-foreground">
                      Tip: Click a box in the list, click anywhere on the page to place it, or drag its corner to resize. Signers can type their full name as their signature.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold">
                      Placed Fields ({fields.length}) — Page {previewPage}
                    </div>
                    {fields.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No fields placed. An Electronic Signature Certificate page will be appended automatically.
                      </p>
                    ) : (
                      <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                        {fields.map((f, idx) => (
                          <div
                            key={idx}
                            onClick={() => {
                              setActiveFieldIdx(idx);
                              setPreviewPage(f.pageNumber);
                            }}
                            className={`space-y-1.5 rounded-lg border p-2 text-xs ${
                              activeFieldIdx === idx
                                ? 'border-primary bg-primary/10'
                                : 'bg-background'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <select
                                className="h-6 flex-1 rounded border bg-background px-1 text-[11px]"
                                value={f.signatoryRole}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  setFields((prev) =>
                                    prev.map((row, i) =>
                                      i === idx
                                        ? { ...row, signatoryRole: e.target.value as SignatoryRole }
                                        : row,
                                    ),
                                  )
                                }
                              >
                                {SIGNATORY_ROLES.map((r) => (
                                  <option key={r} value={r}>
                                    {SIGNATORY_ROLE_LABELS[r]}
                                  </option>
                                ))}
                              </select>
                              <select
                                className="h-6 rounded border bg-background px-1 text-[11px]"
                                value={f.fieldType}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  setFields((prev) =>
                                    prev.map((row, i) =>
                                      i === idx
                                        ? { ...row, fieldType: e.target.value as SignatureFieldType }
                                        : row,
                                    ),
                                  )
                                }
                              >
                                {SIGNATURE_FIELD_TYPES.map((ft) => (
                                  <option key={ft} value={ft}>
                                    {SIGNATURE_FIELD_TYPE_LABELS[ft]}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setFields((prev) => prev.filter((_, i) => i !== idx));
                                  setActiveFieldIdx(0);
                                }}
                                title="Remove field"
                                className="rounded p-1 text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                              <span className="truncate">
                                Page {f.pageNumber} · {Math.round(f.widthPct)}%×{Math.round(f.heightPct)}%
                              </span>
                              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                <span>P</span>
                                <Input
                                  type="number"
                                  min={1}
                                  max={200}
                                  value={f.pageNumber}
                                  onChange={(e) => {
                                    const nextPage = Math.max(1, Number(e.target.value) || 1);
                                    setFields((prev) =>
                                      prev.map((row, i) =>
                                        i === idx ? { ...row, pageNumber: nextPage } : row,
                                      ),
                                    );
                                    setPreviewPage(nextPage);
                                  }}
                                  className="h-6 w-12 px-1 text-center text-[11px]"
                                  title="Page number"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Canvas: Real Document Review + Interactive Placement */}
                <div className="space-y-2 lg:col-span-8">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                        disabled={previewPage <= 1}
                        onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                      >
                        Prev Page
                      </Button>
                      <span className="px-1 font-medium">Page {previewPage}</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                        onClick={() => setPreviewPage((p) => p + 1)}
                      >
                        Next Page
                      </Button>
                    </div>
                    {prepMethod === 'upload' && previewPdfUrl ? (
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant={previewMode === 'place' ? 'default' : 'outline'}
                          className="h-7 text-xs"
                          onClick={() => setPreviewMode('place')}
                        >
                          Place Boxes
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={previewMode === 'scroll' ? 'default' : 'outline'}
                          className="h-7 text-xs"
                          onClick={() => setPreviewMode('scroll')}
                        >
                          Scroll / Read Document
                        </Button>
                      </div>
                    ) : null}
                  </div>
                  <div
                    ref={canvasRef}
                    onClick={previewMode === 'place' ? handleCanvasClick : undefined}
                    onPointerMove={(e) => {
                      if (previewMode !== 'place') return;
                      if (resizeBoxRef.current !== null) {
                        resizeBoxToClientPoint(e.clientX, e.clientY);
                      } else if (dragBoxIdxRef.current !== null) {
                        moveBoxToClientPoint(dragBoxIdxRef.current, e.clientX, e.clientY);
                      }
                    }}
                    onPointerUp={() => {
                      dragBoxIdxRef.current = null;
                      resizeBoxRef.current = null;
                    }}
                    onPointerLeave={() => {
                      dragBoxIdxRef.current = null;
                      resizeBoxRef.current = null;
                    }}
                    className={`relative mx-auto aspect-[1/1.41] max-h-[68vh] w-full max-w-[520px] overflow-hidden rounded-xl border bg-white text-slate-900 shadow-sm ${
                      previewMode === 'place' ? 'cursor-crosshair' : 'cursor-default'
                    }`}
                  >
                    {prepMethod === 'upload' ? (
                      previewLoading ? (
                        <div className="flex h-full items-center justify-center text-sm text-slate-500">
                          Rendering document preview...
                        </div>
                      ) : previewPdfUrl ? (
                        <iframe
                          key={`${previewPdfUrl}-${previewPage}`}
                          src={`${previewPdfUrl}#page=${previewPage}&toolbar=0&navpanes=0&view=Fit`}
                          title="Document preview"
                          className={`h-full w-full border-0 ${
                            previewMode === 'place' ? 'pointer-events-none' : 'pointer-events-auto'
                          }`}
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center p-6 text-sm text-slate-500">
                          Upload a PDF or DOCX in Step 1 to preview it here.
                        </div>
                      )
                    ) : (
                      <div className="h-full overflow-y-auto p-8 text-sm leading-relaxed text-slate-800">
                        <div className="mb-4 border-b pb-3">
                          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            {DOCUMENT_CATEGORY_LABELS[category]}
                          </div>
                          <h3 className="text-lg font-bold text-slate-900">
                            {title || 'Untitled Agreement'}
                          </h3>
                        </div>
                        <div className="whitespace-pre-wrap">
                          {extractPlainTextFromTipTap(richDoc) || 'No content entered.'}
                        </div>
                      </div>
                    )}

                    {/* Interactive Draggable & Resizable Field Boxes (current page) */}
                    {previewMode === 'place' &&
                      fields.map((f, idx) => {
                        if (f.pageNumber !== previewPage) return null;
                        const colorClass =
                          f.fieldType === 'name'
                            ? 'border-sky-600 bg-sky-500/15 text-sky-900'
                            : f.fieldType === 'date'
                              ? 'border-emerald-600 bg-emerald-500/15 text-emerald-900'
                              : f.fieldType === 'initials'
                                ? 'border-amber-600 bg-amber-500/15 text-amber-900'
                                : 'border-primary bg-primary/15 text-primary';
                        return (
                          <div
                            key={idx}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setActiveFieldIdx(idx);
                              dragBoxIdxRef.current = idx;
                            }}
                            style={{
                              left: `${f.xPct}%`,
                              top: `${f.yPct}%`,
                              width: `${f.widthPct}%`,
                              height: `${f.heightPct}%`,
                            }}
                            className={`absolute flex cursor-grab items-center justify-center rounded-md border-2 px-1.5 text-center text-[10px] font-semibold shadow-sm select-none active:cursor-grabbing ${colorClass} ${
                              activeFieldIdx === idx ? 'ring-2 ring-primary/40' : ''
                            }`}
                          >
                            <span className="truncate">
                              {SIGNATORY_ROLE_LABELS[f.signatoryRole]} ·{' '}
                              {SIGNATURE_FIELD_TYPE_LABELS[f.fieldType]}
                            </span>
                            <span
                              title="Drag to resize"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                setActiveFieldIdx(idx);
                                resizeBoxRef.current = {
                                  idx,
                                  startX: e.clientX,
                                  startY: e.clientY,
                                  startW: f.widthPct,
                                  startH: f.heightPct,
                                };
                              }}
                              className="absolute right-0 bottom-0 size-2.5 cursor-nwse-resize rounded-tl bg-slate-700/70"
                            />
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>

              <div className="flex justify-between">
                <Button type="button" variant="outline" onClick={() => setStep(2)}>
                  <ArrowLeft className="size-4" />
                  Back
                </Button>
                <Button type="button" disabled={isPending} onClick={handleSubmitWizard}>
                  <Check className="size-4" />
                  {isPending ? 'Creating & Sending...' : 'Send Document'}
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
