import { Badge } from '@/components/ui/badge';
import type { AuditLogListItem } from '@/features/organization/queries';
import { formatDateTimeInOrgZone } from '@/lib/dates';

interface AuditLogTableProps {
  logs: AuditLogListItem[];
  orgTimezone: string;
}

export function AuditLogTable({ logs, orgTimezone }: AuditLogTableProps) {
  return (
    <div className="bg-card overflow-hidden rounded-xl border">
      <div className="border-b px-6 py-4">
        <h2 className="text-sm font-semibold tracking-tight">Governance audit log</h2>
        <p className="text-muted-foreground mt-0.5 text-xs">
          Append-only history of invitations, role changes, deactivations, and administrative
          events.
        </p>
      </div>
      {logs.length === 0 ? (
        <p className="text-muted-foreground px-6 py-10 text-center text-sm">
          No audit events recorded yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50 text-muted-foreground border-b text-xs">
              <tr>
                <th className="px-6 py-3 font-medium">When</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Actor</th>
                <th className="px-6 py-3 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-muted/30">
                  <td className="text-muted-foreground whitespace-nowrap px-6 py-3 text-xs tabular-nums">
                    {formatDateTimeInOrgZone(log.createdAt, orgTimezone)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className="font-mono text-[11px]">
                      {log.action}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium">{log.actorName}</td>
                  <td className="text-muted-foreground max-w-md truncate px-6 py-3 font-mono text-[11px]">
                    {JSON.stringify(log.details)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
