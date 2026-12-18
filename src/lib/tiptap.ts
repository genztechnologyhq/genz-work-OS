import type { Json } from '@/lib/supabase/database.types';

export type TipTapMark = {
  type: string;
  attrs?: Record<string, Json | undefined>;
};

export type TipTapNode = {
  type: string;
  text?: string;
  attrs?: Record<string, Json | undefined>;
  marks?: TipTapMark[];
  content?: TipTapNode[];
};

export const EMPTY_TIPTAP_DOC: TipTapNode = {
  type: 'doc',
  content: [],
};

const ALLOWED_NODE_TYPES = new Set([
  'doc',
  'paragraph',
  'text',
  'heading',
  'bulletList',
  'orderedList',
  'listItem',
  'blockquote',
  'codeBlock',
  'hardBreak',
  'horizontalRule',
]);

const ALLOWED_MARK_TYPES = new Set(['bold', 'italic', 'strike', 'code', 'link']);

export function isSafeHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

export function sanitizeTipTapDoc(input: unknown): TipTapNode {
  if (!input || typeof input !== 'object') return EMPTY_TIPTAP_DOC;
  const node = sanitizeNode(input);
  if (!node || node.type !== 'doc') return EMPTY_TIPTAP_DOC;
  return node;
}

function sanitizeNode(raw: unknown): TipTapNode | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  const type = typeof candidate.type === 'string' ? candidate.type : '';
  if (!ALLOWED_NODE_TYPES.has(type)) return null;

  const out: TipTapNode = { type };

  if (type === 'text') {
    out.text = typeof candidate.text === 'string' ? candidate.text : '';
    if (Array.isArray(candidate.marks)) {
      const safeMarks: TipTapMark[] = [];
      for (const m of candidate.marks) {
        if (!m || typeof m !== 'object') continue;
        const mark = m as Record<string, unknown>;
        const markType = typeof mark.type === 'string' ? mark.type : '';
        if (!ALLOWED_MARK_TYPES.has(markType)) continue;
        if (markType === 'link') {
          const attrs = mark.attrs as Record<string, unknown> | undefined;
          if (!attrs || !isSafeHttpUrl(attrs.href)) continue;
          safeMarks.push({ type: 'link', attrs: { href: attrs.href.trim() } });
        } else {
          safeMarks.push({ type: markType });
        }
      }
      if (safeMarks.length > 0) out.marks = safeMarks;
    }
    return out;
  }

  if (type === 'heading' && candidate.attrs && typeof candidate.attrs === 'object') {
    const rawLevel = Number((candidate.attrs as Record<string, unknown>).level);
    const level = [1, 2, 3].includes(rawLevel) ? rawLevel : 2;
    out.attrs = { level };
  }

  if (Array.isArray(candidate.content)) {
    const children: TipTapNode[] = [];
    for (const child of candidate.content) {
      const clean = sanitizeNode(child);
      if (clean) children.push(clean);
    }
    out.content = children;
  }

  return out;
}

export function extractPlainTextFromTipTap(input: unknown): string {
  const doc = sanitizeTipTapDoc(input);
  const chunks: string[] = [];

  function walk(node: TipTapNode) {
    if (node.text) chunks.push(node.text);
    if (node.content) {
      for (const child of node.content) {
        walk(child);
      }
    }
    if (
      node.type === 'paragraph' ||
      node.type === 'heading' ||
      node.type === 'listItem' ||
      node.type === 'blockquote' ||
      node.type === 'codeBlock'
    ) {
      chunks.push(' ');
    }
  }

  walk(doc);
  return chunks.join('').replace(/\s+/g, ' ').trim();
}

export function plainTextToTipTapDoc(text: string): TipTapNode {
  const trimmed = text.trim();
  if (!trimmed) return EMPTY_TIPTAP_DOC;
  return {
    type: 'doc',
    content: trimmed.split(/\n{2,}/).map((para) => ({
      type: 'paragraph',
      content: [{ type: 'text', text: para.replace(/\n/g, ' ') }],
    })),
  };
}
