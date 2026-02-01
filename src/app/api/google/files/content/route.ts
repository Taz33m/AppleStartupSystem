import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getGoogleTokens } from '@/lib/supabase/google-tokens';
import { 
  getCachedDriveContent, 
  cacheDriveContent,
  getCachedFileContent,
  cacheFileContent 
} from '@/lib/supabase/drive-cache';

// Fetch file content from Google Drive and parse with Reducto
export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth();
    
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const fileId = searchParams.get('fileId');
    const mimeType = searchParams.get('mimeType');
    const skipCache = searchParams.get('skipCache') === 'true';

    if (!fileId) {
      return NextResponse.json({ error: 'File ID required' }, { status: 400 });
    }

    const tokens = await getGoogleTokens(userId);
    
    if (!tokens || Date.now() > tokens.expires_at) {
      return NextResponse.json({ error: 'Google Drive not connected', needsAuth: true }, { status: 401 });
    }

    // Check cache first (unless skipCache)
    if (!skipCache && tokens.folderId) {
      const cachedContent = await getCachedFileContent(userId, tokens.folderId, fileId);
      if (cachedContent) {
        console.log('[API /google/files/content] Serving from cache:', fileId);
        return NextResponse.json({
          success: true,
          content: cachedContent,
          type: 'text',
          fromCache: true,
        });
      }
    }

    console.log('[API /google/files/content] Fetching file:', fileId, 'type:', mimeType);

    // For Google Workspace files (Docs, Sheets, Slides), export as PDF or text
    let exportUrl: string;
    let isExport = false;

    if (mimeType?.includes('document')) {
      exportUrl = `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=text/plain`;
      isExport = true;
    } else if (mimeType?.includes('spreadsheet')) {
      exportUrl = `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=text/csv`;
      isExport = true;
    } else if (mimeType?.includes('presentation')) {
      exportUrl = `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=text/plain`;
      isExport = true;
    } else {
      // For binary files (PDFs, images), get download URL
      exportUrl = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;
    }

    // Fetch file content
    const fileResponse = await fetch(exportUrl, {
      headers: {
        Authorization: `Bearer ${tokens.access_token}`,
      },
    });

    if (!fileResponse.ok) {
      console.error('[API /google/files/content] Failed to fetch file:', fileResponse.status);
      return NextResponse.json(
        { error: `Failed to fetch file: ${fileResponse.statusText}` },
        { status: fileResponse.status }
      );
    }

    const contentType = fileResponse.headers.get('content-type') || '';
    
    // If it's text/csv, parse it
    if (contentType.includes('text') || contentType.includes('csv')) {
      const text = await fileResponse.text();
      console.log('[API /google/files/content] Got text content, length:', text.length);
      
      // Cache the content
      if (tokens.folderId) {
        await cacheFileContent(userId, tokens.folderId, fileId, text);
        console.log('[API /google/files/content] Cached file content');
      }
      
      return NextResponse.json({
        success: true,
        content: text,
        type: 'text',
        length: text.length,
        fromCache: false,
      });
    }

    // For binary files (PDFs, images), we need to use Reducto
    // First, get the file metadata to get webContentLink
    const metadataResponse = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?fields=webContentLink,name`, {
      headers: {
        Authorization: `Bearer ${tokens.access_token}`,
      },
    });

    if (!metadataResponse.ok) {
      return NextResponse.json({ error: 'Failed to get file metadata' }, { status: 500 });
    }

    const metadata = await metadataResponse.json();
    console.log('[API /google/files/content] File name:', metadata.name);

    // For PDFs and images, use Reducto to parse
    if (mimeType?.includes('pdf') || mimeType?.includes('image')) {
      console.log('[API /google/files/content] Using Reducto to parse file...');
      
      // Download file content as base64 or arraybuffer
      const downloadResponse = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
        headers: {
          Authorization: `Bearer ${tokens.access_token}`,
        },
      });

      if (!downloadResponse.ok) {
        return NextResponse.json({ error: 'Failed to download file' }, { status: 500 });
      }

      const arrayBuffer = await downloadResponse.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString('base64');

      // Use Reducto to parse the document
      const reductoResponse = await fetch('https://api.reducto.ai/v1/parse', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.REDUCTO_API_KEY}`,
        },
        body: JSON.stringify({
          file_url: `data:${mimeType};base64,${base64}`,
          extraction_type: 'all',
        }),
      });

      if (!reductoResponse.ok) {
        const errorData = await reductoResponse.json().catch(() => ({}));
        console.error('[API /google/files/content] Reducto error:', errorData);
        return NextResponse.json({
          success: false,
          error: 'Failed to parse document with Reducto',
          details: errorData,
        }, { status: 500 });
      }

      const reductoData = await reductoResponse.json();
      console.log('[API /google/files/content] Reducto parsed successfully');

      const parsedContent = reductoData.data?.text || '';
      
      // Cache the parsed content
      if (tokens.folderId) {
        await cacheFileContent(userId, tokens.folderId, fileId, parsedContent);
      }

      return NextResponse.json({
        success: true,
        content: parsedContent,
        type: 'parsed',
        source: 'reducto',
        fromCache: false,
        metadata: {
          name: metadata.name,
          tables: reductoData.data?.tables || [],
          formFields: reductoData.data?.formFields || [],
        },
      });
    }

    // Default: return download link
    return NextResponse.json({
      success: true,
      downloadUrl: metadata.webContentLink,
      type: 'link',
    });

  } catch (error: any) {
    console.error('[API /google/files/content] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch file content' },
      { status: 500 }
    );
  }
}

// POST to analyze multiple files with caching
export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();
    
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    let body;
    try {
      body = await request.json();
    } catch (e) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const { fileIds, skipCache } = body;

    if (!fileIds || !Array.isArray(fileIds) || fileIds.length === 0) {
      console.log('[API /google/files/content] Missing fileIds:', fileIds);
      return NextResponse.json({ error: 'File IDs required', received: body }, { status: 400 });
    }

    const tokens = await getGoogleTokens(userId);
    
    if (!tokens) {
      return NextResponse.json({ error: 'Google Drive not connected' }, { status: 401 });
    }

    console.log('[API /google/files/content] Analyzing', fileIds.length, 'files');

    // Check if we have cached indexed content
    if (!skipCache && tokens.folderId) {
      const cached = await getCachedDriveContent(userId, tokens.folderId);
      if (cached?.indexedContent && cached.indexedContent.length > 0) {
        console.log('[API /google/files/content] Serving indexed content from cache');
        
        // Filter to only requested files
        const cachedFiles = cached.indexedContent.filter(
          item => fileIds.includes(item.fileId)
        );
        
        if (cachedFiles.length === fileIds.length) {
          return NextResponse.json({
            success: true,
            files: cachedFiles,
            totalFiles: cachedFiles.length,
            fromCache: true,
          });
        }
      }
    }

    // Fetch and parse all files
    const fileContents: Array<{ 
      fileId: string;
      name: string; 
      content: string; 
      type: string;
      fileType?: string;
      lastModified?: string;
    }> = [];

    for (const fileId of fileIds.slice(0, 5)) { // Limit to 5 files
      try {
        // Check file content cache first
        if (!skipCache && tokens.folderId) {
          const cachedContent = await getCachedFileContent(userId, tokens.folderId, fileId);
          if (cachedContent) {
            fileContents.push({
              fileId,
              name: 'Cached File',
              content: cachedContent,
              type: 'text/csv',
            });
            continue;
          }
        }

        // Get file metadata
        const metadataRes = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?fields=name,mimeType,modifiedTime`, {
          headers: { Authorization: `Bearer ${tokens.access_token}` },
        });
        
        if (!metadataRes.ok) continue;
        
        const metadata = await metadataRes.json();
        
        // Fetch content based on type
        let content = '';
        
        if (metadata.mimeType?.includes('document')) {
          const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=text/plain`, {
            headers: { Authorization: `Bearer ${tokens.access_token}` },
          });
          if (res.ok) content = await res.text();
        } else if (metadata.mimeType?.includes('spreadsheet')) {
          const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=text/csv`, {
            headers: { Authorization: `Bearer ${tokens.access_token}` },
          });
          if (res.ok) content = await res.text();
        }
        
        if (content) {
          // Cache the content
          if (tokens.folderId) {
            await cacheFileContent(userId, tokens.folderId, fileId, content);
          }

          fileContents.push({
            fileId,
            name: metadata.name,
            content: content.slice(0, 10000), // Limit content length
            type: metadata.mimeType,
            fileType: metadata.mimeType,
            lastModified: metadata.modifiedTime,
          });
        }
      } catch (e) {
        console.error('Failed to fetch file:', fileId, e);
      }
    }

    // Cache the indexed content
    if (tokens.folderId && fileContents.length > 0) {
      const cached = await getCachedDriveContent(userId, tokens.folderId);
      const indexedContent = fileContents.map(f => ({
        fileId: f.fileId,
        fileName: f.name,
        fileType: f.type,
        content: f.content,
        lastModified: f.lastModified || new Date().toISOString(),
      }));

      await cacheDriveContent(
        userId,
        tokens.folderId,
        cached?.folderName || 'Unknown Folder',
        cached?.files || [],
        cached?.tree || [],
        indexedContent
      );
      console.log('[API /google/files/content] Cached indexed content');
    }

    return NextResponse.json({
      success: true,
      files: fileContents,
      totalFiles: fileContents.length,
      fromCache: false,
    });

  } catch (error: any) {
    console.error('[API /google/files/content] POST Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
