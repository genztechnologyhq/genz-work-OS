import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  BookOpen,
  Briefcase,
  FileSignature,
  FolderKanban,
  Home,
  Megaphone,
  Settings,
  ShieldCheck,
  TrendingUp,
  UserCircle,
  Users,
} from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  matchPrefixes?: readonly string[];
  phaseBadge?: string;
}

/**
 * Simplified 6-item primary navigation: Less Administration. More Building.
 * Existing sub-routes remain intact and map cleanly to their parent hub.
 */
export const WORKSPACE_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Home', href: '/overview', icon: Home, matchPrefixes: ['/overview'] },
  { label: 'Activity', href: '/activity', icon: Activity, matchPrefixes: ['/activity'] },
  { label: 'Projects', href: '/projects', icon: FolderKanban, matchPrefixes: ['/projects'] },
  {
    label: 'My Work',
    href: '/my-tasks',
    icon: Briefcase,
    matchPrefixes: ['/my-tasks', '/journal', '/my/goals'],
  },
  {
    label: 'Knowledge',
    href: '/knowledge',
    icon: BookOpen,
    matchPrefixes: ['/knowledge', '/resources', '/learning', '/sessions', '/my/notes'],
  },
  { label: 'My Profile', href: '/my/profile', icon: UserCircle, matchPrefixes: ['/my/profile'] },
] as const;

export const TEAM_AND_MANAGE_ITEMS: readonly NavItem[] = [
  { label: 'Announcements', href: '/announcements', icon: Megaphone, matchPrefixes: ['/announcements'] },
  { label: 'Documents', href: '/documents', icon: FileSignature, matchPrefixes: ['/documents'] },
  { label: 'Team', href: '/team', icon: Users, matchPrefixes: ['/team'] },
  { label: 'Performance', href: '/performance', icon: TrendingUp, matchPrefixes: ['/performance'] },
] as const;

export const ADMIN_NAV_ITEM: NavItem = {
  label: 'Admin',
  href: '/settings/admin',
  icon: ShieldCheck,
  matchPrefixes: ['/settings/admin'],
};

export const FOOTER_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Settings', href: '/settings', icon: Settings, matchPrefixes: ['/settings'] },
] as const;

export const MY_WORK_TABS = [
  { label: 'Tasks', href: '/my-tasks' },
  { label: 'Journal', href: '/journal' },
  { label: 'Goals', href: '/my/goals' },
] as const;

export const KNOWLEDGE_TABS = [
  { label: 'Docs', href: '/knowledge' },
  { label: 'Resources', href: '/resources' },
  { label: 'Learning', href: '/learning' },
  { label: 'Sessions', href: '/sessions' },
  { label: 'Private Notes', href: '/my/notes' },
] as const;
