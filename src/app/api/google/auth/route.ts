import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { createOAuthState } from '@/lib/google/oauth-state';

// Google OAuth configuration
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/api/google/callback';

// Required scopes for Google Drive + Gmail access
const SCOPES = [
  'https://www.googleapis.com/auth/drive.readonly',  // Read files
  'https://www.googleapis.com/auth/drive.file',      // Create/edit files
  'https://www.googleapis.com/auth/documents',       // Create/edit Google Docs
  'https://www.googleapis.com/auth/spreadsheets',    // Create/edit Google Sheets
  'https://www.googleapis.com/auth/presentations',   // Create/edit Google Slides
  'https://www.googleapis.com/auth/gmail.readonly',  // Read emails
  'https://www.googleapis.com/auth/gmail.modify',    // Modify emails (labels, archive)
  'https://www.googleapis.com/auth/gmail.send',      // Send emails
  'https://www.googleapis.com/auth/gmail.labels',    // Manage labels
].join(' ');

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth();
    
    if (!userId) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    if (!GOOGLE_CLIENT_ID) {
      return NextResponse.json(
        { error: 'Google OAuth not configured. Set GOOGLE_CLIENT_ID in .env' },
        { status: 500 }
      );
    }

    // Build the OAuth URL with a signed, expiring state parameter.
    const state = createOAuthState(userId);
    
    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', GOOGLE_CLIENT_ID);
    authUrl.searchParams.set('redirect_uri', GOOGLE_REDIRECT_URI);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', SCOPES);
    authUrl.searchParams.set('access_type', 'offline');  // CRITICAL: Get refresh token
    authUrl.searchParams.set('prompt', 'consent');        // CRITICAL: Always show consent to get refresh token
    authUrl.searchParams.set('state', state);

    console.log('[API /google/auth] Redirecting to Google OAuth for user:', userId);
    console.log('[API /google/auth] Redirect URI:', GOOGLE_REDIRECT_URI);
    console.log('[API /google/auth] Scopes:', SCOPES);

    return NextResponse.json({ authUrl: authUrl.toString() });
  } catch (error: any) {
    console.error('[API /google/auth] Error:', error);
    return NextResponse.json(
      { error: 'Failed to initiate OAuth' },
      { status: 500 }
    );
  }
}
