import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getGoogleTokens } from '@/lib/supabase/google-tokens';
import { getCachedGmailData, cacheGmailData, clearGmailCache } from '@/lib/supabase/gmail-cache';

// GET - List emails (with caching)
export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const tokens = await getGoogleTokens(userId);
    if (!tokens || Date.now() > tokens.expires_at) {
      return NextResponse.json({ error: 'Google not connected', needsAuth: true }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const refresh = searchParams.get('refresh') === 'true';
    const limit = parseInt(searchParams.get('limit') || '50');
    const label = searchParams.get('label') || 'INBOX';
    const query = searchParams.get('q') || '';

    // Check cache first
    if (!refresh) {
      const cached = await getCachedGmailData(userId);
      if (cached) {
        console.log('[API /gmail] Serving from cache');
        return NextResponse.json({
          emails: cached.emails.slice(0, limit),
          total: cached.totalEmails,
          unread: cached.unreadCount,
          fromCache: true,
          cachedAt: cached.cachedAt,
        });
      }
    }

    // Clear cache if forcing refresh
    if (refresh) {
      await clearGmailCache(userId);
    }

    console.log('[API /gmail] Fetching fresh emails from Gmail API');

    // Build search query
    let gmailQuery = `in:${label}`;
    if (query) {
      gmailQuery += ` ${query}`;
    }

    // Fetch email list from Gmail API
    const listResponse = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(gmailQuery)}&maxResults=${limit}`,
      {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      }
    );

    if (!listResponse.ok) {
      if (listResponse.status === 401) {
        return NextResponse.json({ error: 'Token expired', needsAuth: true }, { status: 401 });
      }
      throw new Error(`Gmail API error: ${listResponse.statusText}`);
    }

    const listData = await listResponse.json();
    const messages = listData.messages || [];

    // Fetch full details for each email
    const emails = await Promise.all(
      messages.map(async (msg: { id: string; threadId: string }) => {
        try {
          const detailResponse = await fetch(
            `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=full`,
            {
              headers: { Authorization: `Bearer ${tokens.access_token}` },
            }
          );

          if (!detailResponse.ok) return null;

          const message = await detailResponse.json();
          return parseEmailMessage(message);
        } catch (e) {
          console.error('Failed to fetch email:', msg.id, e);
          return null;
        }
      })
    );

    // Filter out failed fetches
    const validEmails = emails.filter(Boolean);

    // Get user's email address
    const profileResponse = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/profile',
      {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      }
    );
    const profile = profileResponse.ok ? await profileResponse.json() : { emailAddress: '' };

    // Cache the results
    await cacheGmailData(userId, profile.emailAddress, validEmails);

    return NextResponse.json({
      emails: validEmails,
      total: validEmails.length,
      unread: validEmails.filter((e: any) => !e.hasBeenRead).length,
      fromCache: false,
    });

  } catch (error: any) {
    console.error('[API /gmail] Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// Parse Gmail API message to our format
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

  // Extract body and attachments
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
