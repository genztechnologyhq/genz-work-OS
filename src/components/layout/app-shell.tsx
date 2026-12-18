'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronDown,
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
import {
  FOOTER_NAV_ITEMS,
  PERSONAL_NAV_ITEMS,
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
import { canManageOrganization, ORG_ROLE_LABELS, type OrgRole } from '@/lib/auth/permissions';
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

function isRouteActive(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  if (href === '/overview') return false;
  return pathname.startsWith(`${href}/`);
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
        <div className="text-muted-foreground px-2.5 pb-1 text-[11px] font-medium tracking-wider uppercase">
          {label}
        </div>
      ) : null}
      {items.map((item) => {
        const Icon = item.icon;
        const active = isRouteActive(pathname, item.href);
        const linkNode = (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              'group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
              active
                ? 'bg-sidebar-accent text-foreground'
                : 'text-sidebar-foreground/80 hover:bg-sidebar-accent/70 hover:text-foreground',
              collapsed && 'justify-center px-2',
            )}
          >
            <Icon
              className={cn(
                'size-4 shrink-0',
                active ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground',
              )}
              aria-hidden="true"
            />
            {!collapsed ? (
              <>
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.phaseBadge ? (
                  <span className="text-muted-foreground bg-background/70 border rounded px-1 py-0.5 font-mono text-[10px] leading-none">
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
  const displayName = user.displayName?.trim() || user.fullName;
  const isAdmin = canManageOrganization({ role: user.role, status: 'active' });

  const sidebarContent = (isCollapsed: boolean, closeMobile?: () => void) => (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          'flex h-14 shrink-0 items-center border-b border-sidebar-border px-3',
          isCollapsed ? 'justify-center' : 'justify-between',
        )}
      >
        <Link href="/overview" onClick={closeMobile} className="min-w-0">
          <BrandMark compact={isCollapsed} subtitle={organizationName} />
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

      <nav aria-label="Main navigation" className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
        <NavGroup
          label="Workspace"
          items={WORKSPACE_NAV_ITEMS}
          pathname={pathname}
          collapsed={isCollapsed}
          onNavigate={closeMobile}
        />
        <NavGroup
          label="Personal"
          items={PERSONAL_NAV_ITEMS}
          pathname={pathname}
          collapsed={isCollapsed}
          onNavigate={closeMobile}
        />
      </nav>

      <div className="border-t border-sidebar-border p-2.5 space-y-1">
        {isAdmin ? (
          <NavGroup
            items={[{ label: 'Admin', href: '/settings/admin', icon: ShieldCheck }]}
            pathname={pathname}
            collapsed={isCollapsed}
            onNavigate={closeMobile}
          />
        ) : null}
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
            'bg-sidebar border-r border-sidebar-border sticky top-0 hidden h-screen shrink-0 transition-[width] duration-150 lg:block',
            collapsed ? 'w-16' : 'w-60',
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
          <header className="bg-background/90 border-b sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 px-4 backdrop-blur-sm sm:px-6">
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
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium text-foreground">
                    {organizationName}
                  </span>
                  <span className="text-muted-foreground hidden text-xs sm:inline">·</span>
                  <span className="text-muted-foreground hidden truncate text-xs sm:inline">
                    {organizationTagline}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {headerAction}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="hover:bg-accent flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors"
                  >
                    <UserAvatar name={user.fullName} src={user.avatarUrl} size="sm" />
                    <div className="hidden leading-tight sm:block">
                      <div className="max-w-36 truncate text-xs font-medium text-foreground">
                        {displayName}
                      </div>
                      <div className="text-muted-foreground text-[11px]">
                        {user.jobTitle || ORG_ROLE_LABELS[user.role]}
                      </div>
                    </div>
                    <ChevronDown className="text-muted-foreground hidden size-3.5 sm:block" />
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
                  {isAdmin ? (
                    <DropdownMenuItem asChild>
                      <Link href="/settings/admin">
                        <ShieldCheck className="size-4" />
                        Admin Console
                      </Link>
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuSeparator />
                  <form action={signOutAction}>
                    <DropdownMenuItem asChild variant="destructive">
                      <button type="submit" className="w-full">
                        <LogOut className="size-4" />
                        Sign out
                      </button>
                    </DropdownMenuItem>
                  </form>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
            {children}
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
