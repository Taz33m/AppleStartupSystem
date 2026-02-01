// Early-stage startup spreadsheet templates
// No DCF, Comps, or complex financial modeling - focused on operational needs

export type TemplateType = 
  | 'runway'
  | 'financial-3yr'
  | 'cap-table'
  | 'unit-economics'
  | 'investor-crm'
  | 'hiring-plan'
  | 'burn-rate'
  | 'marketing-budget'
  | 'blank';

export interface Template {
  id: TemplateType;
  name: string;
  description: string;
  icon: string;
  sheets: SheetData[];
}

export interface SheetData {
  name: string;
  data: (string | number | null)[][];
  columnWidths?: number[];
}

// Helper to generate column headers
const headers = (cols: string[]): (string | number | null)[] => cols;

export const startupTemplates: Record<TemplateType, Template> = {
  'runway': {
    id: 'runway',
    name: 'Runway Calculator',
    description: 'Track cash position and months of runway remaining',
    icon: '🛫',
    sheets: [{
      name: 'Runway',
      columnWidths: [200, 150, 150, 150, 150],
      data: [
        headers(['Metric', 'Month 1', 'Month 2', 'Month 3', 'Month 4']),
        ['Starting Cash', 1000000, null, null, null],
        ['Revenue', 0, 5000, 8000, 12000],
        ['Total Expenses', 75000, 78000, 82000, 85000],
        ['Net Burn', -75000, -73000, -74000, -73000],
        ['Ending Cash', 925000, 852000, 778000, 705000],
        ['', '', '', '', ''],
        ['RUNWAY METRICS', '', '', '', ''],
        ['Monthly Burn Rate', '=AVERAGE(E3:E5)', '', '', ''],
        ['Months of Runway', '=B7/B10', '', '', ''],
        ['Cash Out Date', '=(TODAY()+B11*30)', '', '', ''],
      ]
    }]
  },

  'financial-3yr': {
    id: 'financial-3yr',
    name: '3-Year Financial Projection',
    description: 'Simple P&L and growth projections for investors',
    icon: '📈',
    sheets: [
      {
        name: 'P&L Summary',
        columnWidths: [200, 120, 120, 120, 120],
        data: [
          headers(['Item', 'Year 1', 'Year 2', 'Year 3', '% YoY']),
          ['REVENUE', '', '', '', ''],
          ['Subscription Revenue', 0, 120000, 480000, ''],
          ['Services Revenue', 25000, 50000, 100000, ''],
          ['Total Revenue', '=SUM(B3:B4)', '=SUM(C3:C4)', '=SUM(D3:D4)', '=(D5-C5)/C5'],
          ['', '', '', '', ''],
          ['EXPENSES', '', '', '', ''],
          ['Salaries & Benefits', 300000, 600000, 1200000, ''],
          ['Marketing', 50000, 150000, 300000, ''],
          ['Technology', 24000, 48000, 96000, ''],
          ['Office & Ops', 36000, 72000, 144000, ''],
          ['Total Expenses', '=SUM(B8:B11)', '=SUM(C8:C11)', '=SUM(D8:D11)', ''],
          ['', '', '', '', ''],
          ['EBITDA', '=B5-B12', '=C5-C12', '=D5-D12', ''],
          ['EBITDA Margin', '=B14/B5', '=C14/C5', '=D14/D5', ''],
        ]
      },
      {
        name: 'Assumptions',
        columnWidths: [250, 150, 150, 150],
        data: [
          headers(['Assumption', 'Year 1', 'Year 2', 'Year 3']),
          ['Customers', 10, 50, 200],
          ['ARPU (Monthly)', 0, 200, 200],
          ['Churn Rate', '5%', '4%', '3%'],
          ['Team Size', 3, 8, 18],
          ['Avg Salary', 100000, 100000, 110000],
          ['CAC', 5000, 4000, 3500],
          ['LTV', 0, 4800, 6400],
          ['LTV/CAC Ratio', '=C8/C7', '=D8/D7', '=E8/E7'],
        ]
      }
    ]
  },

  'cap-table': {
    id: 'cap-table',
    name: 'Cap Table',
    description: 'Track ownership and dilution across funding rounds',
    icon: '🏢',
    sheets: [{
      name: 'Cap Table',
      columnWidths: [200, 120, 120, 120, 120, 120],
      data: [
        headers(['Shareholder', 'Common', 'Seed', 'Series A', 'Total', '%']),
        ['Founders', 4000000, 0, 0, '=SUM(B2:D2)', '=E2/$E$9'],
        ['Angel Investors', 0, 1000000, 0, '=SUM(B3:D3)', '=E3/$E$9'],
        ['Seed Fund', 0, 500000, 0, '=SUM(B4:D4)', '=E4/$E$9'],
        ['VC Firm', 0, 0, 3000000, '=SUM(B5:D5)', '=E5/$E$9'],
        ['Employee Pool', 500000, 0, 0, '=SUM(B6:D6)', '=E6/$E$9'],
        ['', '', '', '', '', ''],
        ['TOTAL', '=SUM(B2:B6)', '=SUM(C2:C6)', '=SUM(D2:D6)', '=SUM(E2:E6)', ''],
        ['Pre-Money', '', '', 20000000, '', ''],
        ['Post-Money', '', '', '=D9+D10', '', ''],
        ['Price per Share', '', '', '=D10/D5', '', ''],
      ]
    }]
  },

  'unit-economics': {
    id: 'unit-economics',
    name: 'Unit Economics',
    description: 'CAC, LTV, and payback period calculations',
    icon: '💰',
    sheets: [{
      name: 'Unit Economics',
      columnWidths: [250, 150, 200],
      data: [
        headers(['Metric', 'Value', 'Notes']),
        ['CUSTOMER ACQUISITION', '', ''],
        ['Monthly Ad Spend', 10000, 'Total marketing spend'],
        ['New Customers', 50, 'From this spend'],
        ['Blended CAC', '=B3/B4', 'Cost to acquire one customer'],
        ['', '', ''],
        ['CUSTOMER LIFETIME VALUE', '', ''],
        ['Monthly Revenue per User', 200, 'ARPU'],
        ['Gross Margin', '80%', 'After COGS'],
        ['Monthly Churn Rate', '5%', 'Cancellation rate'],
        ['Average Lifetime (months)', '=1/B10', '1 / churn rate'],
        ['LTV', '=B8*B9*B11', 'Lifetime value per customer'],
        ['', '', ''],
        ['UNIT ECONOMICS', '', ''],
        ['LTV/CAC Ratio', '=B12/B5', 'Healthy: >3x'],
        ['CAC Payback (months)', '=B5/(B8*B9)', 'Target: <12 months'],
      ]
    }]
  },

  'investor-crm': {
    id: 'investor-crm',
    name: 'Investor Pipeline',
    description: 'Track investor outreach and deal progress',
    icon: '🤝',
    sheets: [{
      name: 'Pipeline',
      columnWidths: [150, 150, 150, 120, 120, 200],
      data: [
        headers(['Firm', 'Partner', 'Status', 'Round', 'Amount', 'Notes']),
        ['Accel', 'John Smith', 'Intro Call', 'Seed', 500000, 'Warm intro through advisor'],
        ['a16z', 'Sarah Lee', 'Email Sent', 'Seed', 1000000, 'No response yet'],
        ['First Round', 'Mike Chen', 'Partner Meeting', 'Seed', 750000, 'Liked the product demo'],
        ['SV Angel', 'Ron Conway', 'Committed', 'Pre-seed', 250000, 'Term sheet received'],
        ['Sequoia', '', 'Research', 'Series A', 5000000, 'Waiting for metrics'],
        ['', '', '', '', '', ''],
        ['PIPELINE SUMMARY', '', '', '', '', ''],
        ['Total Pipeline', '=COUNTA(A2:A6)', 'firms', '', '', ''],
        ['Committed', '=COUNTIF(C2:C6,"Committed")', 'firms', '', '', ''],
        ['Total Committed', '=SUMIF(C2:C6,"Committed",E2:E6)', '', '', '', ''],
      ]
    }]
  },

  'hiring-plan': {
    id: 'hiring-plan',
    name: 'Hiring Plan',
    description: 'Headcount planning by role and month',
    icon: '👥',
    sheets: [{
      name: 'Headcount',
      columnWidths: [150, 100, 100, 100, 100, 100, 100],
      data: [
        headers(['Role', 'Q1', 'Q2', 'Q3', 'Q4', 'Salary', 'Total Cost']),
        ['Engineering', '', '', '', '', '', ''],
        ['Senior Engineer', 2, 2, 3, 4, 180000, '=SUM(B3:E3)*F3'],
        ['Full Stack Dev', 1, 2, 3, 4, 140000, '=SUM(B4:E4)*F4'],
        ['Product', '', '', '', '', '', ''],
        ['Product Manager', 1, 1, 1, 2, 160000, '=SUM(B6:E6)*F6'],
        ['Designer', 1, 1, 2, 2, 130000, '=SUM(B7:E7)*F7'],
        ['Sales', '', '', '', '', '', ''],
        ['Account Executive', 0, 1, 2, 4, 120000, '=SUM(B9:E9)*F9'],
        ['TOTAL HEADCOUNT', '=SUM(B3:B9)', '=SUM(C3:C9)', '=SUM(D3:D9)', '=SUM(E3:E9)', '', ''],
        ['TOTAL COST', '', '', '', '', '', '=SUM(G3:G9)'],
      ]
    }]
  },

  'burn-rate': {
    id: 'burn-rate',
    name: 'Burn Rate Tracker',
    description: 'Monthly expense breakdown and categorization',
    icon: '🔥',
    sheets: [{
      name: 'Monthly Burn',
      columnWidths: [200, 100, 100, 100, 100, 100],
      data: [
        headers(['Expense Category', 'Jan', 'Feb', 'Mar', 'Apr', 'Budget']),
        ['PEOPLE', '', '', '', '', ''],
        ['Salaries', 45000, 45000, 47000, 47000, 48000],
        ['Benefits', 4500, 4500, 4700, 4700, 4800],
        ['Contractors', 8000, 8000, 5000, 5000, 5000],
        ['TOOLS', '', '', '', '', ''],
        ['Software', 2500, 2500, 2800, 2700, 3000],
        ['Cloud Hosting', 1500, 1600, 1800, 2000, 2500],
        ['OPERATIONS', '', '', '', '', ''],
        ['Office', 2000, 2000, 2000, 2000, 2000],
        ['Legal & Accounting', 3000, 0, 0, 5000, 3000],
        ['Travel & Events', 1500, 2000, 3500, 1500, 2000],
        ['', '', '', '', '', ''],
        ['TOTAL BURN', '=SUM(B3:B14)', '=SUM(C3:C14)', '=SUM(D3:D14)', '=SUM(E3:E14)', '=SUM(F3:F14)'],
        ['vs Budget', '=(B16-F16)/F16', '=(C16-F16)/F16', '=(D16-F16)/F16', '=(E16-F16)/F16', ''],
      ]
    }]
  },

  'marketing-budget': {
    id: 'marketing-budget',
    name: 'Marketing Budget',
    description: 'Channel spend and ROI tracking',
    icon: '📢',
    sheets: [{
      name: 'Channels',
      columnWidths: [150, 100, 100, 100, 100, 100, 100],
      data: [
        headers(['Channel', 'Spend', 'Impressions', 'Clicks', 'Signups', 'CPA', 'ROAS']),
        ['Google Ads', 5000, 100000, 2500, 150, '=B2/E2', '0'],
        ['LinkedIn', 3000, 50000, 800, 60, '=B3/E3', '0'],
        ['Twitter/X', 2000, 200000, 4000, 200, '=B4/E4', '0'],
        ['Content Marketing', 4000, 0, 0, 80, '=B5/E5', '0'],
        ['Events', 6000, 0, 0, 40, '=B6/E6', '0'],
        ['', '', '', '', '', '', ''],
        ['TOTALS', '=SUM(B2:B6)', '=SUM(C2:C6)', '=SUM(D2:D6)', '=SUM(E2:E6)', '=B8/E8', ''],
        ['', '', '', '', '', '', ''],
        ['METRICS', '', '', '', '', '', ''],
        ['Avg CPA', '=E8/B8', '', '', '', '', ''],
        ['Conversion Rate', '=E8/D8', '', '', '', '', ''],
        ['CTR', '=D8/C8', '', '', '', '', ''],
      ]
    }]
  },

  'blank': {
    id: 'blank',
    name: 'Blank Spreadsheet',
    description: 'Start from scratch or import Excel',
    icon: '📄',
    sheets: [{
      name: 'Sheet1',
      columnWidths: [120, 120, 120, 120, 120, 120, 120, 120],
      data: Array(20).fill(Array(8).fill(''))
    }]
  }
};

// Get template by ID
export function getTemplate(id: TemplateType): Template {
  return startupTemplates[id] || startupTemplates.blank;
}

// List all templates
export function listTemplates(): { id: TemplateType; name: string; description: string; icon: string }[] {
  return Object.values(startupTemplates).map(t => ({
    id: t.id,
    name: t.name,
    description: t.description,
    icon: t.icon,
  }));
}
