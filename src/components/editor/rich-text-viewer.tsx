'use client';

import type { ReactNode } from 'react';
import { Fragment } from 'react';

import { isSafeHttpUrl, sanitizeTipTapDoc, type TipTapMark, type TipTapNode } from '@/lib/tiptap';

function applyMarks(text: string, marks?: TipTapMark[]): ReactNode {
  if (!marks || marks.length === 0) return text;
  return marks.reduce<ReactNode>((acc, mark, index) => {
    switch (mark.type) {
      case 'bold':
        return <strong key={index}>{acc}</strong>;
      case 'italic':
        return <em key={index}>{acc}</em>;
      case 'strike':
        return <s key={index}>{acc}</s>;
      case 'code':
        return (
          <code key={index} className="bg-muted rounded px-1 py-0.5 font-mono text-[0.85em]">
            {acc}
          </code>
        );
      case 'link': {
        const href = mark.attrs?.href;
        if (!isSafeHttpUrl(href)) return acc;
        return (
          <a
            key={index}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand underline underline-offset-4 hover:opacity-80"
          >
            {acc}
          </a>
        );
      }
      default:
        return acc;
    }
  }, text);
}

function renderNode(node: TipTapNode, key: number): ReactNode {
  const children = node.content?.map((child, idx) => renderNode(child, idx));

  switch (node.type) {
    case 'doc':
      return <Fragment key={key}>{children}</Fragment>;
    case 'paragraph':
      return (
        <p key={key} className="leading-relaxed">
          {children && children.length > 0 ? children : <br />}
        </p>
      );
    case 'heading': {
      const level = Number(node.attrs?.level ?? 2);
      if (level === 1) {
        return (
          <h3 key={key} className="text-base font-semibold tracking-tight">
            {children}
          </h3>
        );
      }
      if (level === 3) {
        return (
          <h5 key={key} className="text-sm font-semibold">
            {children}
          </h5>
        );
      }
      return (
        <h4 key={key} className="text-sm font-semibold tracking-tight">
          {children}
        </h4>
      );
    }
    case 'bulletList':
      return (
        <ul key={key} className="list-disc space-y-1 pl-5">
          {children}
        </ul>
      );
    case 'orderedList':
      return (
        <ol key={key} className="list-decimal space-y-1 pl-5">
          {children}
        </ol>
      );
    case 'listItem':
      return <li key={key}>{children}</li>;
    case 'blockquote':
      return (
        <blockquote
          key={key}
          className="border-border text-muted-foreground border-l-2 pl-3 italic"
        >
          {children}
        </blockquote>
      );
    case 'codeBlock':
      return (
        <pre key={key} className="bg-muted overflow-x-auto rounded-lg border p-3 font-mono text-xs">
          <code>{children}</code>
        </pre>
      );
    case 'horizontalRule':
      return <hr key={key} className="border-border my-3" />;
    case 'hardBreak':
      return <br key={key} />;
    case 'text':
      return <Fragment key={key}>{applyMarks(node.text ?? '', node.marks)}</Fragment>;
    default:
      return null;
  }
}

export function RichTextViewer({
  content,
  emptyLabel = 'No description added yet.',
  className,
}: {
  content: unknown;
  emptyLabel?: string;
  className?: string;
}) {
  const doc = sanitizeTipTapDoc(content);
  const hasContent = Boolean(doc.content && doc.content.length > 0);

  if (!hasContent) {
    return <p className="text-muted-foreground text-sm italic">{emptyLabel}</p>;
  }

  return (
    <div className={className ?? 'space-y-2.5 text-sm text-foreground/90'}>
      {renderNode(doc, 0)}
    </div>
  );
}
