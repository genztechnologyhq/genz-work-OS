import Link from 'next/link';
import { ArrowRight, Megaphone, Pin } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { AnnouncementItem } from '@/features/announcements/queries';
import { ANNOUNCEMENT_PRIORITY_LABELS } from '@/features/announcements/schemas';

export function HomeAnnouncementsStrip({ items }: { items: AnnouncementItem[] }) {
  if (items.length === 0) return null;

  return (
    <Card className="border-primary/25 bg-primary/[0.02]">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Megaphone className="size-4 text-primary" />
          Team Announcements
        </CardTitle>
        <Link href="/announcements" className="genz-link-wipe text-[11px]">
          View all
          <ArrowRight className="size-3" />
        </Link>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {items.slice(0, 2).map((item) => (
          <Link
            key={item.id}
            href="/announcements"
            className="hover:bg-genz-stone/70 block rounded-lg border border-border/60 bg-background/70 px-3 py-2 transition-[background-color]"
          >
            <div className="flex flex-wrap items-center gap-2">
              {item.isPinned ? <Pin className="size-3 text-primary" /> : null}
              <span className="text-sm font-semibold">{item.title}</span>
              <Badge variant={item.priority === 'urgent' ? 'destructive' : 'secondary'} className="text-[10px]">
                {ANNOUNCEMENT_PRIORITY_LABELS[item.priority]}
              </Badge>
              {item.targetDepartment ? (
                <Badge variant="outline" className="text-[10px]">
                  {item.targetDepartment}
                </Badge>
              ) : null}
            </div>
            <p className="text-genz-muted mt-1 line-clamp-1 text-xs">{item.body}</p>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
