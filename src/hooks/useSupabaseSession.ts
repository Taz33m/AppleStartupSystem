'use client';

import { useState, useEffect, useCallback } from 'react';
import type { ChatMessage } from '@/components/chat-panel';
import type { Artifact } from '@/types/artifacts';

export interface ChatSession {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  metadata?: any;
}

export interface Deliverable {
  id: string;
  user_id: string;
  session_id: string | null;
  // Note: 'drive' and 'gmail' are ephemeral types (local state only, not persisted to DB)
  type: 'doc' | 'slides' | 'sheet' | 'email' | 'form' | 'table' | 'drive' | 'gmail';
  title: string;
  content: any;
  status: 'draft' | 'ready' | 'exported' | 'sent';
  google_id: string | null;
  source_data: any | null;
  created_at: string;
  updated_at: string;
}

export function useSupabaseSession() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSession, setCurrentSession] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const user = { id: 'anonymous' };
  const isLocalMode = true;

  const createLocalSession = useCallback((title: string = 'New Chat'): ChatSession => {
    const now = new Date().toISOString();
    return {
      id: `local-${Date.now()}`,
      user_id: 'anonymous',
      title,
      created_at: now,
      updated_at: now,
      metadata: { localOnly: true },
    };
  }, []);

  // Load all sessions on mount
  useEffect(() => {
    const localSession = createLocalSession('Public Drive Deck');
    setCurrentSession(localSession);
    setSessions([localSession]);
    setMessages([]);
    setDeliverables([]);
    setLoading(false);
  }, [createLocalSession]);

  // Load a specific session with its messages and deliverables
  const loadSession = useCallback(async (sessionId: string) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/chat-sessions/${sessionId}`);
      if (response.ok) {
        const data = await response.json();
        setCurrentSession(data.session);
        
        // Convert DB messages to ChatMessage format
        const formattedMessages: ChatMessage[] = (data.messages || []).map((m: any) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          timestamp: new Date(m.created_at),
          toolCalls: m.tool_calls,
          artifacts: m.artifact_ids,
        }));
        setMessages(formattedMessages);
        
        // Store deliverables
        setDeliverables(data.deliverables || []);
      }
    } catch (error) {
      console.error('Failed to load session:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Create a new session
  const createSession = useCallback(async (title: string = 'New Chat') => {
    if (isLocalMode || !user?.id) {
      const localSession = createLocalSession(title);
      setCurrentSession(localSession);
      setMessages([]);
      setDeliverables([]);
      setSessions((prev) => [localSession, ...prev]);
      return localSession;
    }

    try {
      setSaving(true);
      const response = await fetch('/api/chat-sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });

      if (response.ok) {
        const data = await response.json();
        setCurrentSession(data.session);
        setMessages([]);
        setDeliverables([]);
        setSessions((prev) => [data.session, ...prev]);
        return data.session;
      }
    } catch (error) {
      console.error('Failed to create session:', error);
    } finally {
      setSaving(false);
    }
    return null;
  }, [user?.id, isLocalMode, createLocalSession]);

  // Add a message to the current session
  const addMessage = useCallback(async (message: ChatMessage) => {
    if (!currentSession?.id) return;

    // Optimistically update UI
    setMessages((prev) => [...prev, message]);

    if (isLocalMode || !user?.id) {
      if (message.role === 'user' && messages.length === 0) {
        const newTitle = message.content.slice(0, 50) + (message.content.length > 50 ? '...' : '');
        setCurrentSession((prev) => prev ? { ...prev, title: newTitle, updated_at: new Date().toISOString() } : null);
        setSessions((prev) =>
          prev.map((s) =>
            s.id === currentSession.id ? { ...s, title: newTitle, updated_at: new Date().toISOString() } : s
          )
        );
      }
      return;
    }

    try {
      await fetch(`/api/chat-sessions/${currentSession.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: message.role,
          content: message.content,
          tool_calls: message.toolCalls,
          artifact_ids: message.artifacts,
        }),
      });

      // Update session title based on first user message
      if (message.role === 'user' && messages.length === 0) {
        const newTitle = message.content.slice(0, 50) + (message.content.length > 50 ? '...' : '');
        await fetch(`/api/chat-sessions/${currentSession.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: newTitle }),
        });
        
        setCurrentSession((prev) => prev ? { ...prev, title: newTitle } : null);
        setSessions((prev) =>
          prev.map((s) =>
            s.id === currentSession.id ? { ...s, title: newTitle } : s
          )
        );
      }
    } catch (error) {
      console.error('Failed to save message:', error);
    }
  }, [currentSession?.id, user?.id, messages.length, isLocalMode]);

  // Add a deliverable - returns the new deliverable with Supabase ID
  const addDeliverable = useCallback(async (artifact: Artifact): Promise<Deliverable | null> => {
    if (!currentSession?.id) return null;

    // For ephemeral artifact types (drive, gmail), add to local state only
    // These are live connection viewers, not persisted deliverables
    if (artifact.type === 'drive' || artifact.type === 'gmail' || isLocalMode || !user?.id) {
      // Add to local state with a generated structure matching Deliverable type
      const localDeliverable: Deliverable = {
        id: artifact.id,
        user_id: user?.id || 'anonymous',
        session_id: currentSession.id,
        type: artifact.type,
        title: artifact.title,
        content: artifact.content,
        status: artifact.status || 'ready',
        google_id: artifact.googleId || null,
        source_data: artifact.sourceData || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setDeliverables((prev) => [localDeliverable, ...prev]);
      return localDeliverable;
    }

    try {
      const response = await fetch('/api/deliverables', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: currentSession.id,
          type: artifact.type,
          title: artifact.title,
          content: artifact.content,
          status: artifact.status,
          google_id: artifact.googleId,
          source_data: artifact.sourceData,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setDeliverables((prev) => [data.deliverable, ...prev]);
        return data.deliverable;
      }
    } catch (error) {
      console.error('Failed to save deliverable:', error);
    }
    return null;
  }, [currentSession?.id, user?.id, isLocalMode]);

  // Update a deliverable
  const updateDeliverable = useCallback(async (id: string, updates: Partial<Artifact>) => {
    // Optimistically update UI
    setDeliverables((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              title: updates.title ?? d.title,
              content: updates.content ?? d.content,
              status: updates.status ?? d.status,
              google_id: updates.googleId ?? d.google_id,
              updated_at: new Date().toISOString(),
            }
          : d
      )
    );

    if (isLocalMode || !user?.id) return;

    try {
      const response = await fetch('/api/deliverables', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          title: updates.title,
          content: updates.content,
          status: updates.status,
          google_id: updates.googleId,
        }),
      });

      if (!response.ok) {
        // Revert on error - reload deliverables
        if (currentSession?.id) {
          loadSession(currentSession.id);
        }
      }
    } catch (error) {
      console.error('Failed to update deliverable:', error);
    }
  }, [user?.id, currentSession?.id, loadSession, isLocalMode]);

  // Delete a session
  const deleteSession = useCallback(async (sessionId: string) => {
    if (isLocalMode || !user?.id) {
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (currentSession?.id === sessionId) {
        const localSession = createLocalSession('Public Drive Deck');
        setCurrentSession(localSession);
        setSessions([localSession]);
        setMessages([]);
        setDeliverables([]);
      }
      return;
    }

    try {
      const response = await fetch(`/api/chat-sessions/${sessionId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        
        // If we deleted the current session, load another one
        if (currentSession?.id === sessionId) {
          const remaining = sessions.filter((s) => s.id !== sessionId);
          if (remaining.length > 0) {
            await loadSession(remaining[0].id);
          } else {
            await createSession('New Chat');
          }
        }
      }
    } catch (error) {
      console.error('Failed to delete session:', error);
    }
  }, [currentSession?.id, sessions, loadSession, createSession, isLocalMode, user?.id, createLocalSession]);

  // Switch to a different session
  const switchSession = useCallback((sessionId: string) => {
    if (sessionId !== currentSession?.id) {
      loadSession(sessionId);
    }
  }, [currentSession?.id, loadSession]);

  return {
    sessions,
    currentSession,
    messages,
    deliverables,
    loading,
    saving,
    createSession,
    addMessage,
    addDeliverable,
    updateDeliverable,
    deleteSession,
    switchSession,
    loadSession,
  };
}

// Hook to get deliverables by type (for the sidebar)
export function useDeliverables(type?: 'doc' | 'slides' | 'sheet') {
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setDeliverables([]);
    setLoading(false);
  }, [type]);

  return { deliverables, loading };
}
