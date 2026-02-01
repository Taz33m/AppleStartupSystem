/**
 * Firecrawl Integration
 *
 * This module provides a client for the Firecrawl API.
 * In production, this will use the Firecrawl MCP server.
 *
 * MCP Server Setup:
 * claude mcp add firecrawl -e FIRECRAWL_API_KEY=your-api-key -- npx -y firecrawl-mcp
 *
 * Available MCP Tools:
 * - firecrawl_scrape: Scrape a single URL
 * - firecrawl_map: Discover URLs on a website
 * - firecrawl_search: Search the web
 * - firecrawl_crawl: Crawl multiple pages
 * - firecrawl_extract: LLM-based structured extraction
 */

const FIRECRAWL_API_URL = 'https://api.firecrawl.dev/v1';
const FIRECRAWL_API_KEY = process.env.FIRECRAWL_API_KEY;

interface ScrapeOptions {
  url: string;
  formats?: ('markdown' | 'html' | 'text')[];
  onlyMainContent?: boolean;
  includeTags?: string[];
  excludeTags?: string[];
  waitFor?: number;
  timeout?: number;
}

interface ScrapeResult {
  success: boolean;
  data?: {
    markdown?: string;
    html?: string;
    text?: string;
    metadata?: {
      title?: string;
      description?: string;
      ogImage?: string;
    };
  };
  error?: string;
}

interface SearchOptions {
  query: string;
  limit?: number;
  lang?: string;
  country?: string;
}

interface SearchResult {
  success: boolean;
  data?: Array<{
    title: string;
    url: string;
    description: string;
    content?: string;
  }>;
  error?: string;
}

interface ExtractOptions {
  urls: string[];
  prompt: string;
  schema?: object;
}

interface ExtractResult {
  success: boolean;
  data?: any;
  error?: string;
}

export async function scrape(options: ScrapeOptions): Promise<ScrapeResult> {
  try {
    const response = await fetch(`${FIRECRAWL_API_URL}/scrape`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
      },
      body: JSON.stringify({
        url: options.url,
        formats: options.formats || ['markdown'],
        onlyMainContent: options.onlyMainContent ?? true,
        includeTags: options.includeTags,
        excludeTags: options.excludeTags,
        waitFor: options.waitFor,
        timeout: options.timeout || 30000,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      return { success: false, error: result.error || 'Scrape failed' };
    }

    return { success: true, data: result.data };
  } catch (error) {
    console.error('Firecrawl scrape error:', error);
    return { success: false, error: 'Failed to scrape URL' };
  }
}

export async function search(options: SearchOptions): Promise<SearchResult> {
  try {
    const response = await fetch(`${FIRECRAWL_API_URL}/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
      },
      body: JSON.stringify({
        query: options.query,
        limit: options.limit || 10,
        lang: options.lang || 'en',
        country: options.country || 'us',
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      return { success: false, error: result.error || 'Search failed' };
    }

    return { success: true, data: result.data };
  } catch (error) {
    console.error('Firecrawl search error:', error);
    return { success: false, error: 'Failed to search' };
  }
}

export async function extract(options: ExtractOptions): Promise<ExtractResult> {
  try {
    const response = await fetch(`${FIRECRAWL_API_URL}/extract`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${FIRECRAWL_API_KEY}`,
      },
      body: JSON.stringify({
        urls: options.urls,
        prompt: options.prompt,
        schema: options.schema,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      return { success: false, error: result.error || 'Extract failed' };
    }

    return { success: true, data: result.data };
  } catch (error) {
    console.error('Firecrawl extract error:', error);
    return { success: false, error: 'Failed to extract data' };
  }
}

// Helper function to search for incubators
export async function searchIncubators(industry: string, stage?: string) {
  const query = `startup incubator accelerator program ${industry} ${stage || ''} applications open 2026`;

  const searchResult = await search({ query, limit: 10 });

  if (!searchResult.success || !searchResult.data) {
    return { success: false, incubators: [] };
  }

  // Extract structured data from search results
  const incubators = searchResult.data.map(result => ({
    name: result.title,
    url: result.url,
    description: result.description,
    focus: industry,
  }));

  return { success: true, incubators };
}

// Helper function to scrape VC info
export async function scrapeVCInfo(url: string) {
  const scrapeResult = await scrape({
    url,
    formats: ['markdown'],
    onlyMainContent: true,
  });

  if (!scrapeResult.success || !scrapeResult.data) {
    return { success: false, error: 'Failed to scrape VC page' };
  }

  // In production, use LLM to extract structured data from markdown
  return {
    success: true,
    markdown: scrapeResult.data.markdown,
    metadata: scrapeResult.data.metadata,
  };
}
