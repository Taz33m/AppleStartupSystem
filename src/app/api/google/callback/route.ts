import { NextRequest, NextResponse } from 'next/server';
import { saveGoogleTokens } from '@/lib/supabase/google-tokens';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/api/google/callback';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get('code');
    const error = searchParams.get('error');
    const state = searchParams.get('state');

    console.log('[API /google/callback] Callback received');
    console.log('[API /google/callback] Error param:', error);
    console.log('[API /google/callback] Code present:', !!code);
    console.log('[API /google/callback] State present:', !!state);

    if (error) {
      console.error('[API /google/callback] Google OAuth error:', error);
      return NextResponse.redirect(new URL(`/dashboard?error=google_auth_failed&details=${error}`, request.url));
    }

    if (!code) {
      console.error('[API /google/callback] No code received');
      return NextResponse.redirect(new URL('/dashboard?error=no_code', request.url));
    }

    if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
      console.error('[API /google/callback] Missing Google credentials');
      return NextResponse.redirect(new URL('/dashboard?error=not_configured', request.url));
    }

    // Parse state to get userId
    let userId: string | null = null;
    try {
      if (state) {
        const stateData = JSON.parse(Buffer.from(state, 'base64').toString());
        userId = stateData.userId;
        console.log('[API /google/callback] UserId from state:', userId);
      }
    } catch (e) {
      console.error('[API /google/callback] Failed to parse state:', e);
    }

    if (!userId) {
      console.error('[API /google/callback] No userId in state');
      return NextResponse.redirect(new URL('/dashboard?error=invalid_state', request.url));
    }

    // Exchange code for tokens
    console.log('[API /google/callback] Exchanging code for tokens...');
    
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        code,
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: GOOGLE_REDIRECT_URI,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok) {
      console.error('[API /google/callback] Token exchange failed:', tokenData);
      return NextResponse.redirect(
        new URL(`/dashboard?error=token_exchange_failed&details=${tokenData.error_description || tokenData.error}`, request.url)
      );
    }

    console.log('[API /google/callback] Token exchange successful');
    console.log('[API /google/callback] Has access_token:', !!tokenData.access_token);
    console.log('[API /google/callback] Has refresh_token:', !!tokenData.refresh_token);
    console.log('[API /google/callback] Expires in:', tokenData.expires_in);

    // Calculate expiration time
    const expiresAt = Date.now() + (tokenData.expires_in * 1000);

    // Save tokens to database
    await saveGoogleTokens(userId, {
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token || '',  // May be missing if user already authorized before
      expires_at: expiresAt,
    });

    console.log('[API /google/callback] Tokens saved for user:', userId);

    // Redirect back to dashboard
    return NextResponse.redirect(new URL('/dashboard?google_connected=true', request.url));
  } catch (error: any) {
    console.error('[API /google/callback] Error:', error);
    return NextResponse.redirect(
      new URL(`/dashboard?error=callback_error&details=${error.message}`, request.url)
    );
  }
}
