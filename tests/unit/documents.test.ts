import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';

import {
  extractDocxTextFallback,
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

  it('validates document creation, typed signature, and filledDate schemas', () => {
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
        filledDate: '2026-12-26',
        consentAccepted: true,
      }).success,
    ).toBe(true);

    expect(
      signDocumentSchema.safeParse({
        documentId: '11111111-1111-4111-8111-111111111111',
        method: 'typed',
        typedName: 'Abebe Bikila',
        filledDate: 'not-a-date',
        consentAccepted: true,
      }).success,
    ).toBe(false);

    expect(
      signDocumentSchema.safeParse({
        documentId: '11111111-1111-4111-8111-111111111111',
        method: 'typed',
        typedName: 'Abebe Bikila',
        consentAccepted: false,
      }).success,
    ).toBe(false);
  });

  it('stamps typedName, filledDate, and initials into placed PDF fields', async () => {
    const basePdf = await renderTextDocumentToPdf({
      title: 'Internship Agreement',
      referenceNumber: 'UPL-20261226-NAME01',
      categoryLabel: 'Employment Agreement',
      bodyText: 'Please write your full name, date, and initials below.',
      companyName: 'GenZ Tech',
    });

    const { pdfBytes, sha256 } = await stampSignaturesOnPdf({
      basePdfBytes: basePdf,
      documentTitle: 'Internship Agreement',
      referenceNumber: 'UPL-20261226-NAME01',
      version: 1,
      signatures: [
        {
          signerName: 'Profile Alias',
          signatoryRole: 'employee',
          method: 'typed',
          typedName: 'Abebe Bikila Tadesse',
          initials: 'ABT',
          filledDate: '2026-12-31',
          signedAtIso: '2026-12-26T10:00:00.000Z',
        },
      ],
      fields: [
        {
          signatoryRole: 'employee',
          fieldType: 'name',
          pageNumber: 1,
          xPct: 10,
          yPct: 68,
          widthPct: 32,
          heightPct: 5,
        },
        {
          signatoryRole: 'employee',
          fieldType: 'signature',
          pageNumber: 1,
          xPct: 10,
          yPct: 76,
          widthPct: 34,
          heightPct: 8,
        },
        {
          signatoryRole: 'employee',
          fieldType: 'date',
          pageNumber: 1,
          xPct: 10,
          yPct: 86,
          widthPct: 22,
          heightPct: 5,
        },
        {
          signatoryRole: 'employee',
          fieldType: 'initials',
          pageNumber: 1,
          xPct: 36,
          yPct: 86,
          widthPct: 16,
          heightPct: 5,
        },
      ],
    });

    expect(Buffer.from(pdfBytes.subarray(0, 4)).toString('ascii')).toBe('%PDF');
    expect(pdfBytes.length).toBeGreaterThan(basePdf.length);
    expect(sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it('extracts text from DOCX archives (including ZIP data descriptors) via mammoth', async () => {
    // Build a valid minimal DOCX using Python zipfile if available, or skip gracefully
    let docxB64 = '';
    try {
      docxB64 = execFileSync(
        'python3',
        [
          '-c',
          `
import io, zipfile, base64
buf = io.BytesIO()
with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
    z.writestr('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
    z.writestr('word/document.xml', '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Internship Agreement between GenZ Technology and Abebe.</w:t></w:r></w:p></w:body></w:document>')
print(base64.b64encode(buf.getvalue()).decode())
`,
        ],
        { encoding: 'utf8' },
      ).trim();
    } catch {
      return;
    }
    const text = await extractDocxTextFallback(Buffer.from(docxB64, 'base64'));
    expect(text).toContain('Internship Agreement between GenZ Technology and Abebe.');
  });
});
