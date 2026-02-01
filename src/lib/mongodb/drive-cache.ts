// Drive content caching to prevent API credit burn during demos
import { connectToDatabase } from './index';

// In-memory cache for fallback
const memoryCache = new Map<string, DriveCache>();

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
  content?: string; // Cached file content (text only)
  contentFetchedAt?: Date;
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
  cachedAt: Date;
  expiresAt: Date;
}

const CACHE_TTL_HOURS = 24; // Cache valid for 24 hours

// Generate cache key
function getCacheKey(userId: string, folderId: string): string {
  return `drive_cache_${userId}_${folderId}`;
}

// Get cached drive content
export async function getCachedDriveContent(
  userId: string, 
  folderId: string
): Promise<DriveCache | null> {
  const cacheKey = getCacheKey(userId, folderId);
  
  // Try MongoDB first
  const conn = await connectToDatabase();
  if (conn) {
    try {
      const collection = conn.db.collection<DriveCache>('drive_cache');
      const cached = await collection.findOne({ 
        userId, 
        folderId,
        expiresAt: { $gt: new Date() } // Only return non-expired
      });
      
      if (cached) {
        console.log('[DriveCache] Cache hit for folder:', folderId);
        return cached;
      }
    } catch (error) {
      console.error('[DriveCache] MongoDB error:', error);
    }
  }
  
  // Fallback to memory
  const memCached = memoryCache.get(cacheKey);
  if (memCached && memCached.expiresAt > new Date()) {
    console.log('[DriveCache] Memory cache hit for folder:', folderId);
    return memCached;
  }
  
  console.log('[DriveCache] Cache miss for folder:', folderId);
  return null;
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
  const cacheKey = getCacheKey(userId, folderId);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + CACHE_TTL_HOURS * 60 * 60 * 1000);
  
  const cacheData: DriveCache = {
    userId,
    folderId,
    folderName,
    files,
    tree,
    indexedContent,
    cachedAt: now,
    expiresAt,
  };
  
  // Try MongoDB first
  const conn = await connectToDatabase();
  if (conn) {
    try {
      const collection = conn.db.collection<DriveCache>('drive_cache');
      await collection.updateOne(
        { userId, folderId },
        { $set: cacheData },
        { upsert: true }
      );
      console.log('[DriveCache] Saved to MongoDB for folder:', folderId);
      return;
    } catch (error) {
      console.error('[DriveCache] MongoDB save error:', error);
    }
  }
  
  // Fallback to memory
  memoryCache.set(cacheKey, cacheData);
  console.log('[DriveCache] Saved to memory for folder:', folderId);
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
    console.log('[DriveCache] File content cache hit:', file.name);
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
  // Try MongoDB first
  const conn = await connectToDatabase();
  if (conn) {
    try {
      const collection = conn.db.collection<DriveCache>('drive_cache');
      await collection.updateOne(
        { userId, folderId, 'files.id': fileId },
        { 
          $set: {
            'files.$.content': content,
            'files.$.contentFetchedAt': new Date(),
            expiresAt: new Date(Date.now() + CACHE_TTL_HOURS * 60 * 60 * 1000),
          }
        }
      );
      console.log('[DriveCache] Updated file content:', fileId);
      return;
    } catch (error) {
      console.error('[DriveCache] MongoDB update error:', error);
    }
  }
  
  // Fallback to memory - update the entire cache
  const cacheKey = getCacheKey(userId, folderId);
  const cached = memoryCache.get(cacheKey);
  if (cached) {
    const file = cached.files.find(f => f.id === fileId);
    if (file) {
      file.content = content;
      file.contentFetchedAt = new Date();
    }
  }
}

// Clear cache (useful for forcing refresh)
export async function clearDriveCache(userId: string, folderId: string): Promise<void> {
  const cacheKey = getCacheKey(userId, folderId);
  
  // Try MongoDB
  const conn = await connectToDatabase();
  if (conn) {
    try {
      const collection = conn.db.collection<DriveCache>('drive_cache');
      await collection.deleteOne({ userId, folderId });
      console.log('[DriveCache] Cleared MongoDB cache for folder:', folderId);
    } catch (error) {
      console.error('[DriveCache] MongoDB clear error:', error);
    }
  }
  
  // Clear memory
  memoryCache.delete(cacheKey);
  console.log('[DriveCache] Cleared memory cache for folder:', folderId);
}

// Check if cache exists and is valid
export async function hasValidCache(userId: string, folderId: string): Promise<boolean> {
  const cache = await getCachedDriveContent(userId, folderId);
  return cache !== null;
}
