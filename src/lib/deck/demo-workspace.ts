import type { DriveItem } from '@/types/artifacts';

export interface DemoWorkspaceFile {
  id: string;
  name: string;
  type: 'document' | 'spreadsheet' | 'presentation';
  mimeType: string;
  modifiedTime: string;
  content: string;
}

export const DEMO_WORKSPACE_NAME = 'SignalLoop Demo Workspace';

export const demoWorkspaceFiles: DemoWorkspaceFile[] = [
  {
    id: 'demo-company-overview',
    name: 'Company Overview - SignalLoop AI',
    type: 'document',
    mimeType: 'application/vnd.google-apps.document',
    modifiedTime: '2026-01-31T12:00:00.000Z',
    content: `Company: SignalLoop AI
Tagline: The operating layer for revenue teams that turns scattered customer signals into prioritized actions.
Stage: Seed
Founded: 2025
Headquarters: San Francisco, CA

Problem:
B2B revenue teams lose deal momentum because customer signals are scattered across email, calls, CRM notes, support tickets, and product usage dashboards. Account executives spend hours each week reconstructing context before every renewal, expansion, and pipeline review. Managers still discover churn risk after it is too late.

Solution:
SignalLoop connects Gmail, calendar, CRM exports, support tickets, and product analytics to build a living account intelligence layer. The product detects deal risk, expansion intent, executive engagement gaps, and stale next steps, then turns those signals into recommended actions for reps and managers.

Product:
The first product is an account cockpit for seed and Series A SaaS teams. It summarizes account health, highlights missing actions, drafts follow-up emails, and generates pipeline review notes from the underlying customer data.

Business model:
SaaS subscription priced per revenue seat. Initial pricing is $89 per seat per month with team plans starting at $1,500 per month. Enterprise expansion adds security controls, CRM sync, and executive dashboards.`,
  },
  {
    id: 'demo-traction-metrics',
    name: 'Traction Metrics Q1 2026',
    type: 'spreadsheet',
    mimeType: 'application/vnd.google-apps.spreadsheet',
    modifiedTime: '2026-01-31T12:05:00.000Z',
    content: `Metric,Value
Design partners,12
Paid pilots,4
Monthly recurring revenue,18000
Pipeline influenced,2400000
Average weekly active users,126
Pilot-to-paid conversion,33%
Average time saved per rep per week,4.8 hours
Gross margin target,82%
Month-over-month usage growth,28%
Net revenue retention target,122%`,
  },
  {
    id: 'demo-team-bios',
    name: 'Founder and Team Bios',
    type: 'document',
    mimeType: 'application/vnd.google-apps.document',
    modifiedTime: '2026-01-31T12:10:00.000Z',
    content: `Team:
Maya Chen, CEO - Former revenue operations lead at Segment. Built internal forecasting systems used by 120 sellers and led expansion analytics through the Twilio acquisition.
Owen Patel, CTO - Former staff engineer at Gong focused on call intelligence and customer data pipelines. Built low-latency ingestion systems for sales engagement data.
Lena Brooks, Founding Designer - Former product designer at Linear and Attio. Specializes in dense workflow software for operators.

Advisors:
Former CRO at a $200M ARR SaaS company.
Ex-Salesforce product leader focused on CRM workflow automation.`,
  },
  {
    id: 'demo-market-notes',
    name: 'Market and Competition Notes',
    type: 'document',
    mimeType: 'application/vnd.google-apps.document',
    modifiedTime: '2026-01-31T12:15:00.000Z',
    content: `Market:
SignalLoop targets B2B SaaS companies from 20 to 500 revenue seats. The initial serviceable market is revenue teams at early-stage SaaS companies that already use Google Workspace and a CRM but lack a dedicated revenue intelligence stack.

The broader revenue intelligence and sales engagement software market is large, but incumbent products are built around call recording, CRM hygiene, or outbound sequencing. SignalLoop focuses on cross-system customer signals and the next best action layer for account teams.

Competition:
Gong and Clari are powerful but expensive and optimized for larger sales organizations.
HubSpot and Salesforce provide CRM records but still require manual synthesis.
Clay and Zapier automate workflows but do not understand account health or sales context by default.

Differentiation:
SignalLoop is faster to adopt for lean SaaS teams, works from existing workspace data, and produces actionable account recommendations instead of another analytics dashboard.`,
  },
  {
    id: 'demo-financial-snapshot',
    name: 'Financial Snapshot and Seed Ask',
    type: 'spreadsheet',
    mimeType: 'application/vnd.google-apps.spreadsheet',
    modifiedTime: '2026-01-31T12:20:00.000Z',
    content: `Item,Value
Current ARR,216000
Monthly burn,72000
Cash on hand,620000
Runway,8.6 months
Seed round target,1800000
Use of funds - Engineering,55%
Use of funds - GTM,30%
Use of funds - Operations,15%
18-month milestone,1.2M ARR
Series A milestone,40 paying teams and 125% NRR`,
  },
  {
    id: 'demo-customer-proof',
    name: 'Customer Proof and Quotes',
    type: 'document',
    mimeType: 'application/vnd.google-apps.document',
    modifiedTime: '2026-01-31T12:25:00.000Z',
    content: `Customer proof:
Four paid pilots include two devtools companies, one vertical SaaS company, and one security startup.
The strongest pilot reduced manual account review prep from 90 minutes to 18 minutes per manager each week.
Three design partners asked for CRM writeback and renewal-risk alerts after the first week of usage.

Quote:
"SignalLoop caught a renewal risk we would have missed until the customer escalated. It paid for the pilot in one save." - VP Revenue, Series B SaaS company

Repeatable wedge:
Revenue managers start with weekly account reviews, then expand usage to reps for follow-up drafting and executive engagement tracking.`,
  },
];

export function demoWorkspaceDriveItems(): DriveItem[] {
  return demoWorkspaceFiles.map((file) => ({
    id: file.id,
    name: file.name,
    mimeType: file.mimeType,
    modifiedTime: file.modifiedTime,
    type: file.type,
    webViewLink: undefined,
  }));
}
