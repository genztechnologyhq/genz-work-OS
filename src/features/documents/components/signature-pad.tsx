'use client';

import { useEffect, useRef, useState } from 'react';
import { Calendar, Check, Eraser, PenTool, Type, Upload, UserCheck } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  DEFAULT_CONSENT_TEXT,
  SIGNATURE_FIELD_TYPE_LABELS,
  type SignatureFieldType,
  type SignatureMethod,
} from '@/features/documents/schemas';

export interface LiveSignatureValues {
  method: SignatureMethod;
  typedName: string;
  initials: string;
  filledDate: string;
  signatureDataUrl: string | null;
}

interface SignaturePadProps {
  defaultName: string;
  defaultDate?: string;
  requiresAcknowledgment?: boolean;
  pending?: boolean;
  assignedFields?: Array<{
    fieldType: string;
    label?: string | null;
    pageNumber: number;
  }>;
  onLiveChange?: (values: LiveSignatureValues) => void;
  onSubmit: (payload: {
    method: SignatureMethod;
    signatureDataUrl?: string | null;
    typedName?: string | null;
    initials?: string | null;
    filledDate?: string | null;
    consentAccepted: true;
    consentText: string;
  }) => void;
}

function deriveInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0] ?? '')
    .join('')
    .slice(0, 4)
    .toUpperCase();
}

export function SignaturePad({
  defaultName,
  defaultDate = '',
  requiresAcknowledgment = false,
  pending = false,
  assignedFields = [],
  onLiveChange,
  onSubmit,
}: SignaturePadProps) {
  const [method, setMethod] = useState<SignatureMethod>(
    requiresAcknowledgment ? 'acknowledged' : 'typed',
  );
  const [typedName, setTypedName] = useState(defaultName);
  const [initials, setInitials] = useState(() => deriveInitials(defaultName));
  const [filledDate, setFilledDate] = useState(defaultDate);
  const [consent, setConsent] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [drawnDataUrl, setDrawnDataUrl] = useState<string | null>(null);
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    onLiveChange?.({
      method,
      typedName,
      initials,
      filledDate,
      signatureDataUrl:
        method === 'drawn' ? drawnDataUrl : method === 'uploaded' ? uploadedDataUrl : null,
    });
  }, [method, typedName, initials, filledDate, drawnDataUrl, uploadedDataUrl, onLiveChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, [method]);

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    drawingRef.current = true;
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    setHasDrawn(true);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  }

  function handlePointerUp() {
    if (drawingRef.current && canvasRef.current) {
      setDrawnDataUrl(canvasRef.current.toDataURL('image/png'));
    }
    drawingRef.current = false;
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
    setDrawnDataUrl(null);
  }

  function handleUploadImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      setError('Please upload a PNG or JPEG signature image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setUploadedDataUrl(String(reader.result ?? ''));
      setError(null);
    };
    reader.readAsDataURL(file);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!consent) {
      setError('You must accept the electronic signature consent statement.');
      return;
    }

    const cleanName = typedName.trim();
    if (cleanName.length < 2) {
      setError('Please enter your full name.');
      return;
    }

    const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(filledDate) ? filledDate : null;

    if (method === 'drawn') {
      if (!hasDrawn || !canvasRef.current) {
        setError('Please draw your signature in the pad, or switch to "Type Name".');
        return;
      }
      onSubmit({
        method: 'drawn',
        signatureDataUrl: canvasRef.current.toDataURL('image/png'),
        typedName: cleanName,
        initials: initials.trim() || null,
        filledDate: cleanDate,
        consentAccepted: true,
        consentText: DEFAULT_CONSENT_TEXT,
      });
      return;
    }

    if (method === 'typed') {
      onSubmit({
        method: 'typed',
        typedName: cleanName,
        initials: initials.trim() || null,
        filledDate: cleanDate,
        consentAccepted: true,
        consentText: DEFAULT_CONSENT_TEXT,
      });
      return;
    }

    if (method === 'uploaded') {
      if (!uploadedDataUrl) {
        setError('Please upload a PNG or JPEG signature image.');
        return;
      }
      onSubmit({
        method: 'uploaded',
        signatureDataUrl: uploadedDataUrl,
        typedName: cleanName,
        initials: initials.trim() || null,
        filledDate: cleanDate,
        consentAccepted: true,
        consentText: DEFAULT_CONSENT_TEXT,
      });
      return;
    }

    onSubmit({
      method: 'acknowledged',
      typedName: cleanName,
      initials: initials.trim() || null,
      filledDate: cleanDate,
      consentAccepted: true,
      consentText: DEFAULT_CONSENT_TEXT,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      ) : null}

      {assignedFields.length > 0 ? (
        <div className="rounded-lg border bg-muted/20 px-3 py-2 text-xs">
          <div className="mb-1 font-medium text-muted-foreground">
            Fields to be filled on this document:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {assignedFields.map((f, idx) => (
              <span
                key={idx}
                className="rounded-full border bg-background px-2 py-0.5 text-[11px] font-medium"
              >
                {f.label || SIGNATURE_FIELD_TYPE_LABELS[f.fieldType as SignatureFieldType] || f.fieldType}{' '}
                (P{f.pageNumber})
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={method === 'typed' ? 'default' : 'outline'}
          onClick={() => setMethod('typed')}
        >
          <Type className="size-3.5" />
          Type Name (as Signature)
        </Button>
        <Button
          type="button"
          size="sm"
          variant={method === 'drawn' ? 'default' : 'outline'}
          onClick={() => setMethod('drawn')}
        >
          <PenTool className="size-3.5" />
          Draw Signature
        </Button>
        <Button
          type="button"
          size="sm"
          variant={method === 'uploaded' ? 'default' : 'outline'}
          onClick={() => setMethod('uploaded')}
        >
          <Upload className="size-3.5" />
          Upload Image
        </Button>
        {requiresAcknowledgment ? (
          <Button
            type="button"
            size="sm"
            variant={method === 'acknowledged' ? 'default' : 'outline'}
            onClick={() => setMethod('acknowledged')}
          >
            <Check className="size-3.5" />
            Acknowledge Only
          </Button>
        ) : null}
      </div>

      {/* Always-visible signer details stamped into Full Name, Date, and Initials boxes */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="sig-full-name" className="flex items-center gap-1.5 text-xs">
            <UserCheck className="size-3.5 text-muted-foreground" />
            Full Name {method === 'typed' ? '(acts as your signature)' : '(for Full Name boxes)'}
          </Label>
          <Input
            id="sig-full-name"
            value={typedName}
            onChange={(e) => setTypedName(e.target.value)}
            placeholder="Enter your full legal name"
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="sig-filled-date" className="flex items-center gap-1.5 text-xs">
            <Calendar className="size-3.5 text-muted-foreground" />
            Date
          </Label>
          <Input
            id="sig-filled-date"
            type="date"
            value={filledDate}
            onChange={(e) => setFilledDate(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="sig-initials" className="text-xs">
            Initials (optional)
          </Label>
          <Input
            id="sig-initials"
            value={initials}
            onChange={(e) => setInitials(e.target.value)}
            maxLength={12}
            placeholder="e.g., AB"
          />
        </div>
      </div>

      {method === 'typed' ? (
        <div className="space-y-1.5">
          <div className="text-xs text-muted-foreground">
            Signature preview — your typed name will be stamped onto Signature and Full Name fields:
          </div>
          <div className="rounded-lg border bg-white px-5 py-4 font-serif text-2xl italic text-slate-900 shadow-xs">
            {typedName.trim() || 'Your Name'}
          </div>
        </div>
      ) : null}

      {method === 'drawn' ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">
              Draw your signature using mouse or touch
            </Label>
            <Button type="button" variant="ghost" size="sm" onClick={clearCanvas}>
              <Eraser className="size-3.5" />
              Clear
            </Button>
          </div>
          <canvas
            ref={canvasRef}
            width={480}
            height={140}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="w-full touch-none rounded-lg border bg-white dark:bg-slate-50"
          />
        </div>
      ) : null}

      {method === 'uploaded' ? (
        <div className="space-y-2">
          <Label htmlFor="upload-sig-file">Signature Image (PNG or JPEG)</Label>
          <Input
            id="upload-sig-file"
            type="file"
            accept="image/png,image/jpeg"
            onChange={handleUploadImage}
          />
          {uploadedDataUrl ? (
            <img
              src={uploadedDataUrl}
              alt="Uploaded signature preview"
              className="max-h-24 rounded border bg-white p-2"
            />
          ) : null}
        </div>
      ) : null}

      <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border bg-muted/20 p-3 text-xs leading-relaxed">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 size-4 rounded border-input"
        />
        <span>{DEFAULT_CONSENT_TEXT}</span>
      </label>

      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        <Check className="size-4" />
        {pending ? 'Submitting signature...' : 'Confirm & Sign Document'}
      </Button>
    </form>
  );
}
