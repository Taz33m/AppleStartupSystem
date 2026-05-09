import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getServiceSupabase } from '@/lib/supabase/google-tokens';

// GET - List user's chat sessions
export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    const supabase = getServiceSupabase();

    const { data: sessions, error } = await supabase
      .from('chat_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(50);

    if (error) {
      console.error('[API /chat-sessions] Error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ sessions });
  } catch (error: any) {
    console.error('[API /chat-sessions] GET Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST - Create a new chat session
export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    const supabase = getServiceSupabase();

    const { title = 'New Chat' } = await request.json();

    const sessionData = {
      user_id: userId,
      title,
    };

    const { data: session, error } = await supabase
      .from('chat_sessions')
      .insert(sessionData as any)
      .select()
      .single();

    if (error) {
      console.error('[API /chat-sessions] Error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ session });
  } catch (error: any) {
    console.error('[API /chat-sessions] POST Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
