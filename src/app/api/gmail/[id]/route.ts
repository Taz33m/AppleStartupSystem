import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getGoogleTokens } from '@/lib/supabase/google-tokens';
import { getCachedGmailData, updateCachedEmail } from '@/lib/supabase/gmail-cache';

// GET - Get specific email
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { id } = await params;

    // Check cache first
    const cached = await getCachedGmailData(userId);
    const cachedEmail = cached?.emails.find(e => e.id === id);
    
    if (cachedEmail) {
      return NextResponse.json({ email: cachedEmail, fromCache: true });
    }

    const tokens = await getGoogleTokens(userId);
    if (!tokens) {
      return NextResponse.json({ error: 'Google not connected' }, { status: 401 });
    }

    // Fetch from Gmail API
    const response = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`,
      {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      }
    );

    if (!response.ok) {
      return NextResponse.json({ error: 'Failed to fetch email' }, { status: response.status });
    }

    const message = await response.json();
    const email = parseEmailMessage(message);

    return NextResponse.json({ email, fromCache: false });

  } catch (error: any) {
    console.error('[API /gmail/[id]] Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// PATCH - Modify email (mark as read, archive, etc.)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { id } = await params;
    const { markAsRead, archive, addLabel, removeLabel } = await request.json();

    const tokens = await getGoogleTokens(userId);
    if (!tokens) {
      return NextResponse.json({ error: 'Google not connected' }, { status: 401 });
    }

    const modifyBody: any = {};

    if (markAsRead) {
      modifyBody.removeLabelIds = ['UNREAD'];
    }

    if (archive) {
      modifyBody.removeLabelIds = ['INBOX'];
    }

    if (addLabel) {
      modifyBody.addLabelIds = [addLabel];
    }

    if (removeLabel) {
      modifyBody.removeLabelIds = [removeLabel];
    }

    const response = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}/modify`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokens.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(modifyBody),
      }
    );

    if (!response.ok) {
      return NextResponse.json({ error: 'Failed to modify email' }, { status: response.status });
    }

    // Update cache
    if (markAsRead) {
      await updateCachedEmail(userId, id, { hasBeenRead: true });
    }

    return NextResponse.json({ success: true });

  } catch (error: any) {
    console.error('[API /gmail/[id]] PATCH Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

function parseEmailMessage(message: any) {
  const payload = message.payload;
  const headers = payload?.headers || [];

  const getHeader = (name: string) => {
    const header = headers.find((h: any) => h.name.toLowerCase() === name.toLowerCase());
    return header?.value || '';
  };

  const email: any = {
    id: message.id,
    threadId: message.threadId,
    snippet: message.snippet || '',
    sender: getHeader('from'),
    recipient: getHeader('to'),
    subject: getHeader('subject'),
    date: getHeader('date'),
    timestamp: parseDate(getHeader('date')),
    bodyText: '',
    bodyHtml: '',
    attachments: [],
    summary: '',
    priority: null,
    eventsExtracted: [],
    summaryGenerated: false,
    hasBeenRead: !message.labelIds?.includes('UNREAD'),
    labels: message.labelIds || [],
    processedAt: new Date().toISOString(),
  };

  extractParts(payload, email);
  return email;
}

function extractParts(payload: any, email: any) {
  if (!payload) return;

  const processPart = (part: any) => {
    const mimeType = part.mimeType || '';

    if (mimeType === 'text/plain' && part.body?.data) {
      email.bodyText = decodeBase64(part.body.data);
    } else if (mimeType === 'text/html' && part.body?.data) {
      email.bodyHtml = decodeBase64(part.body.data);
    } else if (part.filename && part.body?.attachmentId) {
      email.attachments.push({
        filename: part.filename,
        sizeBytes: parseInt(part.body.size || '0'),
        mimeType: mimeType,
        attachmentId: part.body.attachmentId,
      });
    }

    if (part.parts) {
      part.parts.forEach(processPart);
    }
  };

  if (payload.parts) {
    payload.parts.forEach(processPart);
  } else {
    processPart(payload);
  }
}

function decodeBase64(data: string): string {
  try {
    return Buffer.from(data.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf-8');
  } catch {
    return '';
  }
}

function parseDate(dateStr: string): string {
  try {
    return new Date(dateStr).toISOString();
  } catch {
    return dateStr;
  }
}
