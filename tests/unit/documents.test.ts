import { describe, expect, it } from 'vitest';

import {
  renderTextDocumentToPdf,
  resolveTemplatePlaceholders,
  stampSignaturesOnPdf,
} from '@/features/documents/pdf';
import {
  createInternalDocumentSchema,
  signDocumentSchema,
} from '@/features/documents/schemas';
import {
  canApproveDocuments,
  canDeleteDocuments,
  canManageDocuments,
} from '@/lib/auth/permissions';

describe('Documents & E-Signature Module', () => {
  it('enforces role-based permissions for document management, approval, and deletion', () => {
    expect(canManageDocuments({ role: 'founder_admin', status: 'active' })).toBe(true);
    expect(canManageDocuments({ role: 'product_manager', status: 'active' })).toBe(true);
    expect(canManageDocuments({ role: 'project_lead', status: 'active' })).toBe(false);
    expect(canManageDocuments({ role: 'developer', status: 'active' })).toBe(false);

    expect(canDeleteDocuments({ role: 'founder_admin', status: 'active' })).toBe(true);
    expect(canDeleteDocuments({ role: 'product_manager', status: 'active' })).toBe(false);

    expect(canApproveDocuments({ role: 'project_lead', status: 'active' })).toBe(true);
    expect(canApproveDocuments({ role: 'intern', status: 'active' })).toBe(false);
  });

  it('resolves dynamic template placeholders cleanly', () => {
    const out = resolveTemplatePlaceholders(
      'Welcome {{employee_name}} as {{job_title}} in {{department}} at {{company_name}}.',
      {
        employee_name: 'Abebe Bikila',
        job_title: 'Backend Engineer',
        department: 'Engineering',
        company_name: 'GenZ Tech',
      },
    );
    expect(out).toBe('Welcome Abebe Bikila as Backend Engineer in Engineering at GenZ Tech.');
  });

  it('generates a standardized PDF and stamps multi-party signatures with SHA-256 hash', async () => {
    const basePdf = await renderTextDocumentToPdf({
      title: 'Employment Agreement',
      referenceNumber: 'DOC-20261226-ABC123',
      categoryLabel: 'Employment Agreement',
      bodyText: '<p>Standard agreement body for <strong>Abebe</strong>.</p>',
      companyName: 'GenZ Tech',
    });
    expect(Buffer.from(basePdf.subarray(0, 4)).toString('ascii')).toBe('%PDF');

    const { pdfBytes, sha256 } = await stampSignaturesOnPdf({
      basePdfBytes: basePdf,
      documentTitle: 'Employment Agreement',
      referenceNumber: 'DOC-20261226-ABC123',
      version: 1,
      signatures: [
        {
          signerName: 'Abebe Bikila',
          signatoryRole: 'employee',
          method: 'typed',
          typedName: 'Abebe Bikila',
          initials: 'AB',
          signedAtIso: '2026-12-26T10:00:00.000Z',
        },
        {
          signerName: 'Founder Admin',
          signatoryRole: 'company_rep',
          method: 'acknowledged',
          typedName: 'Founder Admin',
          initials: 'FA',
          signedAtIso: '2026-12-26T10:05:00.000Z',
        },
      ],
      fields: [
        {
          signatoryRole: 'employee',
          fieldType: 'signature',
          pageNumber: 1,
          xPct: 12,
          yPct: 76,
          widthPct: 32,
          heightPct: 8,
        },
      ],
    });

    expect(Buffer.from(pdfBytes.subarray(0, 4)).toString('ascii')).toBe('%PDF');
    expect(pdfBytes.length).toBeGreaterThan(basePdf.length);
    expect(sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it('validates document creation and signature consent schemas', () => {
    expect(
      createInternalDocumentSchema.safeParse({
        title: 'Employee NDA',
        category: 'nda',
        bodyText: 'Confidentiality terms and obligations for all employees.',
      }).success,
    ).toBe(true);

    expect(
      signDocumentSchema.safeParse({
        documentId: '11111111-1111-4111-8111-111111111111',
        method: 'typed',
        typedName: 'Abebe Bikila',
        consentAccepted: false,
      }).success,
    ).toBe(false);
  });
});
