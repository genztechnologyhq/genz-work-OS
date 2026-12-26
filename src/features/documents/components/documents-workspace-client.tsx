'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Download,
  FilePlus2,
  FileSignature,
  FileText,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';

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
  SIGNATORY_ROLE_LABELS,
  SIGNATORY_ROLES,
  SIGNATURE_FIELD_TYPES,
  TEMPLATE_PLACEHOLDERS,
  type DocumentCategory,
  type DocumentStatus,
  type SignatureFieldInput,
  type SignatoryRole,
} from '@/features/documents/schemas';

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

  const [createOpen, setCreateOpen] = useState(false);
  const [prepMethod, setPrepMethod] = useState<'internal' | 'upload'>('internal');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Shared document form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('employment_agreement');
  const [department, setDepartment] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [bodyText, setBodyText] = useState(
    'EMPLOYMENT AGREEMENT\n\nThis agreement is entered into between {{company_name}} and {{employee_name}} ({{job_title}}, {{department}}) effective {{agreement_date}}.',
  );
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
      xPct: 12,
      yPct: 76,
      widthPct: 32,
      heightPct: 8,
      label: 'Employee Signature',
    },
  ]);

  // Template form
  const [tplTitle, setTplTitle] = useState('');
  const [tplCategory, setTplCategory] = useState<DocumentCategory>('nda');
  const [tplContent, setTplContent] = useState(
    'NON-DISCLOSURE AGREEMENT\n\nEmployee: {{employee_name}}\nRole: {{job_title}}\nCompany: {{company_name}}\nDate: {{agreement_date}}',
  );

  // Onboarding rule form
  const [ruleTemplateId, setRuleTemplateId] = useState(data.templates[0]?.id ?? '');
  const [ruleTitle, setRuleTitle] = useState('');
  const [ruleDueDays, setRuleDueDays] = useState(7);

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

  function applyTemplate(id: string) {
    setTemplateId(id);
    const tpl = data.templates.find((t) => t.id === id);
    if (tpl) {
      setTitle(tpl.title);
      setCategory(tpl.category as DocumentCategory);
      setBodyText(tpl.contentMarkdown);
    }
  }

  function addSignatoryRow() {
    const firstMember = data.members[0];
    if (!firstMember) return;
    setSignatories((prev) => [
      ...prev,
      {
        userId: firstMember.userId,
        signatoryRole: 'employee',
        signingOrder: prev.length + 1,
        isRequired: true,
        requiresApproval: false,
      },
    ]);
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
  }

  function handleCreateDocument(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    startTransition(async () => {
      if (prepMethod === 'internal') {
        const res = await createInternalDocumentAction({
          title,
          description: description || null,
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
          setError(res.error.message);
          return;
        }
        setCreateOpen(false);
        setNotice('Document created and sent for signing.');
        router.push(`/documents/${res.data.id}`);
        return;
      }

      if (!uploadFile) {
        setError('Please select or drop a PDF or DOCX file.');
        return;
      }

      const fd = new FormData();
      fd.set('file', uploadFile);
      fd.set('title', title || uploadFile.name.replace(/\.[^.]+$/, ''));
      fd.set('category', category);
      if (description) fd.set('description', description);
      if (department) fd.set('department', department);
      if (dueAt) fd.set('dueAt', new Date(dueAt).toISOString());
      fd.set('signatoriesJson', JSON.stringify(signatories));
      fd.set('fieldsJson', JSON.stringify(fields));

      const res = await uploadExternalDocumentAction(fd);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setCreateOpen(false);
      setNotice('Document uploaded and prepared for signing.');
      router.push(`/documents/${res.data.id}`);
    });
  }

  function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createTemplateAction({
        title: tplTitle,
        category: tplCategory,
        contentMarkdown: tplContent,
      });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setTplTitle('');
      setNotice('Template saved.');
      router.refresh();
    });
  }

  function handleCreateRule(e: React.FormEvent) {
    e.preventDefault();
    if (!ruleTemplateId) return;
    setError(null);
    startTransition(async () => {
      const res = await createOnboardingRuleAction({
        templateId: ruleTemplateId,
        title: ruleTitle,
        dueDays: ruleDueDays,
        requiresCompanyRep: false,
      });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setRuleTitle('');
      setNotice('Onboarding automation rule created.');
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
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
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">Awaiting Approval</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">{data.stats.pendingApproval}</CardContent>
        </Card>
      </div>

      <Tabs defaultValue="documents">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="documents">Documents</TabsTrigger>
            {canManage ? <TabsTrigger value="templates">Templates</TabsTrigger> : null}
            {canManage ? <TabsTrigger value="onboarding">Onboarding Automation</TabsTrigger> : null}
          </TabsList>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="size-3.5" />
              Export CSV
            </Button>
            {canManage ? (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="size-3.5" />
                New Agreement / Upload
              </Button>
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
                      ? 'Pending My Signature'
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
              title="No documents found"
              description="Documents assigned to you or matching your filters will appear here."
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
                          <Badge variant="outline">
                            {d.sourceType === 'upload' ? 'Uploaded' : 'Internal'} · v{d.currentVersion}
                          </Badge>
                        </div>
                        <div className="font-semibold">{d.title}</div>
                      </div>

                      <div className="text-right text-xs text-muted-foreground">
                        <div>
                          Signatures: {d.signedCount}/{d.signatoryCount}
                        </div>
                        {d.dueAt ? <div>Due {new Date(d.dueAt).toLocaleDateString()}</div> : null}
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
                      <Label>Template Title</Label>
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
                  <div className="flex flex-wrap gap-1.5">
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
                        setPrepMethod('internal');
                        applyTemplate(t.id);
                        setCreateOpen(true);
                      }}
                    >
                      Use Template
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
                  New Employee Onboarding Automation
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateRule} className="grid gap-4 sm:grid-cols-4">
                  <select
                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                    value={ruleTemplateId}
                    onChange={(e) => setRuleTemplateId(e.target.value)}
                    required
                  >
                    <option value="">Select Template</option>
                    {data.templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                  <Input
                    value={ruleTitle}
                    onChange={(e) => setRuleTitle(e.target.value)}
                    placeholder="Onboarding package title"
                    required
                  />
                  <Input
                    type="number"
                    min={1}
                    max={90}
                    value={ruleDueDays}
                    onChange={(e) => setRuleDueDays(Number(e.target.value))}
                  />
                  <Button type="submit" disabled={isPending || !ruleTemplateId}>
                    Add Rule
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

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Prepare & Assign Document</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateDocument} className="space-y-5">
            <div className="flex gap-2">
              <Button
                type="button"
                variant={prepMethod === 'internal' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setPrepMethod('internal')}
              >
                <FilePlus2 className="size-3.5" />
                Method 1: Internal Editor / Template
              </Button>
              <Button
                type="button"
                variant={prepMethod === 'upload' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setPrepMethod('upload')}
              >
                <UploadCloud className="size-3.5" />
                Method 2: Upload PDF / DOCX
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Title</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Agreement title"
                  required={prepMethod === 'internal'}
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
                <Label>Signing Deadline</Label>
                <Input type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Description (optional)</Label>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief summary or instructions for signatories"
                />
              </div>
            </div>

            {prepMethod === 'internal' ? (
              <div className="space-y-2">
                {data.templates.length > 0 ? (
                  <select
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={templateId}
                    onChange={(e) => applyTemplate(e.target.value)}
                  >
                    <option value="">Start from blank or choose template...</option>
                    {data.templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                ) : null}
                <textarea
                  className="min-h-[160px] w-full rounded-md border border-input bg-background p-3 text-sm"
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  required
                />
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
                className={`rounded-lg border-2 border-dashed p-6 text-center text-sm ${
                  dragActive ? 'border-primary bg-primary/5' : 'border-border'
                }`}
              >
                <FileText className="mx-auto mb-2 size-6 text-muted-foreground" />
                <p className="mb-2">Drag & drop a PDF or DOCX here, or select a file</p>
                <Input
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                />
                {uploadFile ? (
                  <p className="mt-2 text-xs font-medium text-primary">
                    Selected: {uploadFile.name} ({Math.round(uploadFile.size / 1024)} KB)
                  </p>
                ) : null}
              </div>
            )}

            <div className="space-y-2 rounded-lg border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-xs font-semibold">Signatories & Signing Order</Label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => assignWholeDepartment(department)}
                  >
                    Assign All {department || 'Team'}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={addSignatoryRow}>
                    Add Signatory
                  </Button>
                </div>
              </div>
              {signatories.map((s, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-4">
                  <select
                    className="h-8 rounded border px-2 text-xs"
                    value={s.userId}
                    onChange={(e) =>
                      setSignatories((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, userId: e.target.value } : row)),
                      )
                    }
                  >
                    {data.members.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.fullName}
                      </option>
                    ))}
                  </select>
                  <select
                    className="h-8 rounded border px-2 text-xs"
                    value={s.signatoryRole}
                    onChange={(e) =>
                      setSignatories((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, signatoryRole: e.target.value as SignatoryRole } : row,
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
                    className="h-8 text-xs"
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
                    onClick={() => setSignatories((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="size-3.5 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="space-y-2 rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">Signature Field Placements (%)</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setFields((prev) => [
                      ...prev,
                      {
                        signatoryRole: 'company_rep',
                        fieldType: 'signature',
                        pageNumber: 1,
                        xPct: 55,
                        yPct: 76,
                        widthPct: 32,
                        heightPct: 8,
                        label: 'Company Rep',
                      },
                    ])
                  }
                >
                  Add Field
                </Button>
              </div>
              {fields.map((f, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-5">
                  <select
                    className="h-8 rounded border px-2 text-xs"
                    value={f.signatoryRole}
                    onChange={(e) =>
                      setFields((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, signatoryRole: e.target.value as SignatoryRole } : row,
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
                    className="h-8 rounded border px-2 text-xs"
                    value={f.fieldType}
                    onChange={(e) =>
                      setFields((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? {
                                ...row,
                                fieldType: e.target.value as (typeof SIGNATURE_FIELD_TYPES)[number],
                              }
                            : row,
                        ),
                      )
                    }
                  >
                    {SIGNATURE_FIELD_TYPES.map((ft) => (
                      <option key={ft} value={ft}>
                        {ft}
                      </option>
                    ))}
                  </select>
                  <Input
                    type="number"
                    min={1}
                    className="h-8 text-xs"
                    value={f.pageNumber}
                    onChange={(e) =>
                      setFields((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, pageNumber: Number(e.target.value) } : row,
                        ),
                      )
                    }
                    placeholder="Page"
                  />
                  <Input
                    type="number"
                    min={0}
                    max={95}
                    className="h-8 text-xs"
                    value={f.xPct}
                    onChange={(e) =>
                      setFields((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, xPct: Number(e.target.value) } : row,
                        ),
                      )
                    }
                    placeholder="X %"
                  />
                  <Input
                    type="number"
                    min={0}
                    max={95}
                    className="h-8 text-xs"
                    value={f.yPct}
                    onChange={(e) =>
                      setFields((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, yPct: Number(e.target.value) } : row,
                        ),
                      )
                    }
                    placeholder="Y %"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={signingOrderEnforced}
                  onChange={(e) => setSigningOrderEnforced(e.target.checked)}
                />
                Enforce sequential signing order
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={requiresAcknowledgment}
                  onChange={(e) => setRequiresAcknowledgment(e.target.checked)}
                />
                Allow acknowledgment-only signing
              </label>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? 'Preparing PDF...' : 'Create & Send'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
