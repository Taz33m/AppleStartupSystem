// Drive cache using Supabase (replaces MongoDB)
import { getServiceSupabase } from './google-tokens';

export interface CachedFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  size?: string;
  webViewLink?: string;
  thumbnailLink?: string;
  path: string;
  depth: number;
  content?: string;
  contentFetchedAt?: string;
}

export interface DriveCache {
  userId: string;
  folderId: string;
  folderName: string;
  files: CachedFile[];
  tree: any[];
  indexedContent: Array<{
    fileId: string;
    fileName: string;
    fileType: string;
    content: string;
    lastModified: string;
  }>;
  cachedAt: string;
  expiresAt: string;
}

const CACHE_TTL_HOURS = 24;

// Get cached drive content
export async function getCachedDriveContent(
  userId: string, 
  folderId: string
): Promise<DriveCache | null> {
  const supabase = getServiceSupabase();
  
  const { data, error } = await supabase
    .from('drive_cache')
    .select('*')
    .eq('user_id', userId)
    .eq('folder_id', folderId)
    .gt('expires_at', new Date().toISOString())
    .single();
  
  if (error || !data) {
    if (error?.code !== 'PGRST116') {
      console.error('[Supabase DriveCache] Error:', error);
    }
    return null;
  }
  
  console.log('[Supabase DriveCache] Cache hit for folder:', folderId);
  
  return {
    userId: data.user_id,
    folderId: data.folder_id,
    folderName: data.folder_name,
    files: data.files || [],
    tree: data.tree || [],
    indexedContent: data.indexed_content || [],
    cachedAt: data.created_at,
    expiresAt: data.expires_at,
  };
}

// Save drive content to cache
export async function cacheDriveContent(
  userId: string,
  folderId: string,
  folderName: string,
  files: CachedFile[],
  tree: any[],
  indexedContent: DriveCache['indexedContent']
): Promise<void> {
  const supabase = getServiceSupabase();
  
  const now = new Date();
  const expiresAt = new Date(now.getTime() + CACHE_TTL_HOURS * 60 * 60 * 1000);
  
  const { error } = await supabase
    .from('drive_cache')
    .upsert({
      user_id: userId,
      folder_id: folderId,
      folder_name: folderName,
      files: files,
      tree: tree,
      indexed_content: indexedContent,
      expires_at: expiresAt.toISOString(),
      updated_at: now.toISOString(),
    }, {
      onConflict: 'user_id,folder_id'
    });
  
  if (error) {
    console.error('[Supabase DriveCache] Save error:', error);
    throw error;
  }
  
  console.log('[Supabase DriveCache] Saved for folder:', folderId);
}

// Get cached file content
export async function getCachedFileContent(
  userId: string,
  folderId: string,
  fileId: string
): Promise<string | null> {
  const cache = await getCachedDriveContent(userId, folderId);
  if (!cache) return null;
  
  const file = cache.files.find(f => f.id === fileId);
  if (file?.content) {
    console.log('[Supabase DriveCache] File content cache hit:', file.name);
    return file.content;
  }
  
  return null;
}

// Update cached file content
export async function cacheFileContent(
  userId: string,
  folderId: string,
  fileId: string,
  content: string
): Promise<void> {
  const supabase = getServiceSupabase();
  
  // First get current cache
  const { data: current, error: fetchError } = await supabase
    .from('drive_cache')
    .select('files')
    .eq('user_id', userId)
    .eq('folder_id', folderId)
    .single();
  
  if (fetchError || !current) {
    console.error('[Supabase DriveCache] Fetch error:', fetchError);
    return;
  }
  
  // Update the specific file
  const files = (current.files || []).map((file: CachedFile) => {
    if (file.id === fileId) {
      return { 
        ...file, 
        content,
        contentFetchedAt: new Date().toISOString()
      };
    }
    return file;
  });
  
  // Save back
  const expiresAt = new Date(Date.now() + CACHE_TTL_HOURS * 60 * 60 * 1000);
  
  const { error } = await supabase
    .from('drive_cache')
    .update({
      files: files,
      expires_at: expiresAt.toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .eq('folder_id', folderId);
  
  if (error) {
    console.error('[Supabase DriveCache] Update error:', error);
    throw error;
  }
  
  console.log('[Supabase DriveCache] Updated file content:', fileId);
}

// Clear cache (useful for forcing refresh)
export async function clearDriveCache(userId: string, folderId: string): Promise<void> {
  const supabase = getServiceSupabase();
  
  const { error } = await supabase
    .from('drive_cache')
    .delete()
    .eq('user_id', userId)
    .eq('folder_id', folderId);
  
  if (error) {
    console.error('[Supabase DriveCache] Clear error:', error);
    throw error;
  }
  
  console.log('[Supabase DriveCache] Cleared for folder:', folderId);
}

// Check if cache exists and is valid
export async function hasValidCache(userId: string, folderId: string): Promise<boolean> {
  const cache = await getCachedDriveContent(userId, folderId);
  return cache !== null;
}
