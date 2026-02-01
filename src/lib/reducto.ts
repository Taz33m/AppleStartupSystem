/**
 * Reducto Integration
 *
 * Reducto is used for:
 * - Parsing documents (PDFs, images) to extract structured data
 * - Auto-filling forms using vision-based AI
 * - Extracting form fields from application pages
 */

const REDUCTO_API_URL = 'https://api.reducto.ai/v1';
const REDUCTO_API_KEY = process.env.REDUCTO_API_KEY;

interface ParseOptions {
  fileUrl: string;
  extractionType?: 'form_fields' | 'text' | 'tables' | 'all';
  schema?: object;
}

interface ParseResult {
  success: boolean;
  data?: {
    text?: string;
    tables?: Array<{
      headers: string[];
      rows: string[][];
    }>;
    formFields?: Array<{
      label: string;
      type: string;
      value?: string;
      options?: string[];
      required?: boolean;
    }>;
  };
  error?: string;
}

interface FillFormOptions {
  formUrl: string;
  formFields: Array<{
    label: string;
    type: string;
    value?: string;
  }>;
  companyData: Record<string, any>;
}

interface FillFormResult {
  success: boolean;
  data?: {
    filledFields: Array<{
      label: string;
      value: string;
      confidence: number;
    }>;
    missingFields: string[];
  };
  error?: string;
}

export async function parseDocument(options: ParseOptions): Promise<ParseResult> {
  try {
    const response = await fetch(`${REDUCTO_API_URL}/parse`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${REDUCTO_API_KEY}`,
      },
      body: JSON.stringify({
        file_url: options.fileUrl,
        extraction_type: options.extractionType || 'all',
        schema: options.schema,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      return { success: false, error: result.error || 'Parse failed' };
    }

    return { success: true, data: result.data };
  } catch (error) {
    console.error('Reducto parse error:', error);
    return { success: false, error: 'Failed to parse document' };
  }
}

export async function fillForm(options: FillFormOptions): Promise<FillFormResult> {
  try {
    const response = await fetch(`${REDUCTO_API_URL}/fill`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${REDUCTO_API_KEY}`,
      },
      body: JSON.stringify({
        form_url: options.formUrl,
        form_fields: options.formFields,
        company_data: options.companyData,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      return { success: false, error: result.error || 'Fill failed' };
    }

    return { success: true, data: result.data };
  } catch (error) {
    console.error('Reducto fill error:', error);
    return { success: false, error: 'Failed to fill form' };
  }
}

// Helper to match company data to form fields
export function matchFieldsToData(
  fields: Array<{ label: string; type: string }>,
  companyData: Record<string, any>
): Array<{ label: string; value: string; confidence: number }> {
  const fieldMappings: Record<string, string[]> = {
    'company name': ['companyName', 'name', 'company'],
    'company description': ['description', 'about', 'companyDescription', 'pitch'],
    'founder name': ['founderName', 'ceoName', 'founder'],
    'email': ['email', 'contactEmail', 'founderEmail'],
    'website': ['website', 'url', 'companyUrl'],
    'stage': ['stage', 'fundingStage'],
    'industry': ['industry', 'sector', 'vertical'],
    'location': ['location', 'city', 'headquarters'],
    'team size': ['teamSize', 'employees', 'headcount'],
    'funding raised': ['fundingRaised', 'totalRaised', 'funding'],
    'problem': ['problem', 'painPoint'],
    'solution': ['solution', 'product'],
    'traction': ['traction', 'metrics', 'kpis'],
  };

  return fields.map(field => {
    const normalizedLabel = field.label.toLowerCase().trim();
    let value = '';
    let confidence = 0;

    // Try exact match first
    for (const [pattern, keys] of Object.entries(fieldMappings)) {
      if (normalizedLabel.includes(pattern)) {
        for (const key of keys) {
          if (companyData[key]) {
            value = String(companyData[key]);
            confidence = 0.9;
            break;
          }
        }
        if (value) break;
      }
    }

    // Fallback to fuzzy matching
    if (!value) {
      for (const [key, val] of Object.entries(companyData)) {
        if (normalizedLabel.includes(key.toLowerCase()) ||
            key.toLowerCase().includes(normalizedLabel)) {
          value = String(val);
          confidence = 0.7;
          break;
        }
      }
    }

    return { label: field.label, value, confidence };
  });
}

// Sample company data structure
export interface CompanyData {
  companyName: string;
  description: string;
  founderName: string;
  email: string;
  website: string;
  stage: string;
  industry: string;
  location: string;
  teamSize: number;
  fundingRaised: number;
  problem: string;
  solution: string;
  traction: string;
  foundedYear: number;
  revenue?: number;
  customers?: number;
}

// Default company data template
export const defaultCompanyData: Partial<CompanyData> = {
  companyName: '',
  description: '',
  founderName: '',
  email: '',
  website: '',
  stage: 'pre-seed',
  industry: '',
  location: '',
  teamSize: 2,
  fundingRaised: 0,
  problem: '',
  solution: '',
  traction: '',
};
