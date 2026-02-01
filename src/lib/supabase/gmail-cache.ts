// Gmail cache using Supabase (replaces MongoDB)
import { getServiceSupabase } from './google-tokens';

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
  cachedAt: string;
  expiresAt: string;
  totalEmails: number;
  unreadCount: number;
}

const CACHE_TTL_HOURS = 24;

// Get cached Gmail data
export async function getCachedGmailData(userId: string): Promise<GmailCache | null> {
  const supabase = getServiceSupabase();
  
  const { data, error } = await supabase
    .from('gmail_cache')
    .select('*')
    .eq('user_id', userId)
    .gt('expires_at', new Date().toISOString())
    .single();
  
  if (error || !data) {
    if (error?.code !== 'PGRST116') {
      console.error('[Supabase GmailCache] Error:', error);
    }
    return null;
  }
  
  console.log('[Supabase GmailCache] Cache hit for user:', userId);
  
  return {
    userId: data.user_id,
    emailAddress: data.email_address,
    emails: data.emails || [],
    lastSyncAt: data.last_sync_at,
    cachedAt: data.created_at,
    expiresAt: data.expires_at,
    totalEmails: data.total_emails,
    unreadCount: data.unread_count,
  };
}

// Save Gmail data to cache
export async function cacheGmailData(
  userId: string,
  emailAddress: string,
  emails: CachedEmail[]
): Promise<void> {
  const supabase = getServiceSupabase();
  
  const now = new Date();
  const expiresAt = new Date(now.getTime() + CACHE_TTL_HOURS * 60 * 60 * 1000);
  const unreadCount = emails.filter(e => !e.hasBeenRead).length;
  
  const { error } = await supabase
    .from('gmail_cache')
    .upsert({
      user_id: userId,
      email_address: emailAddress,
      emails: emails,
      last_sync_at: now.toISOString(),
      expires_at: expiresAt.toISOString(),
      total_emails: emails.length,
      unread_count: unreadCount,
      updated_at: now.toISOString(),
    }, {
      onConflict: 'user_id'
    });
  
  if (error) {
    console.error('[Supabase GmailCache] Save error:', error);
    throw error;
  }
  
  console.log('[Supabase GmailCache] Saved for user:', userId);
}

// Update specific email in cache
export async function updateCachedEmail(
  userId: string,
  emailId: string,
  updates: Partial<CachedEmail>
): Promise<void> {
  const supabase = getServiceSupabase();
  
  // First get current cache
  const { data: current, error: fetchError } = await supabase
    .from('gmail_cache')
    .select('emails')
    .eq('user_id', userId)
    .single();
  
  if (fetchError || !current) {
    console.error('[Supabase GmailCache] Fetch error:', fetchError);
    return;
  }
  
  // Update the specific email
  const emails = (current.emails || []).map((email: CachedEmail) => {
    if (email.id === emailId) {
      return { ...email, ...updates };
    }
    return email;
  });
  
  // Save back
  const expiresAt = new Date(Date.now() + CACHE_TTL_HOURS * 60 * 60 * 1000);
  
  const { error } = await supabase
    .from('gmail_cache')
    .update({
      emails: emails,
      last_sync_at: new Date().toISOString(),
      expires_at: expiresAt.toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId);
  
  if (error) {
    console.error('[Supabase GmailCache] Update error:', error);
    throw error;
  }
  
  console.log('[Supabase GmailCache] Updated email:', emailId);
}

// Clear Gmail cache
export async function clearGmailCache(userId: string): Promise<void> {
  const supabase = getServiceSupabase();
  
  const { error } = await supabase
    .from('gmail_cache')
    .delete()
    .eq('user_id', userId);
  
  if (error) {
    console.error('[Supabase GmailCache] Clear error:', error);
    throw error;
  }
  
  console.log('[Supabase GmailCache] Cleared for user:', userId);
}

// Check if cache exists
export async function hasValidGmailCache(userId: string): Promise<boolean> {
  const cache = await getCachedGmailData(userId);
  return cache !== null;
}
