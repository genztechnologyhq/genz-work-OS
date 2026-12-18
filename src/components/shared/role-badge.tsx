import { Badge } from '@/components/ui/badge';
import { ORG_ROLE_LABELS, type MemberStatus, type OrgRole } from '@/lib/auth/permissions';

export function RoleBadge({ role }: { role: OrgRole }) {
  const variant =
    role === 'founder_admin'
      ? 'brand'
      : role === 'product_manager' || role === 'project_lead'
        ? 'secondary'
        : 'outline';

  return <Badge variant={variant}>{ORG_ROLE_LABELS[role]}</Badge>;
}

export function MemberStatusBadge({ status }: { status: MemberStatus }) {
  return (
    <Badge variant={status === 'active' ? 'success' : 'muted'}>
      {status === 'active' ? 'Active' : 'Deactivated'}
    </Badge>
  );
}
