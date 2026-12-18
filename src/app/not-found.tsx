import Link from 'next/link';
import { FileQuestion } from 'lucide-react';

import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="bg-background flex min-h-screen flex-col items-center justify-center px-6 py-16 text-center">
      <div className="bg-secondary text-muted-foreground mb-5 flex size-12 items-center justify-center rounded-xl border">
        <FileQuestion className="size-6" />
      </div>
      <h1 className="text-xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-muted-foreground mt-2 max-w-md text-sm leading-relaxed">
        The page you requested does not exist or you may not have access to it.
      </p>
      <div className="mt-6">
        <Button asChild>
          <Link href="/overview">Return to Overview</Link>
        </Button>
      </div>
    </main>
  );
}
