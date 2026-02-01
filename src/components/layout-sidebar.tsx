'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useUser, UserButton, SignInButton, useClerk } from '@clerk/nextjs';
import {
  PanelLeftClose,
  PanelLeft,
  Plus,
  FileText,
  Presentation,
  Table,
  Brain,
  History,
  ChevronRight,
  LogIn,
  LogOut,
  Trash2,
  MessageSquare,
} from 'lucide-react';
import { GoogleDriveConnector } from './google-drive-connector';
import type { ChatSession } from '@/hooks/useSupabaseSession';

interface LayoutSidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onNewChat: () => void;
  onQuickAction: (action: string) => void;
  sessions?: ChatSession[];
  currentSessionId?: string | null;
  onSwitchSession?: (sessionId: string) => void;
  onDeleteSession?: (sessionId: string) => void;
  loadingSessions?: boolean;
}

interface NavItem {
  id: string;
  icon: React.ReactNode;
  label: string;
  shortcut?: string;
  badge?: string;
}

const deliverableItems: NavItem[] = [
  { id: 'docs', icon: <FileText className="w-4 h-4" />, label: 'Docs', shortcut: '1' },
  { id: 'slides', icon: <Presentation className="w-4 h-4" />, label: 'Slides', shortcut: '2' },
  { id: 'sheets', icon: <Table className="w-4 h-4" />, label: 'Sheets', shortcut: '3' },
];

const knowledgeBaseItems: NavItem[] = [
  { id: 'drive-chat', icon: <Brain className="w-4 h-4" />, label: 'Ask Your Drive', badge: 'RAG' },
];

function formatSessionDate(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const isYesterday = new Date(now.setDate(now.getDate() - 1)).toDateString() === date.toDateString();
  
  if (isToday) return 'Today';
  if (isYesterday) return 'Yesterday';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function LayoutSidebar({
  isCollapsed,
  onToggleCollapse,
  onNewChat,
  onQuickAction,
  sessions = [],
  currentSessionId,
  onSwitchSession,
  onDeleteSession,
  loadingSessions = false,
}: LayoutSidebarProps) {
  const { isSignedIn, user } = useUser();
  const { signOut } = useClerk();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);

  const handleDelete = (sessionId: string) => {
    if (showDeleteConfirm === sessionId) {
      onDeleteSession?.(sessionId);
      setShowDeleteConfirm(null);
    } else {
      setShowDeleteConfirm(sessionId);
      // Auto-hide after 3 seconds
      setTimeout(() => setShowDeleteConfirm((prev) => prev === sessionId ? null : prev), 3000);
    }
  };

  return (
    <aside
      className={`flex flex-col h-full bg-white border-r border-divider transition-all duration-300 ${
        isCollapsed ? 'w-16' : 'w-72'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-divider">
        {!isCollapsed ? (
          <div className="flex items-center gap-2">
            <Image
              src="/logo.png"
              alt="AppleStartup"
              width={32}
              height={32}
              className="rounded-lg"
            />
            <span className="font-semibold text-ink">AppleStartup</span>
          </div>
        ) : (
          <Image
            src="/logo.png"
            alt="AppleStartup"
            width={32}
            height={32}
            className="rounded-lg"
          />
        )}
        <button
          onClick={onToggleCollapse}
          className="p-2 hover:bg-brand-gray-bg rounded-lg transition-colors text-brand-gray-medium"
        >
          {isCollapsed ? <PanelLeft className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      {/* New Chat Button */}
      <div className="p-3">
        <button
          onClick={onNewChat}
          className={`w-full flex items-center gap-3 px-3 py-2.5 bg-brand-heat text-white rounded-lg hover:bg-brand-heat-light transition-colors ${
            isCollapsed ? 'justify-center' : ''
          }`}
        >
          <Plus className="w-4 h-4" />
          {!isCollapsed && <span className="font-medium">New Chat</span>}
          {!isCollapsed && (
            <span className="ml-auto text-xs text-white/60 font-mono">⌘ K</span>
          )}
        </button>
      </div>

      {/* Navigation Items */}
      <nav className="flex-1 overflow-y-auto px-3 py-2">
        {/* DELIVERABLES Section */}
        {!isCollapsed && (
          <div className="px-3 py-2 text-[10px] font-bold text-brand-gray-medium uppercase tracking-wider">
            DELIVERABLES
          </div>
        )}
        <div className="space-y-1">
          {deliverableItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onQuickAction(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2 text-brand-gray-medium hover:bg-brand-gray-bg hover:text-graphite rounded-lg transition-colors ${
                isCollapsed ? 'justify-center' : ''
              }`}
              title={isCollapsed ? item.label : undefined}
            >
              {item.icon}
              {!isCollapsed && (
                <>
                  <span className="text-sm">{item.label}</span>
                  {item.shortcut && (
                    <span className="ml-auto text-xs text-brand-gray-light font-mono">
                      {item.shortcut}
                    </span>
                  )}
                </>
              )}
            </button>
          ))}
        </div>

        {/* KNOWLEDGE BASE Section */}
        {!isCollapsed && (
          <div className="px-3 py-2 mt-4 text-[10px] font-bold text-brand-gray-medium uppercase tracking-wider">
            KNOWLEDGE BASE
          </div>
        )}
        <div className="space-y-1">
          {knowledgeBaseItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onQuickAction(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2 text-brand-gray-medium hover:bg-brand-gray-bg hover:text-graphite rounded-lg transition-colors ${
                isCollapsed ? 'justify-center' : ''
              }`}
              title={isCollapsed ? item.label : undefined}
            >
              {item.icon}
              {!isCollapsed && (
                <>
                  <span className="text-sm">{item.label}</span>
                  {item.badge && (
                    <span className="ml-auto px-1.5 py-0.5 text-[10px] bg-brand-heat/10 text-brand-heat rounded font-medium">
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </button>
          ))}
        </div>

        {/* Divider */}
        {!isCollapsed && <div className="my-4 h-px bg-divider" />}

        {/* Chat History */}
        {!isCollapsed && (
          <div>
            <div className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-brand-gray-medium uppercase tracking-wider">
              <History className="w-3 h-3" />
              Chat History
            </div>
            <div className="space-y-1 mt-1">
              {loadingSessions ? (
                <div className="px-3 py-2 text-sm text-brand-gray-light">
                  Loading...
                </div>
              ) : sessions.length === 0 ? (
                <div className="px-3 py-2 text-sm text-brand-gray-light">
                  No chats yet
                </div>
              ) : (
                sessions.map((session) => (
                  <div
                    key={session.id}
                    className={`group flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${
                      currentSessionId === session.id
                        ? 'bg-brand-heat/10 text-brand-heat'
                        : 'text-brand-gray-medium hover:bg-brand-gray-bg hover:text-graphite'
                    }`}
                  >
                    <button
                      onClick={() => onSwitchSession?.(session.id)}
                      className="flex-1 flex items-center gap-2 text-left min-w-0"
                    >
                      <MessageSquare className="w-3.5 h-3.5 flex-shrink-0" />
                      <span className="truncate text-sm">{session.title}</span>
                    </button>
                    <span className="text-[10px] text-brand-gray-light flex-shrink-0">
                      {formatSessionDate(session.updated_at)}
                    </span>
                    <button
                      onClick={() => handleDelete(session.id)}
                      className={`opacity-0 group-hover:opacity-100 p-1 rounded transition-all ${
                        showDeleteConfirm === session.id
                          ? 'opacity-100 text-brand-heat bg-brand-heat/10'
                          : 'text-brand-gray-light hover:text-brand-heat'
                      }`}
                      title={showDeleteConfirm === session.id ? 'Click again to confirm' : 'Delete'}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </nav>

      {/* Google Drive Connector */}
      {isSignedIn && (
        <GoogleDriveConnector isCollapsed={isCollapsed} />
      )}

      {/* User Profile / Auth */}
      <div className="p-3 border-t border-divider">
        {isSignedIn ? (
          <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'}`}>
            <UserButton
              afterSignOutUrl="/"
              appearance={{
                elements: {
                  avatarBox: 'w-8 h-8',
                },
              }}
            />
            {!isCollapsed && (
              <>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-ink truncate">
                    {user?.firstName || user?.emailAddresses[0]?.emailAddress?.split('@')[0]}
                  </p>
                  <p className="text-[10px] text-brand-gray-light truncate">
                    {user?.emailAddresses[0]?.emailAddress}
                  </p>
                </div>
                <button
                  onClick={() => signOut({ redirectUrl: '/' })}
                  className="p-2 text-brand-gray-medium hover:text-brand-gray-dark hover:bg-brand-gray-bg rounded-lg transition-colors"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        ) : (
          <SignInButton mode="modal">
            <button
              className={`w-full flex items-center gap-3 px-3 py-2 text-brand-gray-medium hover:bg-brand-gray-bg hover:text-brand-gray-dark rounded-lg transition-colors ${
                isCollapsed ? 'justify-center' : ''
              }`}
            >
              <LogIn className="w-4 h-4" />
              {!isCollapsed && <span className="text-sm">Sign In</span>}
            </button>
          </SignInButton>
        )}
      </div>
    </aside>
  );
}
