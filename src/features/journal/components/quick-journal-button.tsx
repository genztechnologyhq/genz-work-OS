'use client';

import { useEffect, useState } from 'react';
import { NotebookPen } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { JournalEntryDialog } from '@/features/journal/components/journal-entry-dialog';
import type { JournalTaskOption } from '@/features/journal/queries';

interface QuickJournalButtonProps {
  projects: Array<{ id: string; name: string; code: string }>;
  tasks: JournalTaskOption[];
  todayIso: string;
}

export function QuickJournalButton({ projects, tasks, todayIso }: QuickJournalButtonProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} className="gap-1.5">
        <NotebookPen className="size-3.5" />
        <span className="hidden sm:inline">Log work</span>
        <kbd className="bg-muted text-muted-foreground hidden rounded border px-1 font-mono text-[10px] md:inline">
          ⌘J
        </kbd>
      </Button>
      {open ? (
        <JournalEntryDialog
          open={open}
          onOpenChange={setOpen}
          projects={projects}
          tasks={tasks}
          todayIso={todayIso}
        />
      ) : null}
    </>
  );
}
