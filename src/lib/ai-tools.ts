import type { Artifact } from '@/types/artifacts';

// Tool definitions for OpenAI function calling
export const AI_TOOLS = [
  // === Firecrawl Tools (Web Scraping) ===
  {
    type: 'function' as const,
    function: {
      name: 'search_incubators',
      description: 'Search for open incubator and accelerator applications using Firecrawl. Returns a list of programs with deadlines, requirements, and application URLs.',
      parameters: {
        type: 'object',
        properties: {
          industry: {
            type: 'string',
            description: 'Industry focus (e.g., "AI", "fintech", "healthcare", "consumer")',
          },
          stage: {
            type: 'string',
            enum: ['idea', 'pre-seed', 'seed', 'series-a'],
            description: 'Company stage',
          },
          location: {
            type: 'string',
            description: 'Preferred location (e.g., "San Francisco", "remote", "global")',
          },
        },
        required: ['industry'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'scrape_vc_info',
      description: 'Scrape VC firm information including partners, portfolio companies, investment thesis, and contact details.',
      parameters: {
        type: 'object',
        properties: {
          url: {
            type: 'string',
            description: 'URL of the VC firm website',
          },
          firm_name: {
            type: 'string',
            description: 'Name of the VC firm to search for',
          },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'extract_application_fields',
      description: 'Extract form fields and requirements from an incubator application page.',
      parameters: {
        type: 'object',
        properties: {
          url: {
            type: 'string',
            description: 'URL of the application page',
          },
        },
        required: ['url'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'web_search',
      description: 'Search the web for information and return relevant results with content extraction.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Search query',
          },
          num_results: {
            type: 'number',
            description: 'Number of results to return (default: 5)',
          },
        },
        required: ['query'],
      },
    },
  },

  // === Reducto Tools (Document Processing) ===
  {
    type: 'function' as const,
    function: {
      name: 'parse_document',
      description: 'Parse a document (PDF, image, form) using Reducto to extract structured data.',
      parameters: {
        type: 'object',
        properties: {
          file_url: {
            type: 'string',
            description: 'URL of the document to parse',
          },
          extraction_type: {
            type: 'string',
            enum: ['form_fields', 'text', 'tables', 'all'],
            description: 'Type of extraction to perform',
          },
        },
        required: ['file_url'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'fill_application',
      description: 'Auto-fill an application form with company data using Reducto.',
      parameters: {
        type: 'object',
        properties: {
          application_url: {
            type: 'string',
            description: 'URL of the application form',
          },
          company_data: {
            type: 'object',
            description: 'Company data to use for filling',
          },
        },
        required: ['application_url'],
      },
    },
  },

  // === Resend Tools (Email) ===
  {
    type: 'function' as const,
    function: {
      name: 'draft_email',
      description: 'Draft a personalized outreach email.',
      parameters: {
        type: 'object',
        properties: {
          recipient_name: {
            type: 'string',
            description: 'Name of the recipient',
          },
          recipient_email: {
            type: 'string',
            description: 'Email address of the recipient',
          },
          recipient_context: {
            type: 'string',
            description: 'Context about the recipient (e.g., their firm, recent investments)',
          },
          email_purpose: {
            type: 'string',
            enum: ['intro', 'follow_up', 'meeting_request', 'partnership'],
            description: 'Purpose of the email',
          },
          company_pitch: {
            type: 'string',
            description: 'Brief pitch about the company',
          },
        },
        required: ['recipient_name', 'recipient_email', 'email_purpose'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'send_email',
      description: 'Send an email via Resend.',
      parameters: {
        type: 'object',
        properties: {
          to: {
            type: 'string',
            description: 'Recipient email address',
          },
          subject: {
            type: 'string',
            description: 'Email subject',
          },
          body: {
            type: 'string',
            description: 'Email body (HTML or plain text)',
          },
          attachments: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                filename: { type: 'string' },
                url: { type: 'string' },
              },
            },
            description: 'Optional attachments',
          },
        },
        required: ['to', 'subject', 'body'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'schedule_followup',
      description: 'Schedule a follow-up email to be sent later.',
      parameters: {
        type: 'object',
        properties: {
          original_email_id: {
            type: 'string',
            description: 'ID of the original email',
          },
          delay_days: {
            type: 'number',
            description: 'Number of days to wait before sending follow-up',
          },
          followup_body: {
            type: 'string',
            description: 'Content of the follow-up email',
          },
        },
        required: ['original_email_id', 'delay_days', 'followup_body'],
      },
    },
  },

  // === Google Drive Tools ===
  {
    type: 'function' as const,
    function: {
      name: 'browse_google_drive',
      description: 'Browse the user\'s connected Google Drive folder and display files in an interactive artifact.',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['list', 'search', 'read_file'],
            description: 'Action to perform: list files, search, or read a specific file',
          },
          query: {
            type: 'string',
            description: 'Search query (for search action)',
          },
          file_id: {
            type: 'string',
            description: 'File ID to read (for read_file action)',
          },
        },
        required: ['action'],
      },
    },
  },

  // === Artifact Creation Tools ===
  {
    type: 'function' as const,
    function: {
      name: 'create_artifact',
      description: 'Create an artifact (slides, sheet, doc, email, form, table, drive) to display to the user.',
      parameters: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: ['slides', 'sheet', 'doc', 'email', 'form', 'table', 'drive'],
            description: 'Type of artifact to create',
          },
          title: {
            type: 'string',
            description: 'Title of the artifact',
          },
          content: {
            type: 'object',
            description: 'Content of the artifact (structure depends on type)',
          },
        },
        required: ['type', 'title', 'content'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'create_pitch_deck',
      description: 'Create a pitch deck presentation with slides. IMPORTANT: If Google Drive data is available in the context, extract company info, metrics, and content from those files to populate the deck. Do NOT use placeholder data when real data is available.',
      parameters: {
        type: 'object',
        properties: {
          company_name: {
            type: 'string',
            description: 'Name of the company',
          },
          tagline: {
            type: 'string',
            description: 'Company tagline or one-liner',
          },
          problem: {
            type: 'string',
            description: 'Problem being solved',
          },
          solution: {
            type: 'string',
            description: 'Solution/product description',
          },
          market_size: {
            type: 'string',
            description: 'Total addressable market (TAM) description',
          },
          business_model: {
            type: 'string',
            description: 'How the company makes money',
          },
          traction: {
            type: 'array',
            items: { type: 'string' },
            description: 'Traction metrics and milestones (e.g., revenue, users, growth)',
          },
          competition: {
            type: 'array',
            items: { type: 'string' },
            description: 'Key competitors and differentiation',
          },
          team: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                role: { type: 'string' },
                background: { type: 'string' },
              },
            },
            description: 'Team members with their backgrounds',
          },
          ask: {
            type: 'string',
            description: 'Funding ask and use of funds',
          },
        },
        required: ['company_name', 'problem', 'solution'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'create_financial_model',
      description: 'Create a financial model spreadsheet. IMPORTANT: If Google Drive data is available (especially spreadsheets with financial data), extract actual numbers for revenue, expenses, growth rates, etc. to populate realistic projections. Do NOT use placeholder data when real data exists.',
      parameters: {
        type: 'object',
        properties: {
          company_name: {
            type: 'string',
            description: 'Name of the company',
          },
          model_type: {
            type: 'string',
            enum: ['3-year-projection', '5-year-projection', 'unit-economics', 'cap-table'],
            description: 'Type of financial model',
          },
          revenue_model: {
            type: 'string',
            enum: ['saas', 'marketplace', 'e-commerce', 'advertising', 'other'],
            description: 'Revenue model type',
          },
          assumptions: {
            type: 'object',
            description: 'Key assumptions for the model (starting_revenue, growth_rate, gross_margin, burn_rate, etc.)',
            properties: {
              starting_revenue: { type: 'number', description: 'Current annual revenue' },
              growth_rate: { type: 'number', description: 'Expected annual growth rate (0.5 = 50%)' },
              gross_margin: { type: 'number', description: 'Gross margin percentage (0.7 = 70%)' },
              monthly_burn: { type: 'number', description: 'Monthly burn rate' },
              cash_on_hand: { type: 'number', description: 'Current cash balance' },
              headcount: { type: 'number', description: 'Current employee count' },
            },
          },
        },
        required: ['company_name', 'model_type'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'deep_research',
      description: 'Analyze files from Google Drive and answer questions about them. Use Reducto to parse documents and extract insights. This tool reads the actual content of files, not just filenames.',
      parameters: {
        type: 'object',
        properties: {
          question: {
            type: 'string',
            description: 'The question to answer based on the files. Be specific about what information you want.',
          },
          file_ids: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional: Specific file IDs to analyze. If not provided, will analyze recent files from the connected Drive folder.',
          },
          file_types: {
            type: 'array',
            items: { type: 'string', enum: ['document', 'spreadsheet', 'presentation', 'pdf'] },
            description: 'Types of files to include in the analysis.',
          },
          max_files: {
            type: 'number',
            description: 'Maximum number of files to analyze (default: 5).',
          },
        },
        required: ['question'],
      },
    },
  },
];

// Helper to create artifacts from tool results
export function createArtifactFromToolResult(
  toolName: string,
  result: any
): Artifact | null {
  const id = `artifact-${Date.now()}`;
  const now = new Date();

  switch (toolName) {
    case 'search_incubators':
      return {
        id,
        type: 'table',
        title: 'Incubator Search Results',
        content: {
          headers: ['Program', 'Deadline', 'Location', 'Focus', 'Link'],
          rows: result.incubators?.map((inc: any) => [
            inc.name,
            inc.deadline,
            inc.location,
            inc.focus,
            inc.url,
          ]) || [],
          sortable: true,
          filterable: true,
        },
        createdAt: now,
        status: 'ready',
        sourceData: {
          scrapedUrls: result.sources || [],
        },
      };

    case 'scrape_vc_info':
      return {
        id,
        type: 'table',
        title: `VC Info: ${result.firm_name || 'Unknown'}`,
        content: {
          headers: ['Partner', 'Title', 'Focus Areas', 'Email'],
          rows: result.partners?.map((p: any) => [
            p.name,
            p.title,
            p.focus?.join(', ') || '',
            p.email || 'N/A',
          ]) || [],
          sortable: true,
          filterable: true,
        },
        createdAt: now,
        status: 'ready',
        sourceData: {
          scrapedUrls: [result.url],
        },
      };

    case 'draft_email':
      return {
        id,
        type: 'email',
        title: `Email to ${result.recipient_name}`,
        content: {
          to: result.recipient_email,
          subject: result.subject,
          body: result.body,
          status: 'draft',
        },
        createdAt: now,
        status: 'draft',
      };

    case 'create_artifact':
      return {
        id,
        type: result.type,
        title: result.title,
        content: result.content,
        createdAt: now,
        status: 'ready',
      };

    case 'create_pitch_deck':
      const slides = [
        {
          title: result.company_name || 'Company Name',
          subtitle: result.tagline || '',
          layout: 'title',
        },
        {
          title: 'The Problem',
          bullets: Array.isArray(result.problem) ? result.problem : [result.problem || 'Problem statement'],
          layout: 'bullets',
        },
        {
          title: 'Our Solution',
          bullets: Array.isArray(result.solution) ? result.solution : [result.solution || 'Solution description'],
          layout: 'bullets',
        },
      ];

      // Add market size slide if provided
      if (result.market_size) {
        slides.push({
          title: 'Market Opportunity',
          bullets: Array.isArray(result.market_size) ? result.market_size : [result.market_size],
          layout: 'bullets',
        });
      }

      // Add business model slide if provided
      if (result.business_model) {
        slides.push({
          title: 'Business Model',
          bullets: Array.isArray(result.business_model) ? result.business_model : [result.business_model],
          layout: 'bullets',
        });
      }

      // Add traction slide
      slides.push({
        title: 'Traction',
        bullets: result.traction || ['Early stage - building MVP'],
        layout: 'bullets',
      });

      // Add competition slide if provided
      if (result.competition && result.competition.length > 0) {
        slides.push({
          title: 'Competition & Differentiation',
          bullets: result.competition,
          layout: 'bullets',
        });
      }

      // Add team slide
      if (result.team && result.team.length > 0) {
        slides.push({
          title: 'Team',
          bullets: result.team.map((t: any) =>
            t.background ? `${t.name} - ${t.role}: ${t.background}` : `${t.name} - ${t.role}`
          ),
          layout: 'bullets',
        });
      }

      // Add ask slide
      slides.push({
        title: 'The Ask',
        bullets: [result.ask || 'Raising seed round'],
        layout: 'bullets',
      });

      return {
        id,
        type: 'slides',
        title: `${result.company_name || 'Company'} Pitch Deck`,
        content: { slides },
        createdAt: now,
        status: 'ready',
      };

    case 'create_financial_model':
      return {
        id,
        type: 'sheet',
        title: `${result.company_name} - ${result.model_type}`,
        content: generateFinancialModelContent(result),
        createdAt: now,
        status: 'ready',
      };

    case 'browse_google_drive':
      return {
        id,
        type: 'drive',
        title: result.folderName || 'Google Drive',
        content: {
          folderName: result.folderName,
          folderId: result.folderId,
          items: result.items || [],
        },
        createdAt: now,
        status: 'ready',
      };

    case 'web_search':
      // Only create table if we have results
      if (result.results && result.results.length > 0) {
        return {
          id,
          type: 'table',
          title: 'Search Results',
          content: {
            headers: ['Title', 'URL', 'Description'],
            rows: result.results.map((r: any) => [
              r.title || '',
              r.url || '',
              r.snippet || r.description || '',
            ]),
            sortable: true,
            filterable: true,
          },
          createdAt: now,
          status: 'ready',
        };
      }
      return null;

    default:
      console.log(`[createArtifactFromToolResult] No artifact handler for tool: ${toolName}`);
      return null;
  }
}

function generateFinancialModelContent(result: any) {
  const a = result.assumptions || {};

  // Use provided data or sensible defaults
  const startingRevenue = a.starting_revenue || 100000;
  const growthRate = a.growth_rate || 2.0; // 200% default
  const grossMargin = a.gross_margin || 0.8;
  const monthlyBurn = a.monthly_burn || 20000;
  const cashOnHand = a.cash_on_hand || 500000;

  // Calculate projections
  const years = result.model_type?.includes('5') ?
    ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5'] :
    ['Year 1', 'Year 2', 'Year 3'];

  const revenues = years.map((_, i) => Math.round(startingRevenue * Math.pow(1 + growthRate, i)));
  const cogs = revenues.map(r => Math.round(r * (1 - grossMargin)));
  const grossProfits = revenues.map((r, i) => r - cogs[i]);

  // Operating expenses grow slower than revenue
  const baseOpex = monthlyBurn * 12;
  const opex = years.map((_, i) => Math.round(baseOpex * Math.pow(1.5, i)));
  const netIncome = revenues.map((_, i) => grossProfits[i] - opex[i]);

  // Runway calculation
  const runway = Math.round(cashOnHand / monthlyBurn);

  return {
    sheets: [
      {
        name: 'Summary',
        data: [
          ['Key Metrics', 'Value'],
          ['Company', result.company_name || 'Company'],
          ['Starting Revenue', `$${startingRevenue.toLocaleString()}`],
          ['Growth Rate', `${(growthRate * 100).toFixed(0)}%`],
          ['Gross Margin', `${(grossMargin * 100).toFixed(0)}%`],
          ['Monthly Burn', `$${monthlyBurn.toLocaleString()}`],
          ['Cash on Hand', `$${cashOnHand.toLocaleString()}`],
          ['Runway', `${runway} months`],
        ],
      },
      {
        name: 'Revenue',
        data: [
          ['Metric', ...years],
          ['Revenue', ...revenues],
          ['Growth %', '', ...revenues.slice(1).map((r, i) => `${Math.round((r / revenues[i] - 1) * 100)}%`)],
        ],
      },
      {
        name: 'P&L',
        data: [
          ['Line Item', ...years],
          ['Revenue', ...revenues],
          ['COGS', ...cogs],
          ['Gross Profit', ...grossProfits],
          ['Gross Margin %', ...grossProfits.map((gp, i) => `${Math.round(gp / revenues[i] * 100)}%`)],
          ['Operating Expenses', ...opex],
          ['Net Income', ...netIncome],
        ],
      },
      {
        name: 'Cash Flow',
        data: [
          ['Item', ...years],
          ['Starting Cash', cashOnHand, ...netIncome.slice(0, -1).map((_, i) => {
            let cash = cashOnHand;
            for (let j = 0; j <= i; j++) cash += netIncome[j];
            return cash;
          })],
          ['Net Income', ...netIncome],
          ['Ending Cash', ...netIncome.map((_, i) => {
            let cash = cashOnHand;
            for (let j = 0; j <= i; j++) cash += netIncome[j];
            return cash;
          })],
        ],
      },
    ],
  };
}
