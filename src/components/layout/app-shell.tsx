'use client';

import { useState, useTransition, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronDown,
  Loader2,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  UserCircle,
  X,
} from 'lucide-react';

import { BrandMark } from '@/components/layout/brand-mark';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { InstallAppMenuItem } from '@/components/pwa/pwa-install';
import {
  ADMIN_NAV_ITEM,
  FOOTER_NAV_ITEMS,
  TEAM_AND_MANAGE_ITEMS,
  WORKSPACE_NAV_ITEMS,
  type NavItem,
} from '@/components/layout/nav-config';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { signOutAction } from '@/features/auth/actions';
import {
  canAccessManagementOverview,
  canManageOrganization,
  ORG_ROLE_LABELS,
  type OrgRole,
} from '@/lib/auth/permissions';
import { cn } from '@/lib/utils';

interface AppShellProps {
  children: ReactNode;
  organizationName: string;
  organizationTagline: string;
  headerAction?: ReactNode;
  user: {
    id: string;
    fullName: string;
    displayName: string | null;
    email: string;
    avatarUrl: string | null;
    role: OrgRole;
    jobTitle: string | null;
  };
}

function isRouteActive(pathname: string, item: NavItem): boolean {
  const prefixes = item.matchPrefixes ?? [item.href];
  return prefixes.some((prefix) => {
    if (pathname === prefix) return true;
    if (prefix === '/overview') return false;
    if (prefix === '/settings' && pathname.startsWith('/settings/admin')) return false;
    return pathname.startsWith(`${prefix}/`);
  });
}

function NavGroup({
  label,
  items,
  pathname,
  collapsed,
  onNavigate,
}: {
  label?: string;
  items: readonly NavItem[];
  pathname: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <div className="space-y-0.5">
      {label && !collapsed ? (
        <div className="text-genz-muted px-2.5 pb-1.5 font-mono text-[10px] font-semibold tracking-[0.12em] uppercase">
          {label}
        </div>
      ) : null}
      {items.map((item) => {
        const Icon = item.icon;
        const active = isRouteActive(pathname, item);
        const linkNode = (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              'group relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-[background-color,color] duration-150 ease-out',
              active
                ? 'bg-brand-soft text-genz-dark-text'
                : 'text-sidebar-foreground hover:bg-sidebar-accent/70 hover:text-genz-dark-text',
              collapsed && 'justify-center px-0',
            )}
          >
            {active && !collapsed ? (
              <span
                aria-hidden="true"
                className="bg-genz-cta dark:bg-genz-accent absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full"
              />
            ) : null}
            <Icon
              className={cn(
                'size-4 shrink-0',
                active ? 'text-genz-accent' : 'text-genz-muted group-hover:text-genz-accent',
              )}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            {!collapsed ? (
              <>
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.phaseBadge ? (
                  <span className="text-genz-muted bg-genz-surface border-genz-border-subtle rounded border px-1 py-0.5 font-mono text-[10px] leading-none">
                    {item.phaseBadge}
                  </span>
                ) : null}
              </>
            ) : null}
          </Link>
        );

        if (!collapsed) {
          return <div key={item.href}>{linkNode}</div>;
        }

        return (
          <Tooltip key={item.href}>
            <TooltipTrigger asChild>{linkNode}</TooltipTrigger>
            <TooltipContent side="right">{item.label}</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}

export function AppShell({
  children,
  organizationName,
  organizationTagline,
  headerAction,
  user,
}: AppShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isSigningOut, startSignOut] = useTransition();
  const displayName = user.displayName?.trim() || user.fullName;

  const handleSignOut = () => {
    try {
      localStorage.removeItem('genz-work-os:inline-quick-log');
    } catch {
      // ignore storage errors
    }
    startSignOut(async () => {
      await signOutAction();
    });
  };
  const isAdmin = canManageOrganization({ role: user.role, status: 'active' });
  const isMgmt = canAccessManagementOverview({ role: user.role, status: 'active' });
  const secondaryItems = isMgmt
    ? isAdmin
      ? [...TEAM_AND_MANAGE_ITEMS, ADMIN_NAV_ITEM]
      : TEAM_AND_MANAGE_ITEMS
    : [TEAM_AND_MANAGE_ITEMS[0]!];

  const sidebarContent = (isCollapsed: boolean, closeMobile?: () => void) => (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          'border-genz-border-subtle flex h-16 shrink-0 items-center border-b px-3.5',
          isCollapsed ? 'justify-center px-2' : 'justify-between',
        )}
      >
        <Link href="/overview" onClick={closeMobile} className="min-w-0">
          <BrandMark compact={isCollapsed} size="sm" subtitle={organizationName} />
        </Link>
        {closeMobile ? (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={closeMobile}
            aria-label="Close navigation"
          >
            <X className="size-4" />
          </Button>
        ) : null}
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-6 overflow-y-auto px-2.5 py-4">
        <NavGroup
          items={WORKSPACE_NAV_ITEMS}
          pathname={pathname}
          collapsed={isCollapsed}
          onNavigate={closeMobile}
        />
        <NavGroup
          label={isMgmt ? 'Manage' : 'Directory'}
          items={secondaryItems}
          pathname={pathname}
          collapsed={isCollapsed}
          onNavigate={closeMobile}
        />
      </nav>

      <div className="border-t border-sidebar-border p-2.5 space-y-1">
        <NavGroup
          items={FOOTER_NAV_ITEMS}
          pathname={pathname}
          collapsed={isCollapsed}
          onNavigate={closeMobile}
        />
        {!closeMobile ? (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className={cn(
              'text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground mt-1 flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors',
              isCollapsed && 'justify-center px-2',
            )}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="size-4" />
            ) : (
              <>
                <PanelLeftClose className="size-4" />
                <span>Collapse</span>
              </>
            )}
          </button>
        ) : null}
      </div>
    </div>
  );

  return (
    <TooltipProvider>
      <div className="bg-background flex min-h-screen w-full">
        {/* Desktop persistent sidebar */}
        <aside
          className={cn(
            'bg-sidebar border-sidebar-border sticky top-0 hidden h-screen shrink-0 border-r transition-[width] duration-150 lg:block',
            collapsed ? 'w-[68px]' : 'w-60',
          )}
        >
          {sidebarContent(collapsed)}
        </aside>

        {/* Mobile slide-over drawer */}
        {mobileOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <button
              type="button"
              aria-label="Close navigation backdrop"
              className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="bg-sidebar border-r border-sidebar-border relative z-10 h-full w-64 shadow-xl">
              {sidebarContent(false, () => setMobileOpen(false))}
            </aside>
          </div>
        ) : null}

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="bg-genz-soft-white/90 border-genz-border-subtle sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b px-4 backdrop-blur-md sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <Button
                variant="ghost"
                size="icon-sm"
                className="lg:hidden"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
              >
                <Menu className="size-4" />
              </Button>
              <div className="min-w-0 leading-tight">
                <div className="font-display text-genz-dark-text truncate text-sm font-bold tracking-[-0.02em]">
                  {organizationName}
                </div>
                <div className="text-genz-muted hidden truncate text-[11px] sm:block">
                  {organizationTagline}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {headerAction}
              <ThemeToggle />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="hover:bg-accent flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-left transition-colors"
                  >
                    <UserAvatar name={user.fullName} src={user.avatarUrl} size="sm" />
                    <div className="hidden leading-tight sm:block">
                      <div className="text-genz-dark-text max-w-32 truncate text-xs font-medium">
                        {displayName}
                      </div>
                      <div className="text-genz-muted text-[10px]">
                        {user.jobTitle || ORG_ROLE_LABELS[user.role]}
                      </div>
                    </div>
                    <ChevronDown className="text-genz-muted hidden size-3.5 sm:block" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="space-y-0.5">
                    <div className="text-foreground truncate text-sm font-medium">
                      {user.fullName}
                    </div>
                    <div className="truncate text-xs font-normal">{user.email}</div>
                    <div className="text-muted-foreground text-[11px] font-normal">
                      {ORG_ROLE_LABELS[user.role]}
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/my/profile">
                      <UserCircle className="size-4" />
                      My Profile
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/settings">
                      <Settings className="size-4" />
                      Settings
                    </Link>
                  </DropdownMenuItem>
                  <InstallAppMenuItem />
                  {isAdmin ? (
                    <DropdownMenuItem asChild>
                      <Link href="/settings/admin">
                        <ShieldCheck className="size-4" />
                        Admin Console
                      </Link>
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={isSigningOut}
                    onSelect={(e) => {
                      e.preventDefault();
                      handleSignOut();
                    }}
                  >
                    {isSigningOut ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <LogOut className="size-4" />
                    )}
                    {isSigningOut ? 'Signing out...' : 'Sign out'}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 sm:px-7 sm:py-7 lg:px-8">
            {children}
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
