// Google tokens storage using Supabase (replaces MongoDB)
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Server-side Supabase client (for API routes)
let serviceClient: SupabaseClient | null = null;

export function getServiceSupabase() {
  if (!serviceClient) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Missing Supabase service configuration');
    }

    serviceClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  return serviceClient;
}

export interface GoogleTokens {
  userId: string;
  access_token: string;
  refresh_token: string;
  expires_at: number;
  folderId?: string;
  folderName?: string;
  connectedAt: string;
  updatedAt: string;
}

// Get Google tokens for a user
export async function getGoogleTokens(userId: string): Promise<GoogleTokens | null> {
  const supabase = getServiceSupabase();
  
  const { data, error } = await supabase
    .from('google_tokens')
    .select('*')
    .eq('user_id', userId)
    .single();
  
  if (error || !data) {
    if (error?.code !== 'PGRST116') { // PGRST116 = no rows returned
      console.error('Supabase getGoogleTokens error:', error);
    }
    return null;
  }
  
  return {
    userId: data.user_id,
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at,
    folderId: data.folder_id,
    folderName: data.folder_name,
    connectedAt: data.connected_at,
    updatedAt: data.updated_at,
  };
}

// Save Google tokens
export async function saveGoogleTokens(
  userId: string, 
  tokens: Omit<GoogleTokens, 'userId' | 'connectedAt' | 'updatedAt'>
): Promise<void> {
  const supabase = getServiceSupabase();
  
  const { error } = await supabase
    .from('google_tokens')
    .upsert({
      user_id: userId,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: tokens.expires_at,
      folder_id: tokens.folderId,
      folder_name: tokens.folderName,
      connected_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }, {
      onConflict: 'user_id'
    });
  
  if (error) {
    console.error('Supabase saveGoogleTokens error:', error);
    throw error;
  }
  
  console.log('[Supabase] Saved Google tokens for user:', userId);
}

// Update folder selection
export async function updateGoogleFolder(
  userId: string, 
  folderId: string, 
  folderName: string
): Promise<void> {
  const supabase = getServiceSupabase();
  
  const { error } = await supabase
    .from('google_tokens')
    .update({
      folder_id: folderId,
      folder_name: folderName,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId);
  
  if (error) {
    console.error('Supabase updateGoogleFolder error:', error);
    throw error;
  }
  
  console.log('[Supabase] Updated folder for user:', userId);
}

// Delete tokens
export async function deleteGoogleTokens(userId: string): Promise<void> {
  const supabase = getServiceSupabase();
  
  const { error } = await supabase
    .from('google_tokens')
    .delete()
    .eq('user_id', userId);
  
  if (error) {
    console.error('Supabase deleteGoogleTokens error:', error);
    throw error;
  }
  
  console.log('[Supabase] Deleted Google tokens for user:', userId);
}
