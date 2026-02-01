'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useUser } from '@clerk/nextjs';
import type { ChatMessage, Artifact } from '@/types/artifacts';

export type { ChatMessage, Artifact };

export interface DriveContext {
  folderId: string;
  folderName: string;
  items: any[];
  indexedContent: Array<{
    fileId: string;
    fileName: string;
    fileType: string;
    content: string;
    lastModified: string;
  }>;
  lastIndexed: string;
}

export interface Session {
  _id?: string;
  userId: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  driveContext?: DriveContext;
  messages: ChatMessage[];
  artifacts: Artifact[];
}

export function useSession() {
  const { user } = useUser();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Load session on mount
  useEffect(() => {
    if (!user?.id) return;

    const loadSession = async () => {
      try {
        const response = await fetch('/api/session');
        if (response.ok) {
          const data = await response.json();
          if (data.session) {
            setSession({
              ...data.session,
              messages: data.session.messages.map((m: any) => ({
                ...m,
                timestamp: new Date(m.timestamp),
              })),
              artifacts: data.session.artifacts.map((a: any) => ({
                ...a,
                createdAt: new Date(a.createdAt),
              })),
            });
          }
        }
      } catch (error) {
        console.error('Failed to load session:', error);
      } finally {
        setLoading(false);
      }
    };

    loadSession();
  }, [user?.id]);

  // Auto-save session with debounce
  const saveSession = useCallback(async (sessionData: Partial<Session>) => {
    if (!user?.id) return;

    // Clear previous timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Debounce save
    saveTimeoutRef.current = setTimeout(async () => {
      setSaving(true);
      try {
        await fetch('/api/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(sessionData),
        });
      } catch (error) {
        console.error('Failed to save session:', error);
      } finally {
        setSaving(false);
      }
    }, 1000); // Save 1 second after last change
  }, [user?.id]);

  // Update drive context
  const updateDriveContext = useCallback((driveContext: DriveContext) => {
    setSession(prev => {
      const updated = prev ? { ...prev, driveContext } : null;
      if (updated) {
        saveSession({ driveContext });
      }
      return updated;
    });
  }, [saveSession]);

  // Add message
  const addMessage = useCallback((message: ChatMessage) => {
    setSession(prev => {
      const updated = prev 
        ? { ...prev, messages: [...prev.messages, message] }
        : { 
            userId: user!.id, 
            name: `Session ${new Date().toLocaleDateString()}`, 
            createdAt: new Date(), 
            updatedAt: new Date(), 
            messages: [message], 
            artifacts: [] 
          };
      saveSession({ messages: updated.messages });
      return updated;
    });
  }, [saveSession, user]);

  // Add artifact
  const addArtifact = useCallback((artifact: Artifact) => {
    setSession(prev => {
      const updated = prev 
        ? { ...prev, artifacts: [...prev.artifacts, artifact] }
        : { 
            userId: user!.id, 
            name: `Session ${new Date().toLocaleDateString()}`, 
            createdAt: new Date(), 
            updatedAt: new Date(), 
            messages: [], 
            artifacts: [artifact] 
          };
      saveSession({ artifacts: updated.artifacts });
      return updated;
    });
  }, [saveSession, user]);

  // Clear session (new chat)
  const clearSession = useCallback(async () => {
    if (!user?.id) return;
    
    try {
      await fetch('/api/session', { method: 'DELETE' });
      setSession({
        userId: user.id,
        name: `Session ${new Date().toLocaleDateString()}`,
        createdAt: new Date(),
        updatedAt: new Date(),
        messages: [],
        artifacts: [],
      });
    } catch (error) {
      console.error('Failed to clear session:', error);
    }
  }, [user?.id]);

  return {
    session,
    loading,
    saving,
    updateDriveContext,
    addMessage,
    addArtifact,
    clearSession,
    setSession,
  };
}
