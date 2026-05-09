export type ArtifactType = 'slides' | 'sheet' | 'doc' | 'email' | 'form' | 'table' | 'drive' | 'gmail';

export interface Artifact {
  id: string;
  type: ArtifactType;
  title: string;
  content: any; // Type-specific content
  createdAt: Date;
  sourceData?: {
    driveFiles?: string[];
    scrapedUrls?: string[];
    parsedDocs?: string[];
    sourceMode?: 'live_drive' | 'demo_seed' | 'public_drive';
    sources?: Array<{
      id: string;
      title: string;
      type: 'drive' | 'web' | 'gmail';
      url?: string;
      excerpt?: string;
    }>;
  };
  status: 'draft' | 'ready' | 'exported' | 'sent';
  googleId?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  toolCalls?: any[];
  artifacts?: string[];
}

// Slides artifact content (GSlides-compatible)
export interface SlideContent {
  title?: string;
  slides: Array<{
    title: string;
    subtitle?: string;
    bullets?: string[];
    imageUrl?: string;
    layout: 'title' | 'bullets' | 'image' | 'two-column' | 'blank';
    sourceRefs?: string[];
    needsInput?: boolean;
    speakerNotes?: string;
  }>;
  googleSlidesUrl?: string;
  exportedToGoogle?: boolean;
  theme?: 'light' | 'dark' | 'brand';
  sourceMode?: 'live_drive' | 'demo_seed' | 'public_drive';
  sources?: Array<{
    id: string;
    title: string;
    type: 'drive' | 'web' | 'gmail';
    url?: string;
    excerpt?: string;
  }>;
}

// Sheet artifact content
export interface SheetContent {
  sheets: Array<{
    name: string;
    data: (string | number | null)[][];
    columnWidths?: number[];
  }>;
  fileName?: string;
  templateId?: string;
}

// Document artifact content
export interface DocContent {
  markdown: string;
  sections?: Array<{
    heading: string;
    content: string;
  }>;
}

// Email artifact content
export interface EmailContent {
  to: string;
  subject: string;
  body: string;
  attachments?: Array<{
    name: string;
    url: string;
  }>;
  status: 'draft' | 'scheduled' | 'sent';
}

// Form artifact content
export interface FormContent {
  formUrl: string;
  fields: Array<{
    id: string;
    label: string;
    type: 'text' | 'textarea' | 'select' | 'checkbox' | 'radio';
    value: string;
    options?: string[];
    required: boolean;
  }>;
}

// Table artifact content
export interface TableContent {
  headers: string[];
  rows: (string | number)[][];
  sortable?: boolean;
  filterable?: boolean;
}

// Google Drive artifact content
export interface DriveContent {
  folderName: string;
  folderId: string;
  items: DriveItem[];
  selectedItem?: DriveItem;
  indexedContent?: IndexedFileContent[]; // AI-ingested content for RAG
  lastIndexed?: string;
}

export interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  size?: string;
  webViewLink?: string;
  thumbnailLink?: string;
  type: 'folder' | 'document' | 'spreadsheet' | 'presentation' | 'pdf' | 'image' | 'other';
  children?: DriveItem[];
  parentId?: string;
  isExpanded?: boolean;
}

// Indexed file content for RAG
export interface IndexedFileContent {
  fileId: string;
  fileName: string;
  fileType: string;
  content: string;
  summary?: string;
  lastModified: string;
}

// Gmail inbox artifact content
export interface GmailContent {
  emailAddress: string;
  emails: Array<{
    id: string;
    threadId: string;
    snippet: string;
    sender: string;
    recipient: string;
    subject: string;
    date: string;
    timestamp: string;
    bodyText: string;
    bodyHtml: string;
    attachments: any[];
    summary?: string;
    priority?: number;
    eventsExtracted: any[];
    summaryGenerated: boolean;
    hasBeenRead: boolean;
    labels: string[];
  }>;
  lastSyncAt: string;
  totalEmails: number;
  unreadCount: number;
  labelFilter?: string;
}
