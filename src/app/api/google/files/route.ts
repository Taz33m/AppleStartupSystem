import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getGoogleTokens } from '@/lib/supabase/google-tokens';
import { 
  getCachedDriveContent, 
  cacheDriveContent, 
  clearDriveCache,
  type CachedFile 
} from '@/lib/supabase/drive-cache';

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  size?: string;
  webViewLink?: string;
  thumbnailLink?: string;
  parents?: string[];
}

interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  size?: string;
  webViewLink?: string;
  thumbnailLink?: string;
  type: 'folder' | 'document' | 'spreadsheet' | 'presentation' | 'pdf' | 'image' | 'other';
  children?: DriveItem[];
  parentId?: string;
}

function getFileType(mimeType: string): DriveItem['type'] {
  if (mimeType === 'application/vnd.google-apps.folder') return 'folder';
  if (mimeType.includes('document')) return 'document';
  if (mimeType.includes('spreadsheet')) return 'spreadsheet';
  if (mimeType.includes('presentation')) return 'presentation';
  if (mimeType.includes('pdf')) return 'pdf';
  if (mimeType.includes('image')) return 'image';
  return 'other';
}

// Build hierarchical tree from flat file list
function buildFileTree(files: any[]): DriveItem[] {
  const root: DriveItem[] = [];
  const map = new Map<string, DriveItem>();
  const pathMap = new Map<string, string>(); // id -> full path

  // First pass: create all items and build path map
  files.forEach((file: any) => {
    const type = getFileType(file.mimeType);
    const item: DriveItem = {
      id: file.id,
      name: file.name,
      mimeType: file.mimeType,
      modifiedTime: file.modifiedTime,
      size: file.size,
      webViewLink: file.webViewLink,
      thumbnailLink: file.thumbnailLink,
      type,
      children: type === 'folder' ? [] : undefined,
    };
    map.set(file.id, item);
    pathMap.set(file.id, file.path || file.name);
  });

  // Second pass: build hierarchy based on path
  files.forEach((file: any) => {
    const item = map.get(file.id)!;
    const path = file.path || file.name;
    const pathParts = path.split('/').filter(Boolean);
    
    if (pathParts.length === 1) {
      // Root level item
      root.push(item);
    } else {
      // Find parent folder
      const parentPath = pathParts.slice(0, -1).join('/');
      const parent = Array.from(map.values()).find(i => {
        const itemPath = pathMap.get(i.id);
        return itemPath === parentPath && i.type === 'folder';
      });
      
      if (parent && parent.children) {
        parent.children.push(item);
      } else {
        // Can't find parent, add to root
        root.push(item);
      }
    }
  });

  // Sort: folders first, then by name
  const sortItems = (items: DriveItem[]) => {
    items.sort((a, b) => {
      if (a.type === 'folder' && b.type !== 'folder') return -1;
      if (a.type !== 'folder' && b.type === 'folder') return 1;
      return a.name.localeCompare(b.name);
    });
    items.forEach(item => {
      if (item.children) sortItems(item.children);
    });
  };
  sortItems(root);

  return root;
}

// Fetch all files recursively from a folder
async function fetchAllFiles(
  accessToken: string,
  folderId: string,
  parentPath: string = ''
): Promise<Array<DriveFile & { path: string; depth: number }>> {
  const allFiles: Array<DriveFile & { path: string; depth: number }> = [];
  
  const query = `'${folderId}' in parents and trashed=false`;
  const url = new URL('https://www.googleapis.com/drive/v3/files');
  url.searchParams.set('q', query);
  url.searchParams.set('fields', 'files(id,name,mimeType,modifiedTime,size,webViewLink,thumbnailLink)');
  url.searchParams.set('orderBy', 'folder,name');
  url.searchParams.set('pageSize', '1000');

  const response = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch files: ${response.status}`);
  }

  const data = await response.json();
  const files: DriveFile[] = data.files || [];

  for (const file of files) {
    const currentPath = parentPath ? `${parentPath}/${file.name}` : file.name;
    const fileWithPath = { ...file, path: currentPath, depth: parentPath.split('/').filter(Boolean).length };
    allFiles.push(fileWithPath);
    
    if (file.mimeType === 'application/vnd.google-apps.folder') {
      // Recursively fetch from subfolder
      const subFiles = await fetchAllFiles(accessToken, file.id, currentPath);
      allFiles.push(...subFiles);
    }
  }

  return allFiles;
}

// List files from Google Drive (with caching)
export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth();
    
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const tokens = await getGoogleTokens(userId);
    
    if (!tokens) {
      return NextResponse.json(
        { error: 'Google Drive not connected', needsAuth: true },
        { status: 401 }
      );
    }

    if (Date.now() > tokens.expires_at) {
      return NextResponse.json(
        { error: 'Google token expired', needsAuth: true },
        { status: 401 }
      );
    }

    if (!tokens.folderId) {
      return NextResponse.json(
        { error: 'No folder selected', needsFolderSelection: true },
        { status: 400 }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const recursive = searchParams.get('recursive') !== 'false';
    const refresh = searchParams.get('refresh') === 'true'; // Force refresh

    // Check cache first (unless force refresh)
    if (!refresh && recursive) {
      const cached = await getCachedDriveContent(userId, tokens.folderId);
      if (cached) {
        console.log('[API /google/files] Serving from cache:', tokens.folderName);
        return NextResponse.json({ 
          files: cached.files,
          tree: cached.tree,
          folderName: cached.folderName,
          folderId: cached.folderId,
          fromCache: true,
          cachedAt: cached.cachedAt,
        });
      }
    }

    // Clear cache if forcing refresh
    if (refresh) {
      await clearDriveCache(userId, tokens.folderId);
      console.log('[API /google/files] Cache cleared for refresh');
    }

    console.log('[API /google/files] Fetching fresh data for folder:', tokens.folderName);

    let flatFiles: Array<DriveFile & { path: string; depth: number }>;
    if (recursive) {
      flatFiles = await fetchAllFiles(tokens.access_token, tokens.folderId);
    } else {
      const query = `'${tokens.folderId}' in parents and trashed=false`;
      const url = new URL('https://www.googleapis.com/drive/v3/files');
      url.searchParams.set('q', query);
      url.searchParams.set('fields', 'files(id,name,mimeType,modifiedTime,size,webViewLink,thumbnailLink)');
      url.searchParams.set('orderBy', 'folder,name');
      url.searchParams.set('pageSize', '100');

      const response = await fetch(url.toString(), {
        headers: {
          Authorization: `Bearer ${tokens.access_token}`,
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          return NextResponse.json(
            { error: 'Google token expired', needsAuth: true },
            { status: 401 }
          );
        }
        throw new Error('Failed to fetch files');
      }

      const data = await response.json();
      flatFiles = (data.files || []).map((f: DriveFile) => ({ 
        ...f, 
        path: f.name, 
        depth: 0 
      }));
    }

    // Build hierarchical tree
    const tree = buildFileTree(flatFiles);

    console.log('[API /google/files] Loaded', flatFiles.length, 'files, built tree with', tree.length, 'root items');

    // Convert to cached file format and save to cache
    if (recursive) {
      const cachedFiles: CachedFile[] = flatFiles.map(f => ({
        id: f.id,
        name: f.name,
        mimeType: f.mimeType,
        modifiedTime: f.modifiedTime,
        size: f.size,
        webViewLink: f.webViewLink,
        thumbnailLink: f.thumbnailLink,
        path: f.path,
        depth: f.depth,
      }));

      await cacheDriveContent(
        userId,
        tokens.folderId,
        tokens.folderName || 'Unknown Folder',
        cachedFiles,
        tree,
        [] // Will be populated by content API
      );
      console.log('[API /google/files] Cached for future use');
    }

    return NextResponse.json({ 
      files: flatFiles,
      tree,
      folderName: tokens.folderName,
      folderId: tokens.folderId,
      fromCache: false,
    });

  } catch (error: any) {
    console.error('[API /google/files] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch files' },
      { status: 500 }
    );
  }
}
