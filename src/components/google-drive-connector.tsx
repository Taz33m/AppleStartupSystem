'use client';

import { useState, useEffect, useCallback } from 'react';
import { useUser } from '@clerk/nextjs';
import { Folder, FolderOpen, FileText, Table, Presentation, Image as ImageIcon, File,
         RefreshCw, Check, Unlink, Loader2, ExternalLink, User, AlertCircle } from 'lucide-react';

interface GoogleDriveStatus {
  connected: boolean;
  folderSelected: boolean;
  folderId?: string;
  folderName?: string;
  connectedAt?: string;
  needsAuth?: boolean;
  error?: string;
}

interface DriveFolder {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
}

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  size?: string;
  path: string;
  depth: number;
  webViewLink?: string;
  thumbnailLink?: string;
}

interface GoogleDriveConnectorProps {
  isCollapsed?: boolean;
}

export function GoogleDriveConnector({ isCollapsed }: GoogleDriveConnectorProps) {
  const { user } = useUser();
  const [status, setStatus] = useState<GoogleDriveStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [showFolderSelector, setShowFolderSelector] = useState(false);
  const [folders, setFolders] = useState<DriveFolder[]>([]);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkStatus = useCallback(async () => {
    console.log('[GoogleDrive] Checking status...');
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/google/status');
      const data = await response.json();
      
      console.log('[GoogleDrive] Status response:', data);
      setStatus(data);
      
      // Only load files if properly connected with tokens AND folder selected
      if (data.connected && data.folderSelected) {
        console.log('[GoogleDrive] Connected and folder selected, loading files...');
        loadFiles();
      } else {
        console.log('[GoogleDrive] Not ready for files:', { 
          connected: data.connected, 
          folderSelected: data.folderSelected,
          needsAuth: data.needsAuth 
        });
      }
    } catch (err: any) {
      console.error('[GoogleDrive] Error checking status:', err);
      setError('Failed to check Google Drive status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  // PROPER OAuth flow - redirect to Google
  const connectGoogle = async () => {
    console.log('[GoogleDrive] Initiating OAuth flow...');
    setIsConnecting(true);
    setError(null);
    
    try {
      // Get the OAuth URL from our backend
      const response = await fetch('/api/google/auth');
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to get auth URL');
      }

      if (!data.authUrl) {
        throw new Error('No auth URL returned');
      }

      console.log('[GoogleDrive] Redirecting to:', data.authUrl);
      
      // Redirect the whole page to Google OAuth
      window.location.href = data.authUrl;
    } catch (err: any) {
      console.error('[GoogleDrive] Connection error:', err);
      setError(err.message || 'Failed to connect Google Drive');
      setIsConnecting(false);
    }
  };

  const loadFolders = async (parentId: string = 'root') => {
    console.log('[GoogleDrive] Loading folders for parent:', parentId);
    setError(null);
    
    try {
      const response = await fetch(`/api/google/folders?parentId=${parentId}`);
      const data = await response.json();
      
      console.log('[GoogleDrive] Folders response:', data);
      
      if (!response.ok) {
        // If auth failed, mark as needing auth
        if (response.status === 401 || data.needsAuth) {
          setStatus(prev => prev ? { ...prev, connected: false, needsAuth: true } : null);
          throw new Error('Google Drive authentication required. Please connect again.');
        }
        throw new Error(data.error || 'Failed to load folders');
      }
      
      if (data.folders) {
        setFolders(data.folders);
        setShowFolderSelector(true);
        console.log('[GoogleDrive] Loaded', data.folders.length, 'folders');
      }
    } catch (err: any) {
      console.error('[GoogleDrive] Error loading folders:', err);
      setError(err.message);
    }
  };

  const selectFolder = async (folderId: string, folderName: string) => {
    console.log('[GoogleDrive] Selecting folder:', folderName);
    setError(null);
    
    try {
      const response = await fetch('/api/google/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folderId, folderName }),
      });

      const data = await response.json();
      console.log('[GoogleDrive] Select folder response:', data);

      if (!response.ok) {
        throw new Error(data.error || 'Failed to select folder');
      }

      // Update local status immediately
      setStatus(prev => prev ? { 
        ...prev, 
        folderSelected: true, 
        folderId, 
        folderName 
      } : null);
      setShowFolderSelector(false);
      
      // Dispatch event to create drive artifact automatically
      window.dispatchEvent(new CustomEvent('driveFolderSelected', {
        detail: { folderId, folderName }
      }));
      
      // Still refresh status in background
      await checkStatus();
    } catch (err: any) {
      console.error('[GoogleDrive] Error selecting folder:', err);
      setError(err.message);
    }
  };

  const loadFiles = async () => {
    console.log('[GoogleDrive] Loading files...');
    setIsLoadingFiles(true);
    setError(null);
    
    try {
      const response = await fetch('/api/google/files?recursive=true');
      const data = await response.json();
      
      console.log('[GoogleDrive] Files response:', data);
      
      if (!response.ok) {
        if (response.status === 401 || data.needsAuth) {
          setStatus(prev => prev ? { ...prev, connected: false, needsAuth: true } : null);
          throw new Error('Google Drive authentication required');
        }
        throw new Error(data.error || 'Failed to load files');
      }
      
      if (data.files) {
        setFiles(data.files);
        console.log('[GoogleDrive] Loaded', data.files.length, 'files');
      }
    } catch (err: any) {
      console.error('[GoogleDrive] Error loading files:', err);
      setError(err.message);
    } finally {
      setIsLoadingFiles(false);
    }
  };

  const disconnect = async () => {
    console.log('[GoogleDrive] Disconnecting...');
    try {
      const response = await fetch('/api/google/status', { method: 'DELETE' });
      const data = await response.json();
      console.log('[GoogleDrive] Disconnect response:', data);
      
      if (response.ok) {
        setStatus({ connected: false, folderSelected: false, needsAuth: true });
        setFiles([]);
        setFolders([]);
      }
    } catch (err: any) {
      console.error('[GoogleDrive] Error disconnecting:', err);
      setError(err.message);
    }
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.includes('spreadsheet')) return <Table className="w-4 h-4 text-green-600" />;
    if (mimeType.includes('document')) return <FileText className="w-4 h-4 text-blue-600" />;
    if (mimeType.includes('presentation')) return <Presentation className="w-4 h-4 text-orange-600" />;
    if (mimeType.includes('image')) return <ImageIcon className="w-4 h-4 text-purple-600" />;
    return <File className="w-4 h-4 text-gray-500" />;
  };

  if (loading) {
    if (isCollapsed) return null;
    return (
      <div className="px-3 py-2">
        <div className="flex items-center gap-2 text-xs text-brand-gray-medium">
          <Loader2 className="w-3 h-3 animate-spin" />
          Checking Drive...
        </div>
      </div>
    );
  }

  // NOT CONNECTED - Show connect button (CRITICAL: Don't show folders!)
  if (!status?.connected || status?.needsAuth) {
    if (isCollapsed) return null;
    
    return (
      <div className="px-3 py-2 border-t border-divider">
        <div className="flex items-center gap-2 mb-2">
          <AlertCircle className="w-4 h-4 text-orange-500" />
          <span className="text-xs font-medium text-orange-600">Google Drive Not Connected</span>
        </div>
        
        <button
          onClick={connectGoogle}
          disabled={isConnecting}
          className="w-full flex items-center gap-2 px-3 py-2 bg-brand-navy text-white rounded-lg hover:bg-brand-navy-light transition-colors text-sm font-medium"
        >
          {isConnecting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Folder className="w-4 h-4" />
          )}
          {isConnecting ? 'Connecting...' : 'Connect Google Drive'}
        </button>
        
        {error && (
          <p className="text-[10px] text-red-500 mt-2 px-1">{error}</p>
        )}
        
        <p className="text-[10px] text-brand-gray-light mt-2 px-1">
          Click to authorize access to your Google Drive files
        </p>
      </div>
    );
  }

  // CONNECTED but no folder selected - Show folder selector
  if (status.connected && !status.folderSelected) {
    if (isCollapsed) return null;

    return (
      <div className="px-3 py-2 border-t border-divider">
        <div className="flex items-center gap-2 mb-2">
          <Check className="w-4 h-4 text-green-500" />
          <span className="text-xs font-medium text-green-600">Google Drive Connected</span>
        </div>
        
        {!showFolderSelector ? (
          <button
            onClick={() => loadFolders('root')}
            className="w-full flex items-center gap-2 px-3 py-2 bg-brand-navy text-white rounded-lg hover:bg-brand-navy-light transition-colors text-sm"
          >
            <FolderOpen className="w-4 h-4" />
            Select Workspace Folder
          </button>
        ) : (
          <div className="bg-brand-gray-bg rounded-lg p-2 max-h-48 overflow-y-auto relative z-50">
            <p className="text-[10px] text-brand-gray-medium mb-2 px-1">
              Choose a folder:
            </p>
            {folders.length === 0 ? (
              <div className="text-xs text-brand-gray-medium px-2 py-1">
                No folders found
              </div>
            ) : (
              folders.map((folder) => (
                <button
                  key={folder.id}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    console.log('[GoogleDrive] Folder clicked:', folder.name);
                    selectFolder(folder.id, folder.name);
                  }}
                  className="w-full flex items-center gap-2 px-2 py-2 text-sm text-brand-gray-dark hover:bg-white rounded transition-colors text-left cursor-pointer"
                  style={{ pointerEvents: 'auto' }}
                >
                  <Folder className="w-4 h-4 text-yellow-500 flex-shrink-0" />
                  <span className="truncate">{folder.name}</span>
                </button>
              ))
            )}
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                console.log('[GoogleDrive] Root Drive clicked');
                selectFolder('root', 'My Drive');
              }}
              className="w-full mt-2 flex items-center gap-2 px-2 py-2 text-xs text-brand-gray-medium hover:bg-white rounded transition-colors text-left cursor-pointer border-t border-divider pt-2"
              style={{ pointerEvents: 'auto' }}
            >
              <Check className="w-3 h-3 flex-shrink-0" />
              Use Root Drive
            </button>
          </div>
        )}
        
        {error && (
          <p className="text-[10px] text-red-500 mt-2 px-1">{error}</p>
        )}
      </div>
    );
  }

  // FULLY CONNECTED - Show file browser
  if (isCollapsed) {
    return (
      <div className="p-3 border-t border-divider flex justify-center" title={status.folderName}>
        <FolderOpen className="w-5 h-5 text-green-500" />
      </div>
    );
  }

  return (
    <div className="border-t border-divider">
      {/* Header */}
      <div className="px-3 py-2 bg-brand-gray-bg/50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <FolderOpen className="w-4 h-4 text-green-500 flex-shrink-0" />
            <span className="text-xs font-medium text-brand-gray-dark truncate">
              {status.folderName}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                // Dispatch event to create drive artifact
                window.dispatchEvent(new CustomEvent('createDriveArtifact'));
              }}
              className="p-1 hover:bg-brand-gray-bg rounded transition-colors"
              title="Open in Artifact Panel"
            >
              <ExternalLink className="w-3 h-3 text-brand-gray-medium" />
            </button>
            <button
              onClick={() => loadFiles()}
              disabled={isLoadingFiles}
              className="p-1 hover:bg-brand-gray-bg rounded transition-colors"
              title="Refresh"
            >
              <RefreshCw className={`w-3 h-3 text-brand-gray-medium ${isLoadingFiles ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={disconnect}
              className="p-1 hover:bg-brand-gray-bg rounded transition-colors"
              title="Disconnect"
            >
              <Unlink className="w-3 h-3 text-brand-gray-medium" />
            </button>
          </div>
        </div>
      </div>

      {/* File Stats */}
      {files.length > 0 && (
        <div className="px-3 py-1 border-b border-divider bg-white">
          <div className="flex items-center gap-2 text-[10px] text-brand-gray-medium">
            <span>{files.length} files</span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Table className="w-3 h-3 text-green-600" />
              {files.filter(f => f.mimeType.includes('spreadsheet')).length}
            </span>
            <span className="flex items-center gap-1">
              <FileText className="w-3 h-3 text-blue-600" />
              {files.filter(f => f.mimeType.includes('document')).length}
            </span>
          </div>
        </div>
      )}

      {/* File List */}
      <div className="max-h-64 overflow-y-auto">
        {isLoadingFiles ? (
          <div className="flex items-center justify-center py-4">
            <Loader2 className="w-4 h-4 animate-spin text-brand-gray-medium" />
          </div>
        ) : files.length === 0 ? (
          <div className="px-3 py-4 text-center">
            <p className="text-xs text-brand-gray-medium">No files found</p>
          </div>
        ) : (
          <div className="py-1">
            {files.slice(0, 20).map((file) => (
              <a
                key={file.id}
                href={file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-3 py-1.5 hover:bg-brand-gray-bg transition-colors group"
                style={{ paddingLeft: `${12 + file.depth * 12}px` }}
              >
                {getFileIcon(file.mimeType)}
                <span className="text-xs text-brand-gray-dark truncate group-hover:text-brand-navy flex-1">
                  {file.name}
                </span>
                <ExternalLink className="w-3 h-3 text-brand-gray-light opacity-0 group-hover:opacity-100" />
              </a>
            ))}
            {files.length > 20 && (
              <p className="px-3 py-1 text-[10px] text-brand-gray-medium text-center">
                + {files.length - 20} more files
              </p>
            )}
          </div>
        )}
      </div>
      
      {error && (
        <div className="px-3 py-2 border-t border-divider bg-red-50">
          <p className="text-[10px] text-red-600">{error}</p>
        </div>
      )}
    </div>
  );
}
