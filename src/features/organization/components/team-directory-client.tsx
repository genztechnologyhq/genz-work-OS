'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { MapPin, Search, Users } from 'lucide-react';

import { EmptyState } from '@/components/shared/empty-state';
import { MemberStatusBadge, RoleBadge } from '@/components/shared/role-badge';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { TeamMemberRecord } from '@/features/organization/queries';
import { ORG_ROLE_LABELS, ORG_ROLES } from '@/lib/auth/permissions';

interface TeamDirectoryClientProps {
  members: TeamMemberRecord[];
  isAdmin: boolean;
}

export function TeamDirectoryClient({ members, isAdmin }: TeamDirectoryClientProps) {
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [skillFilter, setSkillFilter] = useState<string>('all');
  const [showInactive, setShowInactive] = useState(false);

  const availableDepartments = useMemo(() => {
    const names = new Set<string>();
    for (const member of members) {
      if (member.department?.trim()) names.add(member.department.trim());
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [members]);

  const availableSkills = useMemo(() => {
    const names = new Set<string>();
    for (const member of members) {
      for (const skill of member.skills) {
        names.add(skill.name);
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [members]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return members.filter((member) => {
      if (!showInactive && member.status !== 'active') return false;
      if (roleFilter !== 'all' && member.role !== roleFilter) return false;
      if (departmentFilter !== 'all' && (member.department?.trim() || '') !== departmentFilter) {
        return false;
      }
      if (skillFilter !== 'all' && !member.skills.some((s) => s.name === skillFilter)) return false;
      if (!needle) return true;

      const haystack = [
        member.fullName,
        member.displayName ?? '',
        member.email,
        member.jobTitle ?? '',
        member.department ?? '',
        member.specialization ?? '',
        ORG_ROLE_LABELS[member.role],
        ...member.skills.map((s) => s.name),
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(needle);
    });
  }, [members, query, roleFilter, departmentFilter, skillFilter, showInactive]);

  const inactiveCount = useMemo(
    () => members.filter((m) => m.status === 'deactivated').length,
    [members],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, role, specialization, or skill..."
            className="pl-9"
            aria-label="Search team directory"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {availableDepartments.length > 0 ? (
            <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
              <SelectTrigger className="w-40" aria-label="Filter by team">
                <SelectValue placeholder="All teams" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All teams</SelectItem>
                {availableDepartments.map((dept) => (
                  <SelectItem key={dept} value={dept}>
                    {dept}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-44" aria-label="Filter by role">
              <SelectValue placeholder="All roles" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All roles</SelectItem>
              {ORG_ROLES.map((role) => (
                <SelectItem key={role} value={role}>
                  {ORG_ROLE_LABELS[role]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {availableSkills.length > 0 ? (
            <Select value={skillFilter} onValueChange={setSkillFilter}>
              <SelectTrigger className="w-44" aria-label="Filter by skill">
                <SelectValue placeholder="All skills" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All skills</SelectItem>
                {availableSkills.map((skill) => (
                  <SelectItem key={skill} value={skill}>
                    {skill}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          {isAdmin && inactiveCount > 0 ? (
            <button
              type="button"
              onClick={() => setShowInactive((prev) => !prev)}
              className="border-input bg-background hover:bg-accent h-9 cursor-pointer rounded-md border px-3 text-xs font-medium transition-colors"
            >
              {showInactive ? 'Hide former' : `Show former (${inactiveCount})`}
            </button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No matching team members"
          description={
            members.length === 0
              ? 'Invite your GenZ teammates from the Admin Console to build the team directory.'
              : 'Try clearing your search or switching role and skill filters.'
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((member) => (
            <Link
              key={member.memberId}
              href={`/team/${member.userId}`}
              className="bg-genz-surface border-genz-border-subtle hover:border-genz-border-lavender group flex h-full flex-col justify-between gap-4 rounded-2xl border p-5 transition-[border-color]"
            >
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <UserAvatar name={member.fullName} src={member.avatarUrl} size="lg" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <h2 className="group-hover:text-brand truncate text-sm font-semibold tracking-tight transition-colors">
                      {member.fullName}
                    </h2>
                    <p className="text-muted-foreground truncate text-xs">
                      {member.jobTitle || member.specialization || ORG_ROLE_LABELS[member.role]}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <RoleBadge role={member.role} />
                      {member.status === 'deactivated' ? (
                        <MemberStatusBadge status={member.status} />
                      ) : null}
                    </div>
                  </div>
                </div>

                {member.bio ? (
                  <p className="text-muted-foreground line-clamp-2 text-xs leading-relaxed">
                    {member.bio}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2.5 border-t pt-3">
                {member.skills.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {member.skills.slice(0, 4).map((skill) => (
                      <Badge key={skill.skillId} variant="muted" className="text-[11px]">
                        {skill.name}
                      </Badge>
                    ))}
                    {member.skills.length > 4 ? (
                      <Badge variant="outline" className="text-[11px]">
                        +{member.skills.length - 4}
                      </Badge>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-[11px]">No skills listed yet</p>
                )}

                <div className="text-muted-foreground flex items-center justify-between text-[11px]">
                  <span className="truncate">{member.department || 'GenZ Team'}</span>
                  {member.location ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3" />
                      {member.location}
                    </span>
                  ) : null}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
