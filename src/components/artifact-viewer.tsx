'use client';

import { useState } from 'react';
import { X, Download, ChevronLeft, ChevronRight, ExternalLink, Save, Star } from 'lucide-react';
import type { Artifact, SheetContent } from '@/types/artifacts';
import { SlidesViewer } from './artifacts/slides-viewer';
import { SheetViewer } from './artifacts/sheet-viewer';
import { DocViewer } from './artifacts/doc-viewer';
import { EmailPreview } from './artifacts/email-preview';
import { FormViewer } from './artifacts/form-viewer';
import { TableViewer } from './artifacts/table-viewer';
import { DriveViewer } from './artifacts/drive-viewer';

interface ArtifactViewerProps {
  artifact: Artifact;
  allArtifacts?: Artifact[];
  onArtifactChange?: (id: string) => void;
  onClose: () => void;
  onUpdateArtifact?: (id: string, updates: Partial<Artifact>) => void;
  isStarred?: boolean;
  onToggleStar?: () => void;
}

export function ArtifactViewer({
  artifact,
  allArtifacts = [],
  onArtifactChange,
  onClose,
  onUpdateArtifact,
  isStarred,
  onToggleStar,
}: ArtifactViewerProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportUrl, setExportUrl] = useState<string | null>(null);
  const [editedContent, setEditedContent] = useState<SheetContent | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  
  const currentIndex = allArtifacts.findIndex(a => a.id === artifact.id);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < allArtifacts.length - 1;

  const handlePrev = () => {
    if (hasPrev && onArtifactChange) {
      onArtifactChange(allArtifacts[currentIndex - 1].id);
    }
  };

  const handleNext = () => {
    if (hasNext && onArtifactChange) {
      onArtifactChange(allArtifacts[currentIndex + 1].id);
    }
  };

  const handleDownload = () => {
    let content = '';
    let filename = artifact.title.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    let mimeType = 'text/plain';

    switch (artifact.type) {
      case 'table':
        // Convert table to CSV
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
        // Convert slides to markdown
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
        // Convert sheets to CSV (first sheet)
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

    // Create and trigger download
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
      onUpdateArtifact?.(artifact.id, { content: editedContent });
      setHasChanges(false);
    }
  };

  const renderArtifactContent = () => {
    switch (artifact.type) {
      case 'slides':
        return <SlidesViewer content={artifact.content} />;
      case 'sheet':
        return (
          <SheetViewer 
            content={editedContent || artifact.content} 
            onContentChange={handleSheetContentChange}
            readOnly={!onUpdateArtifact}
          />
        );
      case 'doc':
        return <DocViewer content={artifact.content} />;
      case 'email':
        return <EmailPreview content={artifact.content} />;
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
      draft: 'bg-brand-warning/10 text-brand-warning',
      ready: 'bg-brand-success/10 text-brand-success',
      exported: 'bg-brand-accent/10 text-brand-accent',
      sent: 'bg-brand-success/10 text-brand-success',
    };
    return colors[artifact.status] || 'bg-brand-gray-muted text-brand-gray-medium';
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
        // Open in new tab
        window.open(data.googleUrl, '_blank');
      } else if (data.fallback === 'download') {
        // Show error and suggest download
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

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-divider">
        <div className="flex items-center gap-3">
          {/* Navigation arrows */}
          {allArtifacts.length > 1 && onArtifactChange && (
            <div className="flex items-center gap-1">
              <button
                onClick={handlePrev}
                disabled={!hasPrev}
                className="p-1 hover:bg-brand-gray-bg rounded disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs text-brand-gray-medium">
                {currentIndex + 1} / {allArtifacts.length}
              </span>
              <button
                onClick={handleNext}
                disabled={!hasNext}
                className="p-1 hover:bg-brand-gray-bg rounded disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Title and type */}
          <div>
            <h3 className="font-semibold text-ink">{artifact.title}</h3>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs text-brand-gray-medium">{getTypeLabel()}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${getStatusColor()}`}>
                {artifact.status.toUpperCase()}
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {/* Star button for drive artifacts */}
          {artifact.type === 'drive' && onToggleStar && (
            <button
              onClick={onToggleStar}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg transition-colors ${
                isStarred 
                  ? 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200' 
                  : 'text-brand-gray-medium hover:text-yellow-600 hover:bg-yellow-50'
              }`}
              title={isStarred ? 'Unstar this Drive' : 'Star this Drive'}
            >
              <Star className={`w-4 h-4 ${isStarred ? 'fill-current' : ''}`} />
              {isStarred ? 'Starred' : 'Star'}
            </button>
          )}
          {hasChanges && onUpdateArtifact && (
            <button
              onClick={handleSaveChanges}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-brand-heat text-white hover:bg-brand-heat-light rounded-lg transition-colors"
            >
              <Save className="w-4 h-4" />
              Save
            </button>
          )}
          <button
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-brand-gray-medium hover:text-brand-gray-dark hover:bg-brand-gray-bg rounded-lg transition-colors"
          >
            <Download className="w-4 h-4" />
            Download
          </button>
          {(artifact.type === 'slides' || artifact.type === 'sheet' || artifact.type === 'doc' || artifact.type === 'table') && (
            <button
              onClick={handleExportToGoogle}
              disabled={isExporting}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-brand-heat text-white hover:bg-brand-heat-light rounded-lg transition-colors disabled:opacity-50"
            >
              <ExternalLink className="w-4 h-4" />
              {isExporting ? 'Exporting...' : 'Open in Google'}
            </button>
          )}
          <button
            onClick={onClose}
            className="p-1.5 text-brand-gray-medium hover:text-brand-gray-dark hover:bg-brand-gray-bg rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto bg-brand-gray-bg p-4">
        <div className="h-full bg-white rounded-lg shadow-sm border border-divider overflow-auto">
          {renderArtifactContent()}
        </div>
      </div>

      {/* Export Error / Success Message */}
      {(exportError || exportUrl) && (
        <div className={`px-4 py-2 border-t ${exportError ? 'bg-brand-warning/10 border-brand-warning/20' : 'bg-brand-success/10 border-brand-success/20'}`}>
          <p className={`text-xs ${exportError ? 'text-brand-warning' : 'text-brand-success'}`}>
            {exportError || `Opened in Google: ${exportUrl}`}
          </p>
        </div>
      )}

      {/* Footer */}
      <div className="px-4 py-2 border-t border-divider bg-brand-gray-bg">
        <div className="flex items-center justify-between text-[10px] text-brand-gray-light">
          <span>
            Created {new Date(artifact.createdAt).toLocaleString()}
          </span>
          {artifact.sourceData?.scrapedUrls && (
            <span>
              {artifact.sourceData.scrapedUrls.length} sources
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
