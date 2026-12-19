'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  BookOpen,
  CalendarDays,
  CheckSquare,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  NotebookPen,
  Search,
  StickyNote,
  Target,
  TrendingUp,
  User,
  Users,
} from 'lucide-react';

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { searchWorkspaceAction, type WorkspaceSearchResult } from '@/features/search/actions';

const QUICK_LINKS = [
  { label: 'Home', href: '/overview', icon: LayoutDashboard },
  { label: 'Activity', href: '/activity', icon: Activity },
  { label: 'Projects', href: '/projects', icon: FolderKanban },
  { label: 'My Work · Tasks', href: '/my-tasks', icon: CheckSquare },
  { label: 'My Work · Journal', href: '/journal', icon: NotebookPen },
  { label: 'My Work · Goals', href: '/my/goals', icon: Target },
  { label: 'Knowledge · Docs', href: '/knowledge', icon: BookOpen },
  { label: 'Knowledge · Learning', href: '/learning', icon: GraduationCap },
  { label: 'Knowledge · Sessions', href: '/sessions', icon: CalendarDays },
  { label: 'Knowledge · Private Notes', href: '/my/notes', icon: StickyNote },
  { label: 'Team Directory', href: '/team', icon: Users },
  { label: 'Performance & Growth', href: '/performance', icon: TrendingUp },
] as const;

function resultIcon(entityType: string) {
  switch (entityType) {
    case 'project':
      return FolderKanban;
    case 'task':
      return CheckSquare;
    case 'knowledge_article':
      return BookOpen;
    case 'team_session':
      return CalendarDays;
    case 'work_journal':
      return NotebookPen;
    case 'personal_note':
      return StickyNote;
    case 'member':
      return User;
    default:
      return Search;
  }
}

export function CommandPalette() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<WorkspaceSearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      void searchWorkspaceAction(trimmed).then((res) => {
        if (cancelled) return;
        setLoading(false);
        if (res.ok) setResults(res.data);
      });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, open]);

  const navigate = (href: string) => {
    setOpen(false);
    setQuery('');
    setResults([]);
    router.push(href);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="bg-genz-surface border-genz-border-subtle text-genz-muted hover:border-genz-border-lavender hover:text-genz-dark-text hidden h-9 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-xs transition-[border-color,color,background-color] duration-150 ease-out sm:inline-flex"
        aria-label="Search workspace"
      >
        <Search className="size-3.5" />
        <span className="pr-4">Search...</span>
        <kbd className="bg-background rounded border px-1.5 py-0.5 font-mono text-[10px]">⌘K</kbd>
      </button>

      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-muted-foreground hover:bg-accent hover:text-foreground inline-flex size-8 cursor-pointer items-center justify-center rounded-md sm:hidden"
        aria-label="Search workspace"
      >
        <Search className="size-4" />
      </button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setQuery('');
            setResults([]);
            setLoading(false);
          }
        }}
      >
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-lg">
          <DialogTitle className="sr-only">Search GenZ Work OS</DialogTitle>
          <div className="flex items-center gap-2 border-b px-3">
            <Search className="text-muted-foreground size-4 shrink-0" />
            <Input
              ref={inputRef}
              autoFocus
              value={query}
              onChange={(e) => {
                const next = e.target.value;
                setQuery(next);
                if (next.trim().length < 2) {
                  setResults([]);
                  setLoading(false);
                }
              }}
              placeholder="Search projects, tasks, docs, sessions, notes, team..."
              className="h-12 border-0 px-0 text-sm shadow-none focus-visible:ring-0"
            />
            {loading ? <Loader2 className="text-muted-foreground size-4 animate-spin" /> : null}
          </div>

          <div className="max-h-96 overflow-y-auto p-2">
            {query.trim().length >= 2 ? (
              results.length === 0 && !loading ? (
                <div className="text-muted-foreground py-8 text-center text-xs">
                  No authorized matches found for “{query.trim()}”.
                </div>
              ) : (
                <div className="space-y-0.5">
                  <div className="text-muted-foreground px-2 py-1 text-[10px] font-semibold tracking-wider uppercase">
                    Results
                  </div>
                  {results.map((item) => {
                    const Icon = resultIcon(item.entityType);
                    return (
                      <button
                        key={`${item.entityType}-${item.entityId}`}
                        type="button"
                        onClick={() => navigate(item.href)}
                        className="hover:bg-accent flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors"
                      >
                        <Icon className="text-muted-foreground size-4 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">{item.title}</div>
                          <div className="text-muted-foreground truncate text-xs">
                            {item.subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )
            ) : (
              <div className="space-y-0.5">
                <div className="text-muted-foreground px-2 py-1 text-[10px] font-semibold tracking-wider uppercase">
                  Quick navigation
                </div>
                {QUICK_LINKS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => navigate(item.href)}
                      className="hover:bg-accent flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors"
                    >
                      <Icon className="text-muted-foreground size-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
