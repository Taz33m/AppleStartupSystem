'use client';

import { FileText } from 'lucide-react';
import type { DocContent } from '@/types/artifacts';

interface DocViewerProps {
  content: DocContent;
}

export function DocViewer({ content }: DocViewerProps) {
  const c = content as any;
  const markdown = c?.markdown || c?.text || c?.body || '';
  const sections = content?.sections || [];

  // Empty state
  if (!markdown && sections.length === 0) {
    return (
      <div className="flex flex-col h-full bg-paper">
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="text-center">
            <div className="w-20 h-20 mx-auto mb-6 bg-blue-100 rounded-2xl flex items-center justify-center">
              <FileText className="w-10 h-10 text-blue-600" />
            </div>
            <h3 className="text-xl font-semibold text-graphite mb-2">
              Create a Document
            </h3>
            <p className="text-brand-gray-medium text-sm max-w-md mb-6">
              Ask the AI to draft content for you.
              Try: &quot;Draft an executive summary&quot; or &quot;Write a company overview&quot;
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Simple markdown renderer (in production, use a library like react-markdown)
  const renderMarkdown = (text: string) => {
    return text
      .split('\n')
      .map((line, index) => {
        // Headers
        if (line.startsWith('### ')) {
          return <h3 key={index} className="text-lg font-semibold text-ink mt-6 mb-2">{line.slice(4)}</h3>;
        }
        if (line.startsWith('## ')) {
          return <h2 key={index} className="text-xl font-bold text-ink mt-8 mb-3">{line.slice(3)}</h2>;
        }
        if (line.startsWith('# ')) {
          return <h1 key={index} className="text-2xl font-bold text-ink mt-8 mb-4">{line.slice(2)}</h1>;
        }
        // Bullet points
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <li key={index} className="flex items-start gap-2 text-ink ml-4">
              <span className="w-1.5 h-1.5 bg-brand-accent rounded-full mt-2 flex-shrink-0" />
              {line.slice(2)}
            </li>
          );
        }
        // Numbered lists
        if (/^\d+\. /.test(line)) {
          const match = line.match(/^(\d+)\. (.*)$/);
          if (match) {
            return (
              <li key={index} className="flex items-start gap-2 text-ink ml-4">
                <span className="text-brand-accent font-medium">{match[1]}.</span>
                {match[2]}
              </li>
            );
          }
        }
        // Bold and italic (simple)
        let processedLine = line
          .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
          .replace(/\*(.+?)\*/g, '<em>$1</em>');

        // Empty line
        if (!line.trim()) {
          return <div key={index} className="h-4" />;
        }
        // Regular paragraph
        return (
          <p key={index} className="text-ink mb-2" dangerouslySetInnerHTML={{ __html: processedLine }} />
        );
      });
  };

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-3xl mx-auto p-8">
        {sections.length > 0 ? (
          // Render structured sections
          sections.map((section, index) => (
            <div key={index} className="mb-8">
              <h2 className="text-xl font-bold text-ink mb-4">{section.heading}</h2>
              <div className="prose prose-sm max-w-none">
                {renderMarkdown(section.content)}
              </div>
            </div>
          ))
        ) : (
          // Render raw markdown
          <div className="prose prose-sm max-w-none">
            {renderMarkdown(markdown)}
          </div>
        )}
      </div>
    </div>
  );
}
