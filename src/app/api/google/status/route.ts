import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getGoogleTokens, deleteGoogleTokens } from '@/lib/supabase/google-tokens';

export async function GET() {
  try {
    const { userId } = await auth();
    
    console.log('[API /google/status] Checking status for user:', userId);
    
    if (!userId) {
      return NextResponse.json({ 
        connected: false,
        needsAuth: true,
        error: 'Not authenticated',
      });
    }

    // Check for stored tokens
    const tokens = await getGoogleTokens(userId);
    
    console.log('[API /google/status] Tokens found:', tokens ? 'yes' : 'no');
    
    if (!tokens) {
      console.log('[API /google/status] No tokens - needs OAuth');
      return NextResponse.json({
        connected: false,
        needsAuth: true,
        message: 'Please connect your Google Drive',
      });
    }

    // Check if token is expired
    const isExpired = Date.now() > tokens.expires_at;
    console.log('[API /google/status] Token expired:', isExpired, 'Expires at:', new Date(tokens.expires_at).toISOString());

    if (isExpired) {
      // Token expired - need to re-authenticate
      console.log('[API /google/status] Token expired, needs re-auth');
      return NextResponse.json({
        connected: false,
        needsAuth: true,
        expired: true,
        message: 'Google Drive connection expired. Please reconnect.',
      });
    }

    // Valid token exists
    console.log('[API /google/status] Connected! Folder:', tokens.folderName);
    
    return NextResponse.json({
      connected: true,
      needsAuth: false,
      folderSelected: !!tokens.folderId,
      folderId: tokens.folderId,
      folderName: tokens.folderName,
      connectedAt: tokens.connectedAt,
      expiresAt: tokens.expires_at,
    });
  } catch (error: any) {
    console.error('[API /google/status] Error:', error);
    return NextResponse.json({
      connected: false,
      needsAuth: true,
      error: 'Failed to check status',
    });
  }
}

// Disconnect - delete stored tokens
export async function DELETE() {
  try {
    const { userId } = await auth();
    
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    console.log('[API /google/status] Disconnecting user:', userId);
    
    await deleteGoogleTokens(userId);

    return NextResponse.json({ 
      success: true, 
      message: 'Google Drive disconnected' 
    });
  } catch (error: any) {
    console.error('[API /google/status] Disconnect error:', error);
    return NextResponse.json({ error: 'Failed to disconnect' }, { status: 500 });
  }
}
