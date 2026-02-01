// Gmail data caching to prevent API credit burn during demos
import { connectToDatabase } from './index';

// In-memory cache for fallback
const memoryCache = new Map<string, GmailCache>();

export interface CachedEmail {
  id: string;
  threadId: string;
  snippet: string;
  sender: string;
  recipient: string;
  subject: string;
  date: string;
  timestamp: string;
  bodyText: string;
  bodyHtml: string;
  attachments: Array<{
    filename: string;
    sizeBytes: number;
    mimeType: string;
    attachmentId: string;
  }>;
  summary?: string;
  priority?: number;
  eventsExtracted: Array<{
    description: string;
    date: string;
    time?: string;
    location?: string;
    type: string;
  }>;
  summaryGenerated: boolean;
  hasBeenRead: boolean;
  labels: string[];
  processedAt: string;
}

export interface GmailCache {
  userId: string;
  emailAddress: string;
  emails: CachedEmail[];
  lastSyncAt: string;
  cachedAt: Date;
  expiresAt: Date;
  totalEmails: number;
  unreadCount: number;
}

const CACHE_TTL_HOURS = 24;

function getCacheKey(userId: string): string {
  return `gmail_cache_${userId}`;
}

// Get cached Gmail data
export async function getCachedGmailData(userId: string): Promise<GmailCache | null> {
  const cacheKey = getCacheKey(userId);
  
  const conn = await connectToDatabase();
  if (conn) {
    try {
      const collection = conn.db.collection<GmailCache>('gmail_cache');
      const cached = await collection.findOne({ 
        userId,
        expiresAt: { $gt: new Date() }
      });
      
      if (cached) {
        console.log('[GmailCache] Cache hit for user:', userId);
        return cached;
      }
    } catch (error) {
      console.error('[GmailCache] MongoDB error:', error);
    }
  }
  
  const memCached = memoryCache.get(cacheKey);
  if (memCached && memCached.expiresAt > new Date()) {
    console.log('[GmailCache] Memory cache hit for user:', userId);
    return memCached;
  }
  
  console.log('[GmailCache] Cache miss for user:', userId);
  return null;
}

// Save Gmail data to cache
export async function cacheGmailData(
  userId: string,
  emailAddress: string,
  emails: CachedEmail[]
): Promise<void> {
  const cacheKey = getCacheKey(userId);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + CACHE_TTL_HOURS * 60 * 60 * 1000);
  
  const unreadCount = emails.filter(e => !e.hasBeenRead).length;
  
  const cacheData: GmailCache = {
    userId,
    emailAddress,
    emails,
    lastSyncAt: now.toISOString(),
    cachedAt: now,
    expiresAt,
    totalEmails: emails.length,
    unreadCount,
  };
  
  const conn = await connectToDatabase();
  if (conn) {
    try {
      const collection = conn.db.collection<GmailCache>('gmail_cache');
      await collection.updateOne(
        { userId },
        { $set: cacheData },
        { upsert: true }
      );
      console.log('[GmailCache] Saved to MongoDB for user:', userId);
      return;
    } catch (error) {
      console.error('[GmailCache] MongoDB save error:', error);
    }
  }
  
  memoryCache.set(cacheKey, cacheData);
  console.log('[GmailCache] Saved to memory for user:', userId);
}

// Update specific email in cache
export async function updateCachedEmail(
  userId: string,
  emailId: string,
  updates: Partial<CachedEmail>
): Promise<void> {
  const conn = await connectToDatabase();
  
  if (conn) {
    try {
      const collection = conn.db.collection<GmailCache>('gmail_cache');
      const updateQuery: any = {};
      
      for (const [key, value] of Object.entries(updates)) {
        updateQuery[`emails.$.${key}`] = value;
      }
      
      await collection.updateOne(
        { userId, 'emails.id': emailId },
        { 
          $set: {
            ...updateQuery,
            lastSyncAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + CACHE_TTL_HOURS * 60 * 60 * 1000),
          }
        }
      );
      console.log('[GmailCache] Updated email:', emailId);
      return;
    } catch (error) {
      console.error('[GmailCache] MongoDB update error:', error);
    }
  }
  
  // Memory fallback
  const cacheKey = getCacheKey(userId);
  const cached = memoryCache.get(cacheKey);
  if (cached) {
    const email = cached.emails.find(e => e.id === emailId);
    if (email) {
      Object.assign(email, updates);
    }
  }
}

// Clear Gmail cache
export async function clearGmailCache(userId: string): Promise<void> {
  const cacheKey = getCacheKey(userId);
  
  const conn = await connectToDatabase();
  if (conn) {
    try {
      const collection = conn.db.collection<GmailCache>('gmail_cache');
      await collection.deleteOne({ userId });
      console.log('[GmailCache] Cleared MongoDB cache for user:', userId);
    } catch (error) {
      console.error('[GmailCache] MongoDB clear error:', error);
    }
  }
  
  memoryCache.delete(cacheKey);
  console.log('[GmailCache] Cleared memory cache for user:', userId);
}

// Check if cache exists
export async function hasValidGmailCache(userId: string): Promise<boolean> {
  const cache = await getCachedGmailData(userId);
  return cache !== null;
}
