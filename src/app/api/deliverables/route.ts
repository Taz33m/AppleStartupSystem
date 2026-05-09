import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getServiceSupabase } from '@/lib/supabase/google-tokens';

// GET - List user's deliverables
export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    const supabase = getServiceSupabase();

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    const sessionId = searchParams.get('session_id');

    let query = supabase
      .from('deliverables')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (type) {
      query = query.eq('type', type);
    }

    if (sessionId) {
      query = query.eq('session_id', sessionId);
    }

    const { data: deliverables, error } = await query;

    if (error) {
      console.error('[API /deliverables] Error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ deliverables });
  } catch (error: any) {
    console.error('[API /deliverables] GET Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST - Create a new deliverable
export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    const supabase = getServiceSupabase();

    const {
      session_id,
      type,
      title,
      content,
      status = 'draft',
      google_id,
      source_data,
    } = await request.json();

    const deliverableData = {
      user_id: userId,
      session_id: session_id || null,
      type,
      title,
      content: content || {},
      status,
      google_id: google_id || null,
      source_data: source_data || null,
    };

    const { data: deliverable, error } = await supabase
      .from('deliverables')
      .insert(deliverableData as any)
      .select()
      .single();

    if (error) {
      console.error('[API /deliverables] Error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ deliverable });
  } catch (error: any) {
    console.error('[API /deliverables] POST Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// PATCH - Update a deliverable
export async function PATCH(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    const supabase = getServiceSupabase();

    const { id, title, content, status, google_id } = await request.json();

    if (!id) {
      return NextResponse.json({ error: 'Deliverable ID is required' }, { status: 400 });
    }

    const updates: any = {};
    if (title !== undefined) updates.title = title;
    if (content !== undefined) updates.content = content;
    if (status !== undefined) updates.status = status;
    if (google_id !== undefined) updates.google_id = google_id;

    const { data: deliverable, error } = await supabase
      .from('deliverables')
      .update(updates)
      .eq('id', id)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) {
      console.error('[API /deliverables] Error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ deliverable });
  } catch (error: any) {
    console.error('[API /deliverables] PATCH Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE - Delete a deliverable
export async function DELETE(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    const supabase = getServiceSupabase();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Deliverable ID is required' }, { status: 400 });
    }

    const { error } = await supabase
      .from('deliverables')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (error) {
      console.error('[API /deliverables] Error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('[API /deliverables] DELETE Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
