import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { inflateRawSync } from 'node:zlib';
import mammoth from 'mammoth';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

const execFileAsync = promisify(execFile);

export function computeSha256(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

export function resolveTemplatePlaceholders(
  template: string,
  vars: Record<string, string | null | undefined>,
): string {
  let out = template;
  for (const [key, val] of Object.entries(vars)) {
    const token = key.startsWith('{{') ? key : `{{${key}}}`;
    out = out.split(token).join(val ?? '');
  }
  return out;
}

/**
 * Strips HTML tags from TipTap/rich-text HTML while preserving readable paragraphs,
 * headings, and list items for deterministic PDF generation.
 */
export function htmlOrMarkdownToPlainParagraphs(input: string): string[] {
  const normalized = input
    .replace(/<\/(p|h1|h2|h3|h4|li|tr|div)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\r\n/g, '\n');

  return normalized
    .split('\n')
    .map((line) => line.replace(/[^\x20-\x7E]/g, ' ').trimEnd());
}

function wrapText(text: string, maxChars: number): string[] {
  if (!text.trim()) return [''];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length > maxChars) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function renderTextDocumentToPdf(params: {
  title: string;
  referenceNumber: string;
  categoryLabel: string;
  bodyText: string;
  companyName: string;
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const margin = 52;
  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const drawHeader = () => {
    page.drawText(params.companyName.replace(/[^\x20-\x7E]/g, ' '), {
      x: margin,
      y,
      size: 10,
      font: bold,
      color: rgb(0.35, 0.35, 0.4),
    });
    page.drawText(`Ref: ${params.referenceNumber}`, {
      x: pageWidth - margin - 140,
      y,
      size: 9,
      font,
      color: rgb(0.4, 0.4, 0.45),
    });
    y -= 22;
    page.drawText(params.title.replace(/[^\x20-\x7E]/g, ' '), {
      x: margin,
      y,
      size: 16,
      font: bold,
      color: rgb(0.08, 0.1, 0.14),
    });
    y -= 16;
    page.drawText(`Category: ${params.categoryLabel}`, {
      x: margin,
      y,
      size: 9.5,
      font,
      color: rgb(0.4, 0.4, 0.45),
    });
    y -= 14;
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageWidth - margin, y },
      thickness: 0.75,
      color: rgb(0.82, 0.84, 0.88),
    });
    y -= 20;
  };

  drawHeader();

  const paragraphs = htmlOrMarkdownToPlainParagraphs(params.bodyText);
  for (const para of paragraphs) {
    const wrapped = wrapText(para, 86);
    for (const line of wrapped) {
      if (y < margin + 90) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
      }
      if (line) {
        page.drawText(line, {
          x: margin,
          y,
          size: 10.5,
          font,
          color: rgb(0.12, 0.14, 0.18),
        });
      }
      y -= 15;
    }
  }

  return pdfDoc.save();
}

/**
 * Extracts readable text from a DOCX buffer using `mammoth` (handles Word, Google Docs,
 * LibreOffice, and ZIP data-descriptor entries reliably). Falls back to reading
 * `word/document.xml` directly if mammoth fails.
 */
export async function extractDocxTextFallback(docxBytes: Uint8Array): Promise<string> {
  try {
    const result = await mammoth.extractRawText({ buffer: Buffer.from(docxBytes) });
    const text = result.value?.trim();
    if (text) return text;
  } catch {
    // fall through to lightweight ZIP XML scan
  }

  const buf = Buffer.from(docxBytes);
  let offset = 0;
  while (offset + 30 <= buf.length) {
    const sig = buf.readUInt32LE(offset);
    if (sig !== 0x04034b50) break;
    const compression = buf.readUInt16LE(offset + 8);
    const compSize = buf.readUInt32LE(offset + 18);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const name = buf.toString('utf8', offset + 30, offset + 30 + nameLen);
    const dataStart = offset + 30 + nameLen + extraLen;
    const dataEnd = dataStart + compSize;
    if (compSize === 0 || dataEnd > buf.length) break;

    if (name === 'word/document.xml') {
      const compressed = buf.subarray(dataStart, dataEnd);
      const xml =
        compression === 8
          ? inflateRawSync(compressed).toString('utf8')
          : compression === 0
            ? compressed.toString('utf8')
            : '';
      const parsed = xml
        .replace(/<\/w:p>/g, '\n')
        .replace(/<w:tab\/>/g, '  ')
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .trim();
      if (parsed) return parsed;
    }
    offset = dataEnd;
  }
  return 'Uploaded DOCX document (content preview unavailable; original DOCX preserved).';
}

export async function convertDocxToPdf(params: {
  title: string;
  referenceNumber: string;
  categoryLabel: string;
  companyName: string;
  docxBytes: Uint8Array;
}): Promise<Uint8Array> {
  const dir = await mkdtemp(join(tmpdir(), 'genz-docx-'));
  try {
    const inPath = join(dir, 'input.docx');
    await writeFile(inPath, params.docxBytes);
    try {
      await execFileAsync('soffice', ['--headless', '--convert-to', 'pdf', '--outdir', dir, inPath], {
        timeout: 15000,
      });
      return await readFile(join(dir, 'input.pdf'));
    } catch {
      const extracted = await extractDocxTextFallback(params.docxBytes);
      return renderTextDocumentToPdf({
        title: params.title,
        referenceNumber: params.referenceNumber,
        categoryLabel: params.categoryLabel,
        bodyText: extracted,
        companyName: params.companyName,
      });
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export interface SignatureStampInput {
  signerName: string;
  signatoryRole: string;
  method: string;
  typedName: string | null;
  initials: string | null;
  filledDate?: string | null;
  signedAtIso: string;
  signatureImageBytes?: Uint8Array | null;
  signatureImageMime?: string | null;
}

function fitFontSize(
  font: { widthOfTextAtSize: (text: string, size: number) => number },
  text: string,
  maxWidth: number,
  maxSize: number,
  minSize: number,
): number {
  let size = maxSize;
  while (size > minSize && font.widthOfTextAtSize(text, size) > maxWidth) {
    size -= 0.5;
  }
  return size;
}

function asciiSafe(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, ' ').trim();
}

export interface SignatureFieldPlacement {
  signatoryRole: string;
  fieldType: string;
  pageNumber: number;
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
}

export async function stampSignaturesOnPdf(params: {
  basePdfBytes: Uint8Array;
  documentTitle: string;
  referenceNumber: string;
  version: number;
  signatures: SignatureStampInput[];
  fields: SignatureFieldPlacement[];
}): Promise<{ pdfBytes: Uint8Array; sha256: string }> {
  const pdfDoc = await PDFDocument.load(params.basePdfBytes);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const italic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  const pages = pdfDoc.getPages();
  const unplaced: SignatureStampInput[] = [];

  for (const sig of params.signatures) {
    const matchingFields = params.fields.filter((f) => f.signatoryRole === sig.signatoryRole);
    if (matchingFields.length === 0) {
      unplaced.push(sig);
      continue;
    }

    for (const field of matchingFields) {
      const pageIdx = Math.min(Math.max(field.pageNumber - 1, 0), pages.length - 1);
      const page = pages[pageIdx]!;
      const { width, height } = page.getSize();
      const boxX = (field.xPct / 100) * width;
      const boxW = (field.widthPct / 100) * width;
      const boxH = (field.heightPct / 100) * height;
      const boxY = height - ((field.yPct + field.heightPct) / 100) * height;

      page.drawRectangle({
        x: boxX,
        y: boxY,
        width: boxW,
        height: boxH,
        borderColor: rgb(0.75, 0.78, 0.85),
        borderWidth: 0.75,
        color: rgb(0.98, 0.99, 1),
      });

      const displayName = asciiSafe(sig.typedName || sig.signerName) || 'Signer';
      const displayDate = asciiSafe(sig.filledDate || sig.signedAtIso.slice(0, 10));
      const fallbackInitials = displayName
        .split(/\s+/)
        .map((w) => w[0] ?? '')
        .join('')
        .slice(0, 4)
        .toUpperCase();
      const displayInitials = asciiSafe(sig.initials || fallbackInitials) || 'S';
      const usableW = Math.max(boxW - 10, 16);

      if (field.fieldType === 'date') {
        const size = fitFontSize(font, displayDate, usableW, 10.5, 6.5);
        page.drawText(displayDate, {
          x: boxX + 5,
          y: boxY + (boxH - size) / 2 + 1,
          size,
          font,
          color: rgb(0.1, 0.12, 0.18),
        });
      } else if (field.fieldType === 'initials') {
        const size = fitFontSize(italic, displayInitials, usableW, 12, 7.5);
        page.drawText(displayInitials, {
          x: boxX + 6,
          y: boxY + (boxH - size) / 2 + 1,
          size,
          font: italic,
          color: rgb(0.1, 0.2, 0.45),
        });
      } else if (field.fieldType === 'name') {
        const size = fitFontSize(bold, displayName, usableW, 11, 6.5);
        page.drawText(displayName, {
          x: boxX + 5,
          y: boxY + (boxH - size) / 2 + 1,
          size,
          font: bold,
          color: rgb(0.1, 0.12, 0.18),
        });
      } else if (sig.signatureImageBytes && sig.signatureImageMime) {
        const img =
          sig.signatureImageMime === 'image/jpeg'
            ? await pdfDoc.embedJpg(sig.signatureImageBytes)
            : await pdfDoc.embedPng(sig.signatureImageBytes);
        const showCaption = boxH >= 28;
        const captionReserve = showCaption ? 10 : 2;
        const availW = Math.max(boxW - 8, 16);
        const availH = Math.max(boxH - captionReserve - 4, 10);
        const scale = Math.min(availW / img.width, availH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        page.drawImage(img, {
          x: boxX + (boxW - drawW) / 2,
          y: boxY + captionReserve + (availH - drawH) / 2 + 1,
          width: drawW,
          height: drawH,
        });
        if (showCaption) {
          const cap = `${displayName} · ${displayDate}`.replace(/[^\x20-\x7E]/g, ' ');
          const capSize = fitFontSize(font, cap, usableW, 6.5, 5);
          page.drawText(cap, {
            x: boxX + 5,
            y: boxY + 3,
            size: capSize,
            font,
            color: rgb(0.4, 0.42, 0.48),
          });
        }
      } else {
        const showCaption = boxH >= 32;
        const maxSigSize = Math.min(14, Math.max(9, boxH * 0.4));
        const sigSize = fitFontSize(italic, displayName, usableW, maxSigSize, 7);
        const textY = showCaption
          ? boxY + 12 + (boxH - 12 - sigSize) / 2
          : boxY + (boxH - sigSize) / 2 + 1;
        page.drawText(displayName, {
          x: boxX + 6,
          y: textY,
          size: sigSize,
          font: italic,
          color: rgb(0.08, 0.18, 0.42),
        });
        if (showCaption) {
          const cap = `Signed · ${displayDate}`;
          const capSize = fitFontSize(font, cap, usableW, 6.5, 5);
          page.drawText(cap, {
            x: boxX + 6,
            y: boxY + 3,
            size: capSize,
            font,
            color: rgb(0.4, 0.42, 0.48),
          });
        }
      }
    }
  }

  if (unplaced.length > 0) {
    const certPage = pdfDoc.addPage([595.28, 841.89]);
    let y = 790;
    certPage.drawText('Electronic Signature Certificate', {
      x: 52,
      y,
      size: 15,
      font: bold,
      color: rgb(0.08, 0.1, 0.14),
    });
    y -= 18;
    certPage.drawText(
      `Document: ${params.documentTitle} (${params.referenceNumber}) · v${params.version}`.replace(
        /[^\x20-\x7E]/g,
        ' ',
      ),
      { x: 52, y, size: 9.5, font, color: rgb(0.4, 0.42, 0.48) },
    );
    y -= 28;

    for (const sig of unplaced) {
      certPage.drawRectangle({
        x: 52,
        y: y - 58,
        width: 490,
        height: 66,
        borderColor: rgb(0.8, 0.82, 0.86),
        borderWidth: 0.75,
        color: rgb(0.98, 0.99, 1),
      });
      const certDisplayName = asciiSafe(sig.typedName || sig.signerName) || 'Signer';
      const certDisplayDate = asciiSafe(sig.filledDate || sig.signedAtIso.slice(0, 10));
      if (sig.signatureImageBytes && sig.signatureImageMime) {
        const img =
          sig.signatureImageMime === 'image/jpeg'
            ? await pdfDoc.embedJpg(sig.signatureImageBytes)
            : await pdfDoc.embedPng(sig.signatureImageBytes);
        const scale = Math.min(140 / img.width, 42 / img.height);
        certPage.drawImage(img, {
          x: 64,
          y: y - 46 + (42 - img.height * scale) / 2,
          width: img.width * scale,
          height: img.height * scale,
        });
      } else {
        const sigSize = fitFontSize(italic, certDisplayName, 155, 14, 8);
        certPage.drawText(certDisplayName, {
          x: 64,
          y: y - 30,
          size: sigSize,
          font: italic,
          color: rgb(0.08, 0.18, 0.42),
        });
      }
      certPage.drawText(
        `Signer: ${certDisplayName} (${sig.signatoryRole})`.replace(/[^\x20-\x7E]/g, ' '),
        { x: 230, y: y - 20, size: 9.5, font: bold, color: rgb(0.12, 0.14, 0.18) },
      );
      certPage.drawText(`Method: ${sig.method} · Date: ${certDisplayDate} (${sig.signedAtIso})`, {
        x: 230,
        y: y - 36,
        size: 7.5,
        font,
        color: rgb(0.35, 0.37, 0.42),
      });
      if (sig.initials) {
        certPage.drawText(`Initials: ${sig.initials}`, {
          x: 230,
          y: y - 50,
          size: 8.5,
          font,
          color: rgb(0.35, 0.37, 0.42),
        });
      }
      y -= 82;
    }
  }

  const pdfBytes = await pdfDoc.save();
  return { pdfBytes, sha256: computeSha256(pdfBytes) };
}
