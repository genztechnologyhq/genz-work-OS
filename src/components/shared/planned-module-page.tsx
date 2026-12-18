import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { ArrowLeft } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';

interface PlannedModulePageProps {
  title: string;
  description: string;
  phase: string;
  icon: LucideIcon;
  highlights: string[];
}

export function PlannedModulePage({
  title,
  description,
  phase,
  icon,
  highlights,
}: PlannedModulePageProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        badge={<Badge variant="muted">{phase}</Badge>}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href="/overview">
              <ArrowLeft className="size-3.5" />
              Back to Overview
            </Link>
          </Button>
        }
      />

      <EmptyState
        icon={icon}
        title={`${title} is scheduled for ${phase}`}
        description="Phase 1 establishes the authenticated workspace, database foundation, role-based access control, team directory, and invitations. Module business logic will be implemented in its approved phase."
      />

      <section className="bg-card rounded-xl border p-6">
        <h2 className="text-sm font-semibold tracking-tight">Planned scope ({phase})</h2>
        <ul className="text-muted-foreground mt-3 grid gap-2 text-sm sm:grid-cols-2">
          {highlights.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span className="bg-foreground/30 mt-2 size-1.5 shrink-0 rounded-full" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
