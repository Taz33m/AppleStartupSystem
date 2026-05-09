import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getServiceSupabase } from '@/lib/supabase/google-tokens';

// GET - Get messages for a session
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    const supabase = getServiceSupabase();

    const { id: sessionId } = await params;

    const { data: messages, error } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('session_id', sessionId)
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('[API /messages] Error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ messages });
  } catch (error: any) {
    console.error('[API /messages] GET Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST - Add a message to a session
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    const supabase = getServiceSupabase();

    const { id: sessionId } = await params;
    const { role, content, tool_calls, artifact_ids } = await request.json();

    const messageData = {
      session_id: sessionId,
      user_id: userId,
      role,
      content,
      tool_calls: tool_calls || null,
      artifact_ids: artifact_ids || null,
    };

    const { data: message, error } = await supabase
      .from('chat_messages')
      .insert(messageData as any)
      .select()
      .single();

    if (error) {
      console.error('[API /messages] Error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Update session's updated_at
    await supabase
      .from('chat_sessions')
      .update({ updated_at: new Date().toISOString() } as any)
      .eq('id', sessionId)
      .eq('user_id', userId);

    return NextResponse.json({ message });
  } catch (error: any) {
    console.error('[API /messages] POST Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
