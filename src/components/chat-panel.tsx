'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { Send, Paperclip, Presentation, Database, Loader2, ExternalLink } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

export interface Citation {
  id: string;
  number: number;
  title: string;
  url?: string;
  type: 'web' | 'drive' | 'gmail';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  toolCalls?: any[];
  artifacts?: string[];
  citations?: Citation[];
}

interface ChatPanelProps {
  messages: ChatMessage[];
  onSendMessage: (message: string) => void;
  isProcessing: boolean;
  onQuickAction?: (action: string) => void;
  artifacts?: any[]; // Pass artifacts for context-aware suggestions
}

const quickActions = [
  { id: 'drive-deck', icon: <Presentation className="w-4 h-4" />, image: null, label: 'Create deck from Drive' },
  { id: 'demo-workspace', icon: <Database className="w-4 h-4" />, image: null, label: 'Use Demo Workspace' },
];

export function ChatPanel({
  messages,
  onSendMessage,
  isProcessing,
  onQuickAction,
  artifacts = [],
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !isProcessing) {
      onSendMessage(input.trim());
      setInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    // Auto-resize textarea
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 200) + 'px';
  };

  return (
    <div className="flex flex-col h-full">
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          // Empty state with quick actions - centered
          <div className="h-full flex flex-col items-center justify-center p-8">
            <div className="w-20 h-20 flex items-center justify-center mb-6">
              <Image
                src="/logo.png"
                alt="AppleStartup"
                width={80}
                height={80}
                className="rounded-2xl"
              />
            </div>
            <h2 className="text-2xl font-semibold text-ink mb-2">
              Create a pitch deck from your company context
            </h2>
            <p className="text-muted text-center max-w-md mb-8">
              Paste a public Google Drive link or use the seeded demo workspace to generate a source-backed investor deck.
            </p>

            {/* Quick Action Chips */}
            <div className="flex flex-wrap justify-center gap-2 mb-8">
              {quickActions.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    console.log('[ChatPanel] Quick action clicked:', action.id);
                    onQuickAction?.(action.id);
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-brand-gray-bg hover:bg-brand-accent-muted text-brand-gray-medium hover:text-brand-accent rounded-full text-sm transition-colors cursor-pointer"
                  style={{ pointerEvents: 'auto' }}
                >
                  {action.image ? (
                    <Image src={action.image} alt={action.label} width={18} height={18} className="object-contain" />
                  ) : (
                    action.icon
                  )}
                  {action.label}
                </button>
              ))}
            </div>

            {/* Example Prompts */}
            <div className="w-full max-w-lg space-y-2">
              <p className="text-xs font-semibold text-brand-gray-medium uppercase tracking-wider mb-3 text-center">
                Try asking
              </p>
              {(() => {
                // Check if we have a Drive artifact
                const driveArtifact = artifacts?.find((a: any) => a.type === 'drive');
                const hasDriveContent = driveArtifact?.content?.indexedContent?.length > 0;
                
                if (hasDriveContent) {
                  // Drive-aware prompts
                  return [
                    'Create a pitch deck from this public Google Drive link: ',
                    'Turn this public Google Doc into a seed deck: ',
                    'Build a Google Slides deck from this public Sheet: ',
                    'Create a 10-slide investor presentation from this public Drive file: ',
                  ].map((prompt, index) => (
                    <button
                      key={index}
                      onClick={() => onSendMessage(prompt)}
                      className="w-full text-left px-4 py-3 bg-paper hover:bg-brand-accent-muted hover:text-brand-heat rounded-lg text-sm text-brand-gray-medium transition-colors"
                    >
                      {prompt}
                    </button>
                  ));
                } else {
                  // Default prompts
                  return [
                    'Use the seeded demo workspace to create a pitch deck',
                    'Create a pitch deck from this public Google Drive link: ',
                    'Build a 10-slide investor deck from this public Doc: ',
                    'Make a Google Slides deck from this public company context: ',
                  ].map((prompt, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        console.log('[ChatPanel] Prompt clicked:', prompt);
                        onSendMessage(prompt);
                      }}
                      className="w-full text-left px-4 py-3 bg-brand-gray-bg hover:bg-brand-accent-muted hover:text-brand-accent rounded-lg text-sm text-brand-gray-medium transition-colors cursor-pointer"
                      style={{ pointerEvents: 'auto' }}
                    >
                      {prompt}
                    </button>
                  ));
                }
              })()}
            </div>
          </div>
        ) : (
          // Message list - scrollable
          <div className="flex-1 overflow-y-auto p-6">
            <div className="space-y-6 min-h-full">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] ${
                      message.role === 'user'
                        ? 'bg-brand-heat text-white rounded-2xl rounded-br-md px-5 py-3.5'
                        : 'bg-paper text-ink rounded-2xl rounded-bl-md px-5 py-3.5 border border-divider'
                    }`}
                  >
                    {message.role === 'user' ? (
                      <div className="text-[15px] leading-relaxed whitespace-pre-wrap">{message.content}</div>
                    ) : (
                      <div className="text-[15px] leading-relaxed prose prose-sm max-w-none prose-p:my-2 prose-ul:my-2 prose-ol:my-2 prose-li:my-1 prose-headings:my-3 prose-pre:bg-graphite prose-pre:text-white prose-code:text-brand-heat prose-code:bg-brand-heat/10 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded">
                        <ReactMarkdown
                          components={{
                            // Custom rendering for citation links [1], [2], etc.
                            a: ({ href, children }) => {
                              const text = String(children);
                              // Check if it's a citation link like [1], [2]
                              if (/^\[\d+\]$/.test(text) && href?.startsWith('#cite-')) {
                                const citationNum = text.replace(/\[|\]/g, '');
                                const citation = message.citations?.find(c => c.number === parseInt(citationNum));
                                return (
                                  <a
                                    href={citation?.url || href}
                                    target={citation?.url ? "_blank" : undefined}
                                    rel={citation?.url ? "noopener noreferrer" : undefined}
                                    title={citation?.title || `Citation ${citationNum}`}
                                    className="inline-flex items-center justify-center w-5 h-5 ml-0.5 text-[11px] font-medium bg-brand-heat/10 text-brand-heat rounded hover:bg-brand-heat hover:text-white transition-colors align-super"
                                    onClick={(e) => {
                                      if (!citation?.url) {
                                        e.preventDefault();
                                        // Could show citation details in a tooltip/modal
                                      }
                                    }}
                                  >
                                    {citationNum}
                                  </a>
                                );
                              }
                              // Regular link
                              return (
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-brand-heat hover:underline"
                                >
                                  {children}
                                </a>
                              );
                            },
                          }}
                        >
                          {message.content}
                        </ReactMarkdown>
                        
                        {/* Citations footer */}
                        {message.citations && message.citations.length > 0 && (
                          <div className="mt-4 pt-3 border-t border-brand-gray-medium/20">
                            <p className="text-xs font-medium text-brand-gray-medium mb-2">Sources</p>
                            <div className="space-y-1.5">
                              {message.citations.map((cite) => (
                                <div key={cite.id} className="flex items-start gap-2 text-xs">
                                  <span className="flex-shrink-0 w-5 h-5 flex items-center justify-center bg-brand-gray-bg text-brand-gray-dark rounded font-medium">
                                    {cite.number}
                                  </span>
                                  {cite.url ? (
                                    <a
                                      href={cite.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-brand-heat hover:underline flex items-center gap-1 truncate"
                                      title={cite.title}
                                    >
                                      <span className="truncate">{cite.title}</span>
                                      <ExternalLink className="w-3 h-3 flex-shrink-0" />
                                    </a>
                                  ) : (
                                    <span className="text-brand-gray-dark truncate" title={cite.title}>
                                      {cite.title}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    <div
                      className={`text-[11px] mt-2 ${
                        message.role === 'user' ? 'text-white/60' : 'text-brand-gray-light'
                      }`}
                    >
                    {new Date(message.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              </div>
            ))}

              {/* Processing indicator */}
              {isProcessing && (
                <div className="flex justify-start">
                  <div className="bg-paper rounded-2xl rounded-bl-md px-5 py-3.5 border border-divider">
                    <div className="flex items-center gap-3 text-sm text-brand-gray-medium">
                      <Loader2 className="w-4 h-4 animate-spin text-brand-heat" />
                      <span>Processing...</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div ref={messagesEndRef} className="h-2 flex-shrink-0" />
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-5 border-t border-divider bg-white">
        <form onSubmit={handleSubmit} className="relative">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            placeholder="Message..."
            rows={1}
            className="w-full bg-paper rounded-2xl border-0 px-5 py-4 pr-24 text-[15px] text-ink placeholder:text-brand-gray-light focus:outline-none focus:ring-2 focus:ring-brand-heat/20 resize-none min-h-[56px] max-h-[200px]"
            disabled={isProcessing}
          />
          <div className="absolute right-3 bottom-3 flex items-center gap-2">
            <button
              type="button"
              className="p-2.5 text-brand-gray-light hover:text-brand-gray-medium hover:bg-brand-gray-bg rounded-xl transition-colors"
            >
              <Paperclip className="w-5 h-5" />
            </button>
            <button
              type="submit"
              disabled={!input.trim() || isProcessing}
              className="p-2.5 bg-brand-heat text-white rounded-xl hover:bg-brand-heat-light disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
        </form>
        <p className="text-[11px] text-brand-gray-light mt-3 text-center">
          Powered by Firecrawl + Reducto + Resend
        </p>
      </div>
    </div>
  );
}
