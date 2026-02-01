import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getGoogleTokens, updateGoogleFolder } from '@/lib/supabase/google-tokens';

// List folders from Google Drive
export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth();
    
    console.log('[API /google/folders] userId:', userId);
    
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    // Get stored tokens
    const tokens = await getGoogleTokens(userId);
    
    if (!tokens) {
      console.log('[API /google/folders] No tokens found');
      return NextResponse.json(
        { error: 'Google Drive not connected', needsAuth: true },
        { status: 401 }
      );
    }

    // Check if token is expired
    if (Date.now() > tokens.expires_at) {
      console.log('[API /google/folders] Token expired');
      return NextResponse.json(
        { error: 'Google token expired', needsAuth: true },
        { status: 401 }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const parentId = searchParams.get('parentId') || 'root';

    console.log('[API /google/folders] Fetching folders for parent:', parentId);

    // Fetch folders from Google Drive
    const query = `'${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const url = new URL('https://www.googleapis.com/drive/v3/files');
    url.searchParams.set('q', query);
    url.searchParams.set('fields', 'files(id,name,mimeType,modifiedTime)');
    url.searchParams.set('orderBy', 'name');
    url.searchParams.set('pageSize', '100');

    const response = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${tokens.access_token}`,
      },
    });

    console.log('[API /google/folders] Google API response:', response.status);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error('[API /google/folders] Google API error:', errorData);
      
      if (response.status === 401) {
        return NextResponse.json(
          { error: 'Google token invalid', needsAuth: true },
          { status: 401 }
        );
      }
      throw new Error(errorData.error?.message || 'Failed to fetch folders');
    }

    const data = await response.json();
    console.log('[API /google/folders] Folders found:', data.files?.length || 0);
    
    return NextResponse.json({ 
      folders: data.files || [],
      selectedFolderId: tokens.folderId,
      selectedFolderName: tokens.folderName,
    });
  } catch (error: any) {
    console.error('[API /google/folders] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch folders' },
      { status: 500 }
    );
  }
}

// Save selected folder
export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();
    
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { folderId, folderName } = await request.json();

    if (!folderId) {
      return NextResponse.json({ error: 'Folder ID required' }, { status: 400 });
    }

    console.log('[API /google/folders POST] Selecting folder:', folderName, folderId);

    await updateGoogleFolder(userId, folderId, folderName || 'Unknown Folder');

    return NextResponse.json({ 
      success: true, 
      folderId, 
      folderName,
      message: `Folder "${folderName}" selected as your workspace`
    });
  } catch (error: any) {
    console.error('[API /google/folders POST] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to save folder selection' },
      { status: 500 }
    );
  }
}
