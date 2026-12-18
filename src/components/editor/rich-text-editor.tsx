'use client';

import { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import LinkExtension from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import { Bold, Code, Italic, Link2, List, ListOrdered, Quote } from 'lucide-react';

import { isSafeHttpUrl, sanitizeTipTapDoc, type TipTapNode } from '@/lib/tiptap';
import { cn } from '@/lib/utils';

interface RichTextEditorProps {
  value: TipTapNode;
  onChange: (next: TipTapNode) => void;
  placeholder?: string;
  minHeightClass?: string;
  disabled?: boolean;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Write details, context, or links...',
  minHeightClass = 'min-h-32',
  disabled = false,
}: RichTextEditorProps) {
  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      LinkExtension.configure({
        openOnClick: false,
        HTMLAttributes: {
          rel: 'noopener noreferrer',
          target: '_blank',
          class: 'text-brand underline underline-offset-4',
        },
        validate: (href) => isSafeHttpUrl(href),
      }),
      Placeholder.configure({ placeholder }),
    ],
    content: sanitizeTipTapDoc(value),
    editorProps: {
      attributes: {
        class: cn(
          'prose-sm max-w-none px-3 py-2.5 text-sm focus:outline-none [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:italic [&_code]:bg-muted [&_code]:rounded [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.85em] [&_pre]:bg-muted [&_pre]:rounded-lg [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-xs [&_p.is-editor-empty:first-child::before]:text-muted-foreground [&_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)] [&_p.is-editor-empty:first-child::before]:float-left [&_p.is-editor-empty:first-child::before]:h-0 [&_p.is-editor-empty:first-child::before]:pointer-events-none',
          minHeightClass,
        ),
      },
    },
    onUpdate: ({ editor: instance }) => {
      onChange(sanitizeTipTapDoc(instance.getJSON()));
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  const promptLink = () => {
    if (!editor) return;
    const currentHref = editor.getAttributes('link').href as string | undefined;
    const nextUrl = window.prompt(
      'Enter https:// link URL (leave empty to remove)',
      currentHref ?? 'https://',
    );
    if (nextUrl === null) return;
    const trimmed = nextUrl.trim();
    if (!trimmed) {
      editor.chain().focus().unsetLink().run();
      return;
    }
    if (!isSafeHttpUrl(trimmed)) return;
    editor.chain().focus().extendMarkRange('link').setLink({ href: trimmed }).run();
  };

  const toolbarBtn = (
    active: boolean,
    label: string,
    onClick: () => void,
    icon: React.ReactNode,
  ) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || !editor}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-7 cursor-pointer items-center justify-center rounded text-xs transition-colors disabled:opacity-40',
        active
          ? 'bg-accent text-foreground'
          : 'text-muted-foreground hover:bg-accent/70 hover:text-foreground',
      )}
    >
      {icon}
    </button>
  );

  return (
    <div className="border-input bg-background overflow-hidden rounded-md border shadow-xs focus-within:ring-2 focus-within:ring-ring/40">
      <div className="bg-muted/40 flex flex-wrap items-center gap-0.5 border-b px-1.5 py-1">
        {toolbarBtn(
          Boolean(editor?.isActive('bold')),
          'Bold',
          () => editor?.chain().focus().toggleBold().run(),
          <Bold className="size-3.5" />,
        )}
        {toolbarBtn(
          Boolean(editor?.isActive('italic')),
          'Italic',
          () => editor?.chain().focus().toggleItalic().run(),
          <Italic className="size-3.5" />,
        )}
        {toolbarBtn(
          Boolean(editor?.isActive('code')),
          'Inline code',
          () => editor?.chain().focus().toggleCode().run(),
          <Code className="size-3.5" />,
        )}
        <span className="bg-border mx-1 h-4 w-px" />
        {toolbarBtn(
          Boolean(editor?.isActive('bulletList')),
          'Bullet list',
          () => editor?.chain().focus().toggleBulletList().run(),
          <List className="size-3.5" />,
        )}
        {toolbarBtn(
          Boolean(editor?.isActive('orderedList')),
          'Numbered list',
          () => editor?.chain().focus().toggleOrderedList().run(),
          <ListOrdered className="size-3.5" />,
        )}
        {toolbarBtn(
          Boolean(editor?.isActive('blockquote')),
          'Quote',
          () => editor?.chain().focus().toggleBlockquote().run(),
          <Quote className="size-3.5" />,
        )}
        <span className="bg-border mx-1 h-4 w-px" />
        {toolbarBtn(
          Boolean(editor?.isActive('link')),
          'Link',
          promptLink,
          <Link2 className="size-3.5" />,
        )}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
