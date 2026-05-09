'use client';

import { useState, useCallback, useEffect } from 'react';
import { LayoutSidebar } from '@/components/layout-sidebar';
import { ChatPanel, type ChatMessage, type Citation } from '@/components/chat-panel';
import { ArtifactTabs } from '@/components/artifact-tabs';
import { ArtifactContent } from '@/components/artifact-content';
import { useSupabaseSession } from '@/hooks/useSupabaseSession';
import type { Artifact } from '@/types/artifacts';
import { DEMO_WORKSPACE_NAME, demoWorkspaceDriveItems } from '@/lib/deck/demo-workspace';

export default function DashboardPage() {
  const {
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
  } = useSupabaseSession();

  const [activeArtifactId, setActiveArtifactId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Convert deliverables to artifacts format
  const artifacts: Artifact[] = deliverables.map((d) => ({
    id: d.id,
    type: d.type,
    title: d.title,
    content: d.content,
    createdAt: new Date(d.created_at),
    status: d.status,
    googleId: d.google_id || undefined,
    sourceData: d.source_data || undefined,
  }));

  const activeArtifact = artifacts.find((a) => a.id === activeArtifactId) || null;

  // Handle folder selection from Google Drive
  const handleDriveFolderSelected = useCallback(async (folderData: { 
    folderId: string; 
    folderName: string;
  }) => {
    try {
      // Fetch files from Drive API (this also caches them)
      const response = await fetch('/api/google/files?recursive=true');
      const data = await response.json();
      
      if (!response.ok) {
        console.error('Failed to load drive files:', data.error);
        return;
      }

      // Check if we already have a drive artifact for this folder
      const existingDriveArtifact = artifacts.find(
        (a) => a.type === 'drive' && a.content?.folderId === folderData.folderId
      );

      if (existingDriveArtifact) {
        // Update existing artifact
        await updateDeliverable(existingDriveArtifact.id, {
          content: {
            folderId: data.folderId,
            folderName: data.folderName,
            items: data.tree || data.files,
            fileCount: data.files?.length || 0,
          },
        });
        setActiveArtifactId(existingDriveArtifact.id);
      } else {
        // Create new drive artifact
        const newDriveArtifact: Artifact = {
          id: `drive-${Date.now()}`,
          type: 'drive',
          title: data.folderName || 'Google Drive',
          content: {
            folderId: data.folderId,
            folderName: data.folderName,
            items: data.tree || data.files,
            fileCount: data.files?.length || 0,
          },
          status: 'ready',
          createdAt: new Date(),
        };
        
        await addDeliverable(newDriveArtifact);
        setActiveArtifactId(newDriveArtifact.id);
      }
    } catch (error) {
      console.error('Error handling drive folder selection:', error);
    }
  }, [artifacts, addDeliverable, updateDeliverable]);

  // Listen for drive folder selection events
  useEffect(() => {
    const handleEvent = (e: CustomEvent) => {
      const { folderId, folderName } = e.detail;
      handleDriveFolderSelected({ folderId, folderName });
    };

    window.addEventListener('driveFolderSelected', handleEvent as EventListener);
    return () => window.removeEventListener('driveFolderSelected', handleEvent as EventListener);
  }, [handleDriveFolderSelected]);

  // Handle closing an artifact tab
  const handleCloseArtifact = useCallback((id: string) => {
    const remaining = artifacts.filter(a => a.id !== id);
    if (remaining.length > 0) {
      const closedIndex = artifacts.findIndex(a => a.id === id);
      const nextIndex = Math.max(0, closedIndex - 1);
      setActiveArtifactId(remaining[nextIndex]?.id || remaining[0]?.id);
    } else {
      setActiveArtifactId(null);
    }
  }, [artifacts]);

  const handleSendMessage = useCallback(
    async (content: string) => {
      const userMessage: ChatMessage = {
        id: `msg-${Date.now()}`,
        role: 'user',
        content,
        timestamp: new Date(),
      };
      await addMessage(userMessage);
      setIsProcessing(true);

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: content,
            history: messages,
            artifacts: artifacts,
          }),
        });

        const data = await response.json();

        if (response.ok) {
          const citations: Citation[] = (data.sources || []).map((source: any, index: number) => ({
            id: source.id || `cite-${Date.now()}-${index}`,
            number: index + 1,
            title: source.title || 'Unknown Source',
            url: source.url,
            type: source.type || 'web',
          }));

          const assistantMessage: ChatMessage = {
            id: `msg-${Date.now()}-response`,
            role: 'assistant',
            content: data.response,
            timestamp: new Date(),
            toolCalls: data.toolCalls,
            citations: citations.length > 0 ? citations : undefined,
          };
          await addMessage(assistantMessage);

          if (data.artifacts && data.artifacts.length > 0) {
            let firstNewId: string | null = null;
            for (const art of data.artifacts) {
              const saved = await addDeliverable(art);
              if (!firstNewId && saved) {
                firstNewId = saved.id;
              }
            }
            if (firstNewId) {
              setActiveArtifactId(firstNewId);
            }
          }
        } else {
          throw new Error(data.error || 'Failed to get response');
        }
      } catch (error: any) {
        console.error('Chat error:', error);
        const errorMessage: ChatMessage = {
          id: `msg-${Date.now()}-error`,
          role: 'assistant',
          content: `Error: ${error.message || 'Something went wrong. Please try again.'}`,
          timestamp: new Date(),
        };
        await addMessage(errorMessage);
      } finally {
        setIsProcessing(false);
      }
    },
    [messages, artifacts, addMessage, addDeliverable]
  );

  const handleNewChat = useCallback(async () => {
    await createSession('New Chat');
    setActiveArtifactId(null);
  }, [createSession]);

  const handleUpdateArtifact = useCallback(async (id: string, updates: Partial<Artifact>) => {
    await updateDeliverable(id, updates);
  }, [updateDeliverable]);

  const handleQuickAction = useCallback(
    async (action: string) => {
      if (action === 'drive-deck') {
        handleSendMessage('Create a pitch deck from this public Google Drive link:');
        return;
      }

      if (action === 'demo-workspace') {
        const demoArtifact: Artifact = {
          id: `demo-drive-${Date.now()}`,
          type: 'drive',
          title: DEMO_WORKSPACE_NAME,
          content: {
            folderId: 'demo-seed',
            folderName: DEMO_WORKSPACE_NAME,
            items: demoWorkspaceDriveItems(),
            sourceMode: 'demo_seed',
            fileCount: demoWorkspaceDriveItems().length,
          },
          sourceData: {
            sourceMode: 'demo_seed',
            sources: demoWorkspaceDriveItems().map((item) => ({
              id: item.id,
              title: item.name,
              type: 'drive',
              excerpt: 'Seeded demo workspace file',
            })),
          },
          status: 'ready',
          createdAt: new Date(),
        };
        const saved = await addDeliverable(demoArtifact);
        if (saved) setActiveArtifactId(saved.id);
        handleSendMessage('Use the seeded demo workspace to create a pitch deck');
        return;
      }

      if (action === 'docs') {
        const newDocArtifact: Artifact = {
          id: `doc-${Date.now()}`,
          type: 'doc',
          title: 'New Document',
          content: {
            markdown: `# New Document

Start typing here or ask the AI to help you draft content.

## Quick Tips
- Use **bold** for emphasis
- Create bullet lists with -
- Add headers with # ## ###

---

*Ask the AI: "Help me draft a company overview" or "Write an executive summary"*
`,
            docId: null
          },
          status: 'draft',
          createdAt: new Date(),
        };
        const saved = await addDeliverable(newDocArtifact);
        if (saved) setActiveArtifactId(saved.id);
        return;
      }

      if (action === 'slides') {
        // Hardcoded professional pitch deck
        const pitchDeck: Artifact = {
          id: `slides-${Date.now()}`,
          type: 'slides',
          title: 'Startup Pitch Deck',
          content: {
            slides: [
              {
                title: 'Your Company Name',
                subtitle: 'Transforming [Industry] with AI-Powered Solutions',
                layout: 'title',
              },
              {
                title: 'The Problem',
                bullets: [
                  'Current solutions are slow, expensive, and inefficient',
                  'Businesses lose $X billion annually due to this problem',
                  'Existing tools require extensive manual work',
                  'No unified platform addresses the full workflow',
                ],
                layout: 'bullets',
              },
              {
                title: 'Our Solution',
                bullets: [
                  'AI-powered platform that automates the entire process',
                  '10x faster than traditional methods',
                  'Integrates seamlessly with existing tools',
                  'Self-learning system that improves over time',
                ],
                layout: 'bullets',
              },
              {
                title: 'Market Opportunity',
                bullets: [
                  'TAM: $50B global market',
                  'SAM: $15B addressable in target segments',
                  'SOM: $500M achievable in 5 years',
                  'Growing at 25% CAGR',
                ],
                layout: 'bullets',
              },
              {
                title: 'Business Model',
                bullets: [
                  'SaaS subscription: $99-999/month per seat',
                  'Enterprise contracts: $50K-500K annually',
                  'Usage-based pricing for API access',
                  '85% gross margins at scale',
                ],
                layout: 'bullets',
              },
              {
                title: 'Traction',
                bullets: [
                  '$120K ARR, growing 30% MoM',
                  '50+ paying customers across 3 verticals',
                  '95% customer retention rate',
                  'Strategic partnerships with 2 Fortune 500 companies',
                ],
                layout: 'bullets',
              },
              {
                title: 'Competition',
                bullets: [
                  'Legacy players: Slow to innovate, high prices',
                  'Startups: Point solutions, not integrated',
                  'Our advantage: Full-stack AI platform',
                  'Protected by 2 patents pending',
                ],
                layout: 'bullets',
              },
              {
                title: 'Team',
                bullets: [
                  'CEO: 10+ years in industry, ex-Google',
                  'CTO: PhD in ML, ex-Meta AI Research',
                  'VP Sales: Built $50M ARR at previous startup',
                  'Advisors from Y Combinator and top VCs',
                ],
                layout: 'bullets',
              },
              {
                title: 'Financials',
                bullets: [
                  '2024: $500K ARR (projected)',
                  '2025: $2M ARR',
                  '2026: $8M ARR',
                  'Path to profitability in 24 months',
                ],
                layout: 'bullets',
              },
              {
                title: 'The Ask',
                bullets: [
                  'Raising $2M Seed Round',
                  'Use of funds: 60% Engineering, 25% Sales, 15% Ops',
                  '18-month runway to Series A metrics',
                  'Target: $5M ARR, 200 customers',
                ],
                layout: 'bullets',
              },
            ],
            presentationId: null
          },
          status: 'ready',
          createdAt: new Date(),
        };
        const saved = await addDeliverable(pitchDeck);
        if (saved) setActiveArtifactId(saved.id);
        return;
      }

      if (action === 'sheets') {
        // Trigger AI to create a real financial model
        const driveArtifact = artifacts.find(a => a.type === 'drive');
        const hasDriveData = driveArtifact?.content?.indexedContent?.length > 0;

        const prompt = hasDriveData
          ? 'Create a 3-year financial projection based on the data in my Google Drive files. Include revenue projections, expenses, P&L, and runway calculations.'
          : 'Create a 3-year financial projection for a SaaS startup with $10k MRR, 20% monthly growth, 80% gross margin, and $30k monthly burn rate. Include revenue, expenses, P&L, and runway.';

        handleSendMessage(prompt);
        return;
      }

      if (action === 'research') {
        const chatInput = document.querySelector('textarea[placeholder*="Message"]') as HTMLTextAreaElement;
        if (chatInput) {
          chatInput.value = 'Research and compile information about ';
          chatInput.focus();
        }
        return;
      }

      const prompts: Record<string, string> = {
        'drive-chat': 'Based on my Drive files, ',
      };

      const prompt = prompts[action];
      if (prompt) {
        const chatInput = document.querySelector('textarea[placeholder*="Message"]') as HTMLTextAreaElement;
        if (chatInput) {
          chatInput.value = prompt;
          chatInput.focus();
        }
      }
    },
    [addDeliverable, handleSendMessage, artifacts]
  );

  // Handle "Ask Your Drive"
  useEffect(() => {
    const handleAskDrive = () => {
      const driveArtifact = artifacts.find((a) => a.type === 'drive');
      if (driveArtifact) {
        setActiveArtifactId(driveArtifact.id);
      }
    };

    window.addEventListener('askDrive', handleAskDrive);
    return () => window.removeEventListener('askDrive', handleAskDrive);
  }, [artifacts]);

  if (loading && !currentSession) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-white">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-brand-heat border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-brand-gray-medium">Loading your chats...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-white">
      <LayoutSidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        onNewChat={handleNewChat}
        onQuickAction={handleQuickAction}
        sessions={sessions}
        currentSessionId={currentSession?.id || null}
        onSwitchSession={switchSession}
        onDeleteSession={deleteSession}
        loadingSessions={loading}
      />

      <main className="flex-1 flex overflow-hidden">
        <div className={`${activeArtifact ? 'w-2/5' : 'w-full'} h-full border-r border-divider transition-all relative`}>
          <ChatPanel
            messages={messages}
            onSendMessage={handleSendMessage}
            isProcessing={isProcessing}
            onQuickAction={handleQuickAction}
            artifacts={artifacts}
          />
          {saving && (
            <div className="absolute bottom-20 left-4 text-xs text-brand-gray-light bg-white/80 px-2 py-1 rounded">
              Saving...
            </div>
          )}
        </div>

        {activeArtifact && (
          <div className="flex-1 h-full flex flex-col bg-white">
            <ArtifactTabs
              artifacts={artifacts}
              activeId={activeArtifactId}
              onSelect={setActiveArtifactId}
              onClose={handleCloseArtifact}
            />
            <div className="flex-1 overflow-hidden">
              <ArtifactContent
                artifact={activeArtifact}
                onUpdate={(updates) => handleUpdateArtifact(activeArtifact.id, updates)}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
