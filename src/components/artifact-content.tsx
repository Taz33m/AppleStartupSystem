'use client';

import { useState } from 'react';
import { Download, ExternalLink, Save, Star } from 'lucide-react';
import type { Artifact, SheetContent } from '@/types/artifacts';
import { SlidesViewer } from './artifacts/slides-viewer';
import { SheetViewer } from './artifacts/sheet-viewer';
import { DocViewer } from './artifacts/doc-viewer';
import { EmailPreview } from './artifacts/email-preview';
import { FormViewer } from './artifacts/form-viewer';
import { TableViewer } from './artifacts/table-viewer';
import { DriveViewer } from './artifacts/drive-viewer';

interface ArtifactContentProps {
  artifact: Artifact;
  onUpdate?: (updates: Partial<Artifact>) => void;
  isStarred?: boolean;
  onToggleStar?: () => void;
}

export function ArtifactContent({
  artifact,
  onUpdate,
  isStarred,
  onToggleStar,
}: ArtifactContentProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportUrl, setExportUrl] = useState<string | null>(null);
  const [editedContent, setEditedContent] = useState<SheetContent | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const sourceMode = artifact.sourceData?.sourceMode || artifact.content?.sourceMode;

  const handleDownload = () => {
    let content = '';
    let filename = artifact.title.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    let mimeType = 'text/plain';

    switch (artifact.type) {
      case 'table':
        const headers = artifact.content.headers?.join(',') || '';
        const rows = artifact.content.rows?.map((row: any[]) => row.join(',')) || [];
        content = [headers, ...rows].join('\n');
        filename += '.csv';
        mimeType = 'text/csv';
        break;

      case 'email':
        content = `To: ${artifact.content.to || ''}\nSubject: ${artifact.content.subject || ''}\n\n${artifact.content.body || ''}`;
        filename += '.txt';
        break;

      case 'doc':
        content = artifact.content.body || artifact.content.text || JSON.stringify(artifact.content, null, 2);
        filename += '.txt';
        break;

      case 'slides':
        const slides = artifact.content.slides || [];
        content = slides.map((slide: any, i: number) => {
          let slideContent = `# Slide ${i + 1}: ${slide.title || ''}\n`;
          if (slide.subtitle) slideContent += `\n_${slide.subtitle}_\n`;
          if (slide.bullets) slideContent += '\n' + slide.bullets.map((b: string) => `- ${b}`).join('\n');
          return slideContent;
        }).join('\n\n---\n\n');
        filename += '.md';
        break;

      case 'sheet':
        const sheet = artifact.content.sheets?.[0];
        if (sheet?.data) {
          content = sheet.data.map((row: any[]) => row.join(',')).join('\n');
        }
        filename += '.csv';
        mimeType = 'text/csv';
        break;

      default:
        content = JSON.stringify(artifact.content, null, 2);
        filename += '.json';
        mimeType = 'application/json';
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSheetContentChange = (newContent: SheetContent) => {
    setEditedContent(newContent);
    setHasChanges(true);
  };

  const handleSaveChanges = () => {
    if (editedContent && hasChanges) {
      onUpdate?.({ content: editedContent });
      setHasChanges(false);
    }
  };

  const handleExportToGoogle = async () => {
    setIsExporting(true);
    setExportError(null);
    setExportUrl(null);

    try {
      const response = await fetch('/api/artifacts/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          artifactId: artifact.id,
          artifactType: artifact.type,
          content: artifact.content,
          title: artifact.title,
        }),
      });

      const data = await response.json();

      if (data.success && data.googleUrl) {
        setExportUrl(data.googleUrl);
        onUpdate?.({
          status: 'exported',
          googleId: data.googleId,
          content: {
            ...artifact.content,
            googleSlidesUrl: artifact.type === 'slides' ? data.googleUrl : artifact.content?.googleSlidesUrl,
            exportedToGoogle: true,
          },
        });
        window.open(data.googleUrl, '_blank');
      } else if (data.fallback === 'download') {
        setExportError(data.message || 'Google export not available. Please download the file.');
      } else {
        setExportError(data.error || 'Export failed');
      }
    } catch (error) {
      setExportError('Failed to export. Please try downloading instead.');
    } finally {
      setIsExporting(false);
    }
  };

  const renderContent = () => {
    switch (artifact.type) {
      case 'slides':
        return <SlidesViewer content={artifact.content} />;
      case 'sheet':
        return (
          <SheetViewer 
            content={editedContent || artifact.content} 
            onContentChange={handleSheetContentChange}
            readOnly={!onUpdate}
          />
        );
      case 'doc':
        return <DocViewer content={artifact.content} />;
      case 'email':
        return (
          <EmailPreview
            content={artifact.content}
            onUpdate={(updates) => onUpdate?.({ content: { ...artifact.content, ...updates } })}
          />
        );
      case 'form':
        return <FormViewer content={artifact.content} />;
      case 'table':
        return <TableViewer content={artifact.content} />;
      case 'drive':
        return <DriveViewer content={artifact.content} />;
      default:
        return (
          <div className="flex items-center justify-center h-full text-brand-gray-medium">
            Unknown artifact type
          </div>
        );
    }
  };

  const getTypeLabel = () => {
    const labels: Record<string, string> = {
      slides: 'Presentation',
      sheet: 'Spreadsheet',
      doc: 'Document',
      email: 'Email',
      form: 'Form',
      table: 'Table',
      drive: 'Google Drive',
    };
    return labels[artifact.type] || artifact.type;
  };

  const getStatusColor = () => {
    const colors: Record<string, string> = {
      draft: 'bg-amber-100 text-amber-700',
      ready: 'bg-green-100 text-green-700',
      exported: 'bg-blue-100 text-blue-700',
      sent: 'bg-green-100 text-green-700',
    };
    return colors[artifact.status] || 'bg-gray-100 text-gray-700';
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-divider bg-brand-gray-bg/30">
        <div className="flex items-center gap-2">
          <span className="text-xs text-brand-gray-medium">{getTypeLabel()}</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${getStatusColor()}`}>
            {artifact.status.toUpperCase()}
          </span>
          {sourceMode === 'demo_seed' && (
            <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold bg-amber-100 text-amber-700">
              DEMO MODE
            </span>
          )}
          {sourceMode === 'live_drive' && (
            <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold bg-blue-100 text-blue-700">
              LIVE DRIVE
            </span>
          )}
          {sourceMode === 'public_drive' && (
            <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold bg-emerald-100 text-emerald-700">
              PUBLIC DRIVE
            </span>
          )}
          {artifact.type === 'drive' && isStarred && (
            <Star className="w-3.5 h-3.5 text-yellow-500 fill-yellow-500" />
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasChanges && onUpdate && (
            <button
              onClick={handleSaveChanges}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-brand-heat text-white hover:bg-brand-heat-light rounded-lg transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </button>
          )}
          
          {artifact.type === 'drive' && onToggleStar && (
            <button
              onClick={onToggleStar}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg transition-colors ${
                isStarred 
                  ? 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200' 
                  : 'text-brand-gray-medium hover:text-yellow-600 hover:bg-yellow-50'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${isStarred ? 'fill-current' : ''}`} />
              {isStarred ? 'Starred' : 'Star'}
            </button>
          )}

          <button
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-brand-gray-medium hover:text-brand-gray-dark hover:bg-brand-gray-bg rounded-lg transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </button>

          {(artifact.type === 'slides' || artifact.type === 'sheet' || artifact.type === 'doc' || artifact.type === 'table') && (
            <button
              onClick={handleExportToGoogle}
              disabled={isExporting}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-brand-heat text-white hover:bg-brand-heat-light rounded-lg transition-colors disabled:opacity-50"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {isExporting ? 'Exporting...' : 'Open in Google'}
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      {sourceMode === 'demo_seed' && (
        <div className="px-4 py-2 border-b border-amber-200 bg-amber-50 text-xs text-amber-800">
          Demo Mode: this artifact was generated from bundled seeded workspace data, not from a live Google Drive folder.
        </div>
      )}
      {sourceMode === 'public_drive' && (
        <div className="px-4 py-2 border-b border-emerald-200 bg-emerald-50 text-xs text-emerald-800">
          Public Drive Mode: this artifact was generated from public Google Drive links. No account access was used.
        </div>
      )}
      <div className="flex-1 overflow-auto bg-brand-gray-bg p-4">
        <div className="h-full bg-white rounded-lg shadow-sm border border-divider overflow-auto">
          {renderContent()}
        </div>
      </div>

      {/* Export Error / Success */}
      {(exportError || exportUrl) && (
        <div className={`px-4 py-2 border-t ${exportError ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
          <p className={`text-xs ${exportError ? 'text-red-600' : 'text-green-600'}`}>
            {exportError || `Opened in Google: ${exportUrl}`}
          </p>
        </div>
      )}

      {/* Footer */}
      <div className="px-4 py-2 border-t border-divider bg-brand-gray-bg">
        <div className="flex items-center justify-between text-[10px] text-brand-gray-light">
          <span>Created {new Date(artifact.createdAt).toLocaleString()}</span>
          {artifact.sourceData?.scrapedUrls && (
            <span>{artifact.sourceData.scrapedUrls.length} sources</span>
          )}
        </div>
      </div>
    </div>
  );
}
