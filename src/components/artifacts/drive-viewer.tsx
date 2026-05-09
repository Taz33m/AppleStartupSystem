'use client';

import { useState } from 'react';
import Image from 'next/image';
import { 
  Folder, FolderOpen, FileText, Table, Presentation, 
  Image as ImageIcon, File, ChevronRight, ChevronDown,
  ExternalLink, RefreshCw, Loader2, Search, FileCode,
  MoreVertical, Download, Eye, Sparkles
} from 'lucide-react';
import type { DriveContent, DriveItem } from '@/types/artifacts';

interface DriveViewerProps {
  content: DriveContent;
}

export function DriveViewer({ content }: DriveViewerProps) {
  const [items, setItems] = useState<DriveItem[]>(content.items || []);
  const [selectedItem, setSelectedItem] = useState<DriveItem | null>(content.selectedItem || null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<'tree' | 'grid'>('tree');
  const isDemoWorkspace = (content as any).sourceMode === 'demo_seed';

  const handleToggleFolder = (itemId: string) => {
    const toggleItem = (items: DriveItem[]): DriveItem[] => {
      return items.map(item => {
        if (item.id === itemId && item.type === 'folder') {
          return { ...item, isExpanded: !item.isExpanded };
        }
        if (item.children) {
          return { ...item, children: toggleItem(item.children) };
        }
        return item;
      });
    };
    setItems(toggleItem(items));
  };

  const handleSelectItem = (item: DriveItem) => {
    setSelectedItem(item);
    if (item.type === 'folder') {
      handleToggleFolder(item.id);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const response = await fetch('/api/google/files?recursive=true');
      const data = await response.json();
      if (data.files) {
        // Convert flat files to tree structure
        const tree = buildTree(data.files);
        setItems(tree);
      }
    } catch (error) {
      console.error('Failed to refresh:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const buildTree = (files: any[]): DriveItem[] => {
    const root: DriveItem[] = [];
    const map = new Map<string, DriveItem>();

    // First pass: create all items
    files.forEach((file: any) => {
      const type = getFileType(file.mimeType);
      map.set(file.id, {
        id: file.id,
        name: file.name,
        mimeType: file.mimeType,
        modifiedTime: file.modifiedTime,
        size: file.size,
        webViewLink: file.webViewLink,
        thumbnailLink: file.thumbnailLink,
        type,
        children: type === 'folder' ? [] : undefined,
        isExpanded: false,
      });
    });

    // Second pass: build hierarchy based on path
    files.forEach((file: any) => {
      const item = map.get(file.id)!;
      const pathParts = file.path?.split('/').filter(Boolean) || [file.name];
      
      if (pathParts.length === 1) {
        // Root level item
        root.push(item);
      } else {
        // Find parent and add to children
        const parentName = pathParts[pathParts.length - 2];
        const parent = Array.from(map.values()).find(i => i.name === parentName && i.type === 'folder');
        if (parent) {
          parent.children = parent.children || [];
          parent.children.push(item);
        } else {
          root.push(item);
        }
      }
    });

    return root;
  };

  const getFileType = (mimeType: string): DriveItem['type'] => {
    if (mimeType === 'application/vnd.google-apps.folder') return 'folder';
    if (mimeType.includes('document')) return 'document';
    if (mimeType.includes('spreadsheet')) return 'spreadsheet';
    if (mimeType.includes('presentation')) return 'presentation';
    if (mimeType.includes('pdf')) return 'pdf';
    if (mimeType.includes('image')) return 'image';
    return 'other';
  };

  const getFileIcon = (item: DriveItem, isExpanded?: boolean) => {
    const className = "w-5 h-5";
    
    switch (item.type) {
      case 'folder':
        return isExpanded ? 
          <FolderOpen className={`${className} text-yellow-500`} /> : 
          <Folder className={`${className} text-yellow-500`} />;
      case 'spreadsheet':
        return <Table className={`${className} text-green-600`} />;
      case 'document':
        return <FileText className={`${className} text-blue-600`} />;
      case 'presentation':
        return <Presentation className={`${className} text-orange-600`} />;
      case 'pdf':
        return <FileCode className={`${className} text-red-500`} />;
      case 'image':
        return item.thumbnailLink ? (
          <img src={item.thumbnailLink} alt="" className="w-5 h-5 rounded object-cover" />
        ) : (
          <ImageIcon className={`${className} text-purple-600`} />
        );
      default:
        return <File className={`${className} text-gray-500`} />;
    }
  };

  const filterItems = (items: DriveItem[]): DriveItem[] => {
    if (!searchQuery) return items;
    
    return items.filter(item => {
      const matches = item.name.toLowerCase().includes(searchQuery.toLowerCase());
      if (item.children) {
        const childMatches = filterItems(item.children);
        return matches || childMatches.length > 0;
      }
      return matches;
    });
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatSize = (size?: string) => {
    if (!size) return '';
    const bytes = parseInt(size);
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const renderTreeItem = (item: DriveItem, depth: number = 0) => {
    const isSelected = selectedItem?.id === item.id;
    const hasChildren = item.children && item.children.length > 0;
    const isExpanded = item.isExpanded;

    return (
      <div key={item.id}>
        <div
          onClick={() => handleSelectItem(item)}
          className={`flex items-center gap-2 px-3 py-2 cursor-pointer transition-colors hover:bg-brand-gray-bg ${
            isSelected ? 'bg-brand-accent-muted/50 border-l-2 border-brand-accent' : 'border-l-2 border-transparent'
          }`}
          style={{ paddingLeft: `${12 + depth * 20}px` }}
        >
          {/* Expand/collapse arrow for folders */}
          {item.type === 'folder' && hasChildren ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleToggleFolder(item.id);
              }}
              className="p-0.5 hover:bg-brand-gray-bg rounded"
            >
              {isExpanded ? (
                <ChevronDown className="w-4 h-4 text-brand-gray-medium" />
              ) : (
                <ChevronRight className="w-4 h-4 text-brand-gray-medium" />
              )}
            </button>
          ) : (
            <span className="w-5" />
          )}

          {/* File/Folder icon */}
          {getFileIcon(item, isExpanded)}

          {/* Name */}
          <span className={`flex-1 text-sm truncate ${isSelected ? 'font-medium text-brand-navy' : 'text-brand-gray-dark'}`}>
            {item.name}
          </span>

          {/* Date */}
          <span className="text-[10px] text-brand-gray-light hidden sm:block">
            {formatDate(item.modifiedTime)}
          </span>

          {/* Size */}
          {item.size && (
            <span className="text-[10px] text-brand-gray-light w-16 text-right hidden sm:block">
              {formatSize(item.size)}
            </span>
          )}
        </div>

        {/* Render children if expanded */}
        {item.type === 'folder' && isExpanded && item.children && (
          <div>
            {item.children.map(child => renderTreeItem(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const filteredItems = filterItems(items);

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="flex items-center gap-4 p-4 border-b border-divider">
        <Image
          src="/GDrive.png"
          alt="Google Drive"
          width={40}
          height={40}
          className="rounded-lg"
        />
        <div className="flex-1">
          <h3 className="font-semibold text-ink">{content.folderName}</h3>
          <p className="text-xs text-brand-gray-medium">
            {items.length} items • {isDemoWorkspace ? 'Demo Mode' : `Last updated ${formatDate(content.items[0]?.modifiedTime || new Date().toISOString())}`}
          </p>
        </div>
        
        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-brand-gray-light" />
          <input
            type="text"
            placeholder="Search files..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 pr-4 py-1.5 text-sm border border-divider rounded-lg focus:outline-none focus:border-brand-accent w-48"
          />
        </div>

        {/* Refresh */}
        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="p-2 text-brand-gray-medium hover:text-brand-gray-dark hover:bg-brand-gray-bg rounded-lg transition-colors"
          title="Refresh"
        >
          <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* File Tree */}
        <div className="flex-1 overflow-y-auto border-r border-divider">
          {filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-brand-gray-medium">
              <Folder className="w-12 h-12 mb-2 opacity-50" />
              <p className="text-sm">No files found</p>
              {searchQuery && (
                <p className="text-xs mt-1">Try a different search term</p>
              )}
            </div>
          ) : (
            <div className="py-2">
              {filteredItems.map(item => renderTreeItem(item))}
            </div>
          )}
        </div>

        {/* Preview Panel */}
        {selectedItem && (
          <div className="w-80 bg-brand-gray-bg/30 p-4 overflow-y-auto">
            <div className="flex flex-col items-center text-center mb-4">
              <div className="w-16 h-16 mb-3">
                {getFileIcon(selectedItem)}
              </div>
              <h4 className="font-medium text-ink break-all">{selectedItem.name}</h4>
              <p className="text-xs text-brand-gray-medium capitalize">{selectedItem.type}</p>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-brand-gray-medium">Modified</span>
                <span className="text-brand-gray-dark">{formatDate(selectedItem.modifiedTime)}</span>
              </div>
              {selectedItem.size && (
                <div className="flex justify-between">
                  <span className="text-brand-gray-medium">Size</span>
                  <span className="text-brand-gray-dark">{formatSize(selectedItem.size)}</span>
                </div>
              )}
            </div>

            <div className="mt-6 space-y-2">
              {selectedItem.webViewLink && (
                <a
                  href={selectedItem.webViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full px-4 py-2 bg-brand-navy text-white rounded-lg hover:bg-brand-navy-light transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  Open in Google Drive
                </a>
              )}
            </div>

            {/* AI Analysis Hint */}
            <div className="mt-6 p-3 bg-brand-accent-muted/30 rounded-lg">
              <p className="text-xs text-brand-accent font-medium mb-1">
                {isDemoWorkspace ? 'Demo Workspace' : 'AI Has Drive Context'}
              </p>
              <p className="text-[10px] text-brand-gray-medium">
                {isDemoWorkspace
                  ? 'Seeded files are bundled for the hackathon demo and are clearly labeled as demo data.'
                  : 'Ask for a pitch deck to generate a source-backed presentation from these files.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
