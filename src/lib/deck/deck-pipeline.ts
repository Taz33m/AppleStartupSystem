import type { Artifact, SlideContent } from '@/types/artifacts';
import { getGoogleTokens } from '@/lib/supabase/google-tokens';
import { DEMO_WORKSPACE_NAME, demoWorkspaceFiles } from './demo-workspace';

export type DeckSourceMode = 'live_drive' | 'demo_seed' | 'public_drive';

export interface DeckCitation {
  id: string;
  title: string;
  type: 'drive';
  url?: string;
  excerpt?: string;
}

export interface DeckSourceFile {
  id: string;
  name: string;
  mimeType: string;
  content: string;
  url?: string;
}

export interface DeckSourceContext {
  sourceMode: DeckSourceMode;
  folderName: string;
  files: DeckSourceFile[];
  extractedText: string;
  citations: DeckCitation[];
}

export interface CompanyProfile {
  companyName: string;
  tagline?: string;
  problem?: string[];
  solution?: string[];
  product?: string[];
  market?: string[];
  traction?: string[];
  businessModel?: string[];
  competition?: string[];
  team?: string[];
  ask?: string[];
}

const NEEDS_INPUT = 'Needs founder input';

export function isDeckRequest(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('pitch deck') ||
    lower.includes('deck') ||
    lower.includes('presentation') ||
    lower.includes('google slides') ||
    lower.includes('slides')
  );
}

export function isDemoDeckRequest(message: string): boolean {
  const lower = message.toLowerCase();
  return lower.includes('demo') || lower.includes('seeded') || lower.includes('sample workspace');
}

export function extractPublicGoogleDriveLinks(message: string): string[] {
  const matches = message.match(/https:\/\/(?:docs|drive)\.google\.com\/[^\s)]+/g) || [];
  return matches.map((match) => match.replace(/[.,;!?]+$/, ''));
}

export function isNonMvpRequest(message: string): boolean {
  const lower = message.toLowerCase();
  const nonMvpSignals = [
    'incubator',
    'accelerator',
    'yc',
    'techstars',
    'vc',
    'investor',
    'outreach',
    'email',
    'gmail',
    'financial model',
    'runway',
    'spreadsheet',
    'deep research',
  ];
  return nonMvpSignals.some((signal) => lower.includes(signal)) && !isDeckRequest(message);
}

export function getDemoDeckSourceContext(): DeckSourceContext {
  const files = demoWorkspaceFiles.map((file) => ({
    id: file.id,
    name: file.name,
    mimeType: file.mimeType,
    content: file.content,
  }));

  return {
    sourceMode: 'demo_seed',
    folderName: DEMO_WORKSPACE_NAME,
    files,
    extractedText: files.map((file) => `${file.name}\n${file.content}`).join('\n\n---\n\n'),
    citations: files.map((file) => ({
      id: file.id,
      title: file.name,
      type: 'drive',
      excerpt: firstMeaningfulLine(file.content),
    })),
  };
}

export async function getLiveDriveDeckSourceContext(userId: string): Promise<DeckSourceContext | null> {
  const tokens = await getGoogleTokens(userId);

  if (!tokens?.access_token || !tokens.folderId || Date.now() > tokens.expires_at) {
    return null;
  }

  const listUrl = new URL('https://www.googleapis.com/drive/v3/files');
  listUrl.searchParams.set('q', `'${tokens.folderId}' in parents and trashed=false`);
  listUrl.searchParams.set('fields', 'files(id,name,mimeType,modifiedTime,webViewLink)');
  listUrl.searchParams.set('orderBy', 'modifiedTime desc');
  listUrl.searchParams.set('pageSize', '25');

  const listResponse = await fetch(listUrl.toString(), {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });

  if (!listResponse.ok) {
    return null;
  }

  const listData = await listResponse.json();
  const candidateFiles = (listData.files || [])
    .filter((file: any) =>
      file.mimeType?.includes('document') ||
      file.mimeType?.includes('spreadsheet') ||
      file.mimeType?.includes('presentation')
    )
    .slice(0, 8);

  const files: DeckSourceFile[] = [];

  for (const file of candidateFiles) {
    const content = await exportGoogleWorkspaceFile(tokens.access_token, file.id, file.mimeType);
    if (content && content.trim().length > 40) {
      files.push({
        id: file.id,
        name: file.name,
        mimeType: file.mimeType,
        content: content.slice(0, 12000),
        url: file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`,
      });
    }
  }

  if (files.length === 0) {
    return null;
  }

  return {
    sourceMode: 'live_drive',
    folderName: tokens.folderName || 'Google Drive Workspace',
    files,
    extractedText: files.map((file) => `${file.name}\n${file.content}`).join('\n\n---\n\n'),
    citations: files.map((file) => ({
      id: file.id,
      title: file.name,
      type: 'drive',
      url: file.url,
      excerpt: firstMeaningfulLine(file.content),
    })),
  };
}

export async function getPublicDriveDeckSourceContext(links: string[]): Promise<DeckSourceContext | null> {
  const files: DeckSourceFile[] = [];

  for (const link of links.slice(0, 8)) {
    const parsed = parsePublicGoogleDriveLink(link);
    if (!parsed) continue;

    const content = await fetchPublicGoogleDriveContent(parsed);
    if (content && content.trim().length > 40) {
      files.push({
        id: parsed.id,
        name: parsed.name,
        mimeType: parsed.mimeType,
        content: content.slice(0, 12000),
        url: link,
      });
    }
  }

  if (files.length === 0) return null;

  return {
    sourceMode: 'public_drive',
    folderName: 'Public Google Drive Links',
    files,
    extractedText: files.map((file) => `${file.name}\n${file.content}`).join('\n\n---\n\n'),
    citations: files.map((file) => ({
      id: file.id,
      title: file.name,
      type: 'drive',
      url: file.url,
      excerpt: firstMeaningfulLine(file.content),
    })),
  };
}

export function buildDeckArtifact(context: DeckSourceContext): Artifact {
  const profile = buildCompanyProfile(context);
  const slides = buildSlides(profile, context);
  const now = new Date();

  return {
    id: `deck-${Date.now()}`,
    type: 'slides',
    title: `${profile.companyName} Pitch Deck`,
    content: {
      title: `${profile.companyName} Pitch Deck`,
      slides,
      sourceMode: context.sourceMode,
      sources: context.citations,
    } as SlideContent,
    createdAt: now,
    status: 'ready',
    sourceData: {
      driveFiles: context.files.map((file) => file.id),
      sourceMode: context.sourceMode,
      sources: context.citations,
    },
  };
}

export function buildCompanyProfile(context: DeckSourceContext): CompanyProfile {
  if (context.sourceMode === 'demo_seed') {
    return {
      companyName: 'SignalLoop AI',
      tagline: 'The operating layer for revenue teams that turns scattered customer signals into prioritized actions.',
      problem: [
        'B2B revenue teams lose deal momentum because customer signals are scattered across email, calls, CRM notes, support tickets, and product usage dashboards. [1]',
        'Managers often discover churn risk after it is too late. [1]',
      ],
      solution: [
        'SignalLoop builds a living account intelligence layer across workspace, CRM, support, and product data. [1]',
        'The product detects deal risk, expansion intent, executive engagement gaps, and stale next steps. [1]',
      ],
      product: [
        'Account cockpit for seed and Series A SaaS teams. [1]',
        'Summarizes account health, drafts follow-ups, and generates pipeline review notes. [1]',
      ],
      market: [
        'Initial wedge: B2B SaaS companies with 20 to 500 revenue seats using Google Workspace and a CRM. [4]',
        'Incumbents focus on call recording, CRM hygiene, or outbound sequencing; SignalLoop focuses on cross-system next best action. [4]',
      ],
      traction: [
        '12 design partners and 4 paid pilots. [2]',
        '$18K MRR, $2.4M pipeline influenced, and 28% month-over-month usage growth. [2]',
        'Strongest pilot reduced account review prep from 90 minutes to 18 minutes per manager per week. [6]',
      ],
      businessModel: [
        'Per-seat SaaS subscription, starting at $89 per revenue seat per month. [1]',
        'Team plans start at $1,500 per month, with enterprise expansion for security, CRM sync, and dashboards. [1]',
      ],
      competition: [
        'Gong and Clari are powerful but expensive and optimized for larger sales organizations. [4]',
        'CRMs store records but still require manual synthesis; workflow tools lack account-health context. [4]',
      ],
      team: [
        'Maya Chen, CEO: former revenue operations lead at Segment. [3]',
        'Owen Patel, CTO: former staff engineer at Gong focused on sales data pipelines. [3]',
        'Lena Brooks, Founding Designer: former product designer at Linear and Attio. [3]',
      ],
      ask: [
        'Raising a $1.8M seed round. [5]',
        'Use of funds: 55% engineering, 30% GTM, 15% operations. [5]',
        '18-month milestone: $1.2M ARR; Series A milestone: 40 paying teams and 125% NRR. [5]',
      ],
    };
  }

  const text = context.extractedText;
  const companyName = pickCompanyName(text, context.folderName);

  return {
    companyName,
    tagline: pickLineValue(text, ['tagline', 'one-liner', 'mission']) || `Investor deck for ${companyName}`,
    problem: extractBullets(text, ['problem', 'pain point', 'challenge']),
    solution: extractBullets(text, ['solution', 'product description', 'what we do']),
    product: extractBullets(text, ['product', 'platform', 'workflow']),
    market: extractBullets(text, ['market', 'tam', 'sam', 'segment']),
    traction: extractBullets(text, ['traction', 'metrics', 'customers', 'revenue', 'growth']),
    businessModel: extractBullets(text, ['business model', 'pricing', 'revenue model']),
    competition: extractBullets(text, ['competition', 'competitors', 'differentiation']),
    team: extractBullets(text, ['team', 'founder', 'bio']),
    ask: extractBullets(text, ['ask', 'funding', 'raise', 'use of funds']),
  };
}

async function exportGoogleWorkspaceFile(accessToken: string, fileId: string, mimeType: string): Promise<string | null> {
  let exportMimeType = '';
  if (mimeType?.includes('document')) exportMimeType = 'text/plain';
  if (mimeType?.includes('spreadsheet')) exportMimeType = 'text/csv';
  if (mimeType?.includes('presentation')) exportMimeType = 'text/plain';
  if (!exportMimeType) return null;

  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=${encodeURIComponent(exportMimeType)}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!response.ok) return null;
  return response.text();
}

function buildSlides(profile: CompanyProfile, context: DeckSourceContext): SlideContent['slides'] {
  return [
    {
      title: profile.companyName,
      subtitle: profile.tagline || NEEDS_INPUT,
      layout: 'title' as const,
      sourceRefs: [],
      needsInput: !profile.tagline,
    },
    slide('The Problem', profile.problem, [1]),
    slide('Our Solution', profile.solution, [1]),
    slide('Product', profile.product, [1]),
    slide('Market Opportunity', profile.market, [4, 1]),
    slide('Traction', profile.traction, [2, 6]),
    slide('Business Model', profile.businessModel, [1, 5]),
    slide('Competition & Differentiation', profile.competition, [4]),
    slide('Team', profile.team, [3]),
    slide('The Ask', profile.ask, [5]),
  ].map((item) => ({
    ...item,
    speakerNotes: context.sourceMode === 'demo_seed'
      ? 'Demo Mode: generated from bundled seeded workspace data.'
      : context.sourceMode === 'public_drive'
        ? 'Generated from public Google Drive links.'
        : 'Generated from connected Google Drive workspace data.',
  }));
}

function slide(title: string, bullets: string[] | undefined, preferredRefs: number[]) {
  const cleanBullets = bullets && bullets.length > 0 ? bullets.slice(0, 4) : [`${NEEDS_INPUT}: add ${title.toLowerCase()} details.`];
  return {
    title,
    bullets: cleanBullets,
    layout: title.includes('Competition') ? 'two-column' as const : 'bullets' as const,
    sourceRefs: preferredRefs.map(String),
    needsInput: !bullets || bullets.length === 0,
  };
}

function pickCompanyName(text: string, folderName: string): string {
  return pickLineValue(text, ['company', 'company name', 'startup']) || folderName.replace(/workspace|drive|folder/gi, '').trim() || 'Company';
}

function pickLineValue(text: string, keys: string[]): string | undefined {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  for (const key of keys) {
    const match = lines.find((line) => line.toLowerCase().startsWith(`${key.toLowerCase()}:`));
    if (match) return match.slice(match.indexOf(':') + 1).trim();
  }
  return undefined;
}

function extractBullets(text: string, keywords: string[]): string[] | undefined {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*\d.]+\s*/, '').trim())
    .filter((line) => line.length > 20 && line.length < 220);

  const matches = lines.filter((line) => {
    const lower = line.toLowerCase();
    return keywords.some((keyword) => lower.includes(keyword));
  });

  const contextMatches = lines.filter((line, index) => {
    const previous = lines[index - 1]?.toLowerCase() || '';
    return keywords.some((keyword) => previous.includes(keyword));
  });

  const combined = [...matches, ...contextMatches]
    .filter((line, index, arr) => arr.indexOf(line) === index)
    .slice(0, 4);

  if (combined.length === 0) return undefined;
  return combined.map((line) => withLiveCitation(line));
}

function withLiveCitation(line: string): string {
  return /\[\d+\]$/.test(line.trim()) ? line : `${line} [1]`;
}

function firstMeaningfulLine(content: string): string {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 20) || content.slice(0, 120);
}

interface ParsedPublicDriveLink {
  id: string;
  name: string;
  mimeType: string;
  exportUrls: string[];
}

function parsePublicGoogleDriveLink(link: string): ParsedPublicDriveLink | null {
  const docMatch = link.match(/docs\.google\.com\/document\/d\/([^/?#]+)/);
  if (docMatch) {
    return {
      id: docMatch[1],
      name: 'Public Google Doc',
      mimeType: 'application/vnd.google-apps.document',
      exportUrls: [`https://docs.google.com/document/d/${docMatch[1]}/export?format=txt`],
    };
  }

  const sheetMatch = link.match(/docs\.google\.com\/spreadsheets\/d\/([^/?#]+)/);
  if (sheetMatch) {
    return {
      id: sheetMatch[1],
      name: 'Public Google Sheet',
      mimeType: 'application/vnd.google-apps.spreadsheet',
      exportUrls: [`https://docs.google.com/spreadsheets/d/${sheetMatch[1]}/export?format=csv`],
    };
  }

  const slideMatch = link.match(/docs\.google\.com\/presentation\/d\/([^/?#]+)/);
  if (slideMatch) {
    return {
      id: slideMatch[1],
      name: 'Public Google Slides',
      mimeType: 'application/vnd.google-apps.presentation',
      exportUrls: [
        `https://docs.google.com/presentation/d/${slideMatch[1]}/export/txt`,
        `https://docs.google.com/presentation/d/${slideMatch[1]}/export?format=txt`,
      ],
    };
  }

  const fileMatch = link.match(/drive\.google\.com\/file\/d\/([^/?#]+)/) || link.match(/[?&]id=([^&#]+)/);
  if (fileMatch) {
    return {
      id: fileMatch[1],
      name: 'Public Google Drive File',
      mimeType: 'application/octet-stream',
      exportUrls: [`https://drive.google.com/uc?export=download&id=${fileMatch[1]}`],
    };
  }

  return null;
}

async function fetchPublicGoogleDriveContent(parsed: ParsedPublicDriveLink): Promise<string | null> {
  for (const url of parsed.exportUrls) {
    try {
      const response = await fetch(url, { redirect: 'follow' });
      if (!response.ok) continue;

      const contentType = response.headers.get('content-type') || '';
      const text = await response.text();
      const looksLikeHtmlError = text.includes('<html') && (
        text.includes('Google Docs') ||
        text.includes('Sign in') ||
        text.includes('You need access') ||
        text.includes('Page Not Found')
      );

      if (looksLikeHtmlError) continue;
      if (contentType.includes('text') || contentType.includes('csv') || text.trim().length > 40) {
        return text;
      }
    } catch {
      // Try the next public export URL.
    }
  }

  return null;
}
