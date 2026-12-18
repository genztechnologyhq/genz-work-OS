import { NextResponse, type NextRequest } from 'next/server';

import { isSupabaseConfigured } from '@/lib/env';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isImageMime } from '@/lib/files';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ attachmentId: string }> },
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Not configured' }, { status: 503 });
  }

  const { attachmentId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(attachmentId)) {
    return NextResponse.json({ error: 'Invalid attachment id' }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // RLS ensures caller can view the underlying project/task/milestone entity
  const { data: attachment } = await supabase
    .from('attachments')
    .select('id, kind, bucket, storage_path, external_url, title, mime_type')
    .eq('id', attachmentId)
    .maybeSingle();

  if (!attachment) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  if (attachment.kind === 'link' && attachment.external_url) {
    return NextResponse.redirect(attachment.external_url);
  }

  if (!attachment.bucket || !attachment.storage_path) {
    return NextResponse.json({ error: 'File unavailable' }, { status: 404 });
  }

  const options = isImageMime(attachment.mime_type)
    ? undefined
    : { download: attachment.title || true };

  const { data: signed, error } = await supabase.storage
    .from(attachment.bucket)
    .createSignedUrl(attachment.storage_path, 90, options);

  if (error || !signed?.signedUrl) {
    return NextResponse.json({ error: 'Unable to issue signed URL' }, { status: 500 });
  }

  return NextResponse.redirect(signed.signedUrl);
}
