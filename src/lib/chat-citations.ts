// Chat citation system - track and format sources like ChatGPT

export interface Source {
  id: string;
  type: 'drive' | 'web' | 'tool';
  title: string;
  url?: string;
  snippet?: string;
  timestamp?: string;
}

export interface Citation {
  index: number; // [1], [2], etc.
  source: Source;
}

// Generate citation markers for sources
export function generateCitations(sources: Source[]): Citation[] {
  return sources.map((source, i) => ({
    index: i + 1,
    source,
  }));
}

// Format sources for system prompt
export function formatSourcesForPrompt(sources: Source[]): string {
  if (sources.length === 0) return '';
  
  return `

=== SOURCES TO CITE ===
When you use information from these sources, cite them with [1], [2], etc.:
${sources.map((s, i) => `[${i + 1}] ${s.type.toUpperCase()}: ${s.title}${s.url ? ` (${s.url})` : ''}`).join('\n')}
=== END SOURCES ===`;
}

// Extract citations from AI response and replace with formatted markers
export function extractCitationsFromResponse(response: string): {
  cleanedResponse: string;
  citations: Citation[];
} {
  // Find all citation patterns like [1], [2], [3], etc.
  const citationPattern = /\[(\d+)\]/g;
  const matches = [...response.matchAll(citationPattern)];
  
  const usedIndices = new Set<number>();
  matches.forEach(match => {
    usedIndices.add(parseInt(match[1]));
  });
  
  return {
    cleanedResponse: response,
    citations: [], // Will be populated by the caller with full source data
  };
}

// Build source list from various contexts
export function buildSources(params: {
  driveFiles?: Array<{ fileName: string; fileId: string; content?: string }>;
  webResults?: Array<{ title: string; url: string; snippet?: string }>;
  toolSources?: Array<{ name: string; result: any }>;
}): Source[] {
  const sources: Source[] = [];
  
  // Drive files
  if (params.driveFiles) {
    params.driveFiles.forEach(file => {
      sources.push({
        id: `drive-${file.fileId}`,
        type: 'drive',
        title: file.fileName,
        url: `https://drive.google.com/file/d/${file.fileId}/view`,
        snippet: file.content?.slice(0, 200),
      });
    });
  }
  
  // Web search results
  if (params.webResults) {
    params.webResults.forEach((result, i) => {
      sources.push({
        id: `web-${i}`,
        type: 'web',
        title: result.title,
        url: result.url,
        snippet: result.snippet,
      });
    });
  }
  
  // Tool execution sources
  if (params.toolSources) {
    params.toolSources.forEach((tool, i) => {
      sources.push({
        id: `tool-${tool.name}-${i}`,
        type: 'tool',
        title: tool.name,
        snippet: JSON.stringify(tool.result).slice(0, 200),
      });
    });
  }
  
  return sources;
}

// Render citations at the bottom of a message (like ChatGPT)
export function renderCitationsSection(sources: Source[]): string {
  if (sources.length === 0) return '';
  
  return sources.map((source, i) => {
    const num = i + 1;
    switch (source.type) {
      case 'drive':
        return `[${num}] ${source.title}`;
      case 'web':
        return `[${num}] [${source.title}](${source.url})`;
      case 'tool':
        return `[${num}] ${source.title}`;
      default:
        return `[${num}] ${source.title}`;
    }
  }).join('\n');
}
