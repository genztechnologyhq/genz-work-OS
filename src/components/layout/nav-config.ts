import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  BookOpen,
  CalendarDays,
  CheckSquare,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  NotebookPen,
  Settings,
  StickyNote,
  Target,
  TrendingUp,
  UserCircle,
  Users,
} from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  phaseBadge?: string;
}

export const WORKSPACE_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Overview', href: '/overview', icon: LayoutDashboard },
  { label: 'Projects', href: '/projects', icon: FolderKanban },
  { label: 'My Tasks', href: '/my-tasks', icon: CheckSquare },
  { label: 'Activity Feed', href: '/activity', icon: Activity },
  { label: 'Work Journal', href: '/journal', icon: NotebookPen },
  { label: 'Knowledge Hub', href: '/knowledge', icon: BookOpen },
  { label: 'Learning & Dev', href: '/learning', icon: GraduationCap, phaseBadge: 'P4' },
  { label: 'Meetings & Sessions', href: '/sessions', icon: CalendarDays, phaseBadge: 'P4' },
  { label: 'Team', href: '/team', icon: Users },
  { label: 'Performance', href: '/performance', icon: TrendingUp, phaseBadge: 'P5' },
] as const;

export const PERSONAL_NAV_ITEMS: readonly NavItem[] = [
  { label: 'My Profile', href: '/my/profile', icon: UserCircle },
  { label: 'My Goals', href: '/my/goals', icon: Target, phaseBadge: 'P4' },
  { label: 'My Private Notes', href: '/my/notes', icon: StickyNote },
] as const;

export const FOOTER_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Settings', href: '/settings', icon: Settings },
] as const;
