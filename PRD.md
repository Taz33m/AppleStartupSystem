# Product Requirements Document (PRD)
## AppleStartupSystem - The GLUE for Early-Stage Startups

**Version:** 1.0
**Last Updated:** January 31, 2026
**Status:** Hack the Stackathon Build
**Hackathon:** Firecrawl + Reducto + Resend @ Y Combinator HQ

---

## 1. Executive Summary

AppleStartupSystem is an **AI-powered operations layer for early-stage startup founders** that automates the tedious, repetitive workflows that consume founder time. Built on top of GSuite (the de facto tooling for early-stage startups), it transforms scattered data from Google Drive into actionable deliverables: pitch decks, financial models, incubator applications, and VC outreach emails.

The system is the **GLUE** — it ingests real data, transforms it intelligently, and takes real action across the founder's workflow using:
- **Firecrawl** for web intelligence (scraping incubator applications, VC info, competitive data)
- **Reducto** for document intelligence (parsing and auto-filling forms)
- **Resend** for email delivery (VC outreach that actually reaches inboxes)
- **MongoDB** for persistent storage and state management
- **Google APIs** (Drive, Docs, Sheets, Slides, Calendar, Gmail) as the source of truth

**Core Principle:** We care about systems that work, not demos that look good. Real data ingestion, working systems, thoughtful tradeoffs.

---

## 2. Problem Statement

Early-stage startup founders spend 60%+ of their time on operational friction instead of building product:

| Pain Point | Current State | Impact |
|------------|---------------|--------|
| Incubator Applications | Manually filling same info into 20+ forms | 4-8 hours per application |
| Pitch Deck Creation | Rebuilding slides for each investor meeting | 2-4 hours per deck |
| VC Outreach | Researching VCs, writing emails, manual follow-ups | 10+ hours/week |
| Financial Modeling | Copy-pasting between spreadsheets | Error-prone, outdated |
| Data Consolidation | Info scattered across Drive, emails, docs | Lost context, duplicated work |

**The core insight:** All this data already exists in the founder's GSuite. The problem is that it's not connected, not structured, and not actionable.

---

## 3. Target User (ICP)

**Primary:** Pre-seed and Seed stage startup founders (solo or 2-3 person teams)
- Use GSuite as primary tooling
- Applying to 5-20 incubators per quarter
- Actively fundraising or preparing to fundraise
- Technical enough to trust AI automation
- Value time over polish

**Secondary:** Startup operators, accelerator program managers

---

## 4. Core Workflows (P0 - Hackathon Scope)

### 4.1 Incubator Application Auto-Fill

**Trigger:** User prompts "Find open incubator applications for [company type]" or "Fill out Y Combinator application"

**Flow:**
```
User Prompt → Firecrawl scrapes incubator sites →
Data extracted and structured → Reducto fills PDF/web forms →
Saved to GDrive folder → User reviews and submits
```

**Data Sources:**
- GDrive: Company description, team bios, traction metrics, pitch deck
- Firecrawl: Incubator application pages, deadlines, requirements
- Reducto: PDF/web form parsing and filling

**Output:** Pre-filled application forms ready for review

### 4.2 VC Outreach Engine

**Trigger:** User prompts "Send outreach to Series A VCs in fintech" or provides CSV of VC contacts

**Flow:**
```
User provides target criteria → Firecrawl finds VC info →
AI generates personalized emails → User approves →
Resend delivers emails → Follow-ups scheduled automatically
```

**Data Sources:**
- GDrive: Pitch deck, one-pager, previous correspondence
- Firecrawl: VC portfolio pages, partner bios, recent investments
- User-provided: CSV of contacts, LinkedIn exports

**Output:** Emails sent via Resend, follow-up reminders in GCal

### 4.3 Pitch Deck Builder

**Trigger:** User prompts "Create pitch deck for [audience]" or "Update deck with new traction"

**Flow:**
```
User specifies audience/context → System pulls data from GDrive →
AI structures narrative → Generates GSlides deck →
Applies branding from GDrive brand folder
```

**Data Sources:**
- GDrive: Financials, traction metrics, team info, brand assets
- Previous decks for style reference

**Output:** GSlides presentation artifact (viewable in-app, editable in GSlides)

### 4.4 Financial Model Generator

**Trigger:** User prompts "Build 3-year projection" or "Create investor-ready financial model"

**Flow:**
```
User provides assumptions or uses GDrive data →
AI generates GSheets model → Formulas linked →
Scenario analysis built-in
```

**Output:** GSheets artifact with editable formulas

---

## 5. Artifact System

Following the ai-financial-analyst pattern, artifacts are first-class citizens rendered alongside the chat interface.

### 5.1 Artifact Types

| Type | Backend Format | Display | Google Export |
|------|---------------|---------|---------------|
| `slides` | JSON slide structure | In-app preview | GSlides |
| `sheet` | JSON grid data | In-app spreadsheet viewer | GSheets |
| `doc` | Markdown/JSON | In-app document viewer | GDocs |
| `email` | JSON email object | Email preview card | Gmail draft |
| `form` | JSON form fields | Form preview | PDF/Web submission |
| `table` | JSON rows/cols | Data table | GSheets |

### 5.2 Artifact Component Structure

```typescript
interface Artifact {
  id: string;
  type: 'slides' | 'sheet' | 'doc' | 'email' | 'form' | 'table';
  title: string;
  content: any; // Type-specific content
  createdAt: Date;
  sourceData: {
    driveFiles?: string[]; // GDrive file IDs used
    scrapedUrls?: string[]; // Firecrawl sources
    parsedDocs?: string[]; // Reducto parsed docs
  };
  status: 'draft' | 'ready' | 'exported' | 'sent';
  googleId?: string; // GDrive file ID after export
}
```

---

## 6. UI/UX Design

### 6.1 Layout (Reference: designref_layoutmain.png)

**Sidebar (Left - 280px):**
- New Chat button
- Deliverable shortcuts:
  - Websites (Firecrawl searches)
  - Docs (GDocs artifacts)
  - Slides (Pitch decks)
  - Sheets (Financial models)
  - Deep Research (comprehensive scraping)
- Chat History
- Settings / Account

**Main Area (Center):**
- Logo/Brand
- Chat input with suggestions
- Quick action chips: "Websites", "Docs", "Slides", "Sheets", "Deep Research"
- Featured workflow cards (like Kimi's "Agent cases")

### 6.2 Chat + Artifact Layout (Reference: designref_layoutchat.png)

**Left Panel (40%):** Chat interface
- Message history
- User input
- Processing status indicators

**Right Panel (60%):** Artifact viewer
- Tab navigation for multiple artifacts
- Type-specific renderers (slides, sheets, docs, emails)
- Export buttons (to Google, download)
- Edit-in-Google button

### 6.3 Component Mapping to ai-financial-analyst

| Our Component | ai-financial-analyst Reference |
|--------------|-------------------------------|
| `LayoutSidebar` | `layout-sidebar.tsx` |
| `ArtifactViewer` | `excel-viewer.tsx` |
| `ChatPanel` | `chat-panel.tsx` |
| `AIWorkspace` | `ai-workspace.tsx` |
| `SlidesViewer` | New (slide preview component) |
| `EmailPreview` | New (email card component) |
| `FormFiller` | New (form preview/edit component) |

---

## 7. Technical Architecture

### 7.1 Tech Stack

**Frontend:**
- Next.js 14+ (App Router)
- React 18
- Tailwind CSS
- Framer Motion (animations)
- TypeScript

**Backend:**
- Next.js API Routes
- MongoDB (via mongoose or native driver)
- Redis (optional, for rate limiting)

**External APIs:**
- Firecrawl (`/agent`, `/scrape`, `/extract`)
- Reducto (document parsing, form filling)
- Resend (email delivery)
- Google APIs (Drive, Docs, Sheets, Slides, Gmail, Calendar)

### 7.2 API Route Structure

```
/api
  /auth
    /google          # OAuth flow
    /callback        # OAuth callback
    /session         # Session management
  /chat
    /route.ts        # Main chat endpoint with tool calling
  /artifacts
    /[id]/route.ts   # Get/update artifact
    /export/route.ts # Export to Google
  /firecrawl
    /agent           # Agentic web scraping
    /scrape          # Simple page scrape
    /extract         # Structured extraction
  /reducto
    /parse           # Parse document
    /fill            # Fill form
  /resend
    /send            # Send email
    /schedule        # Schedule follow-up
  /google
    /drive           # Drive operations
    /docs            # Docs operations
    /sheets          # Sheets operations
    /slides          # Slides operations
    /gmail           # Gmail operations
    /calendar        # Calendar operations
```

### 7.3 AI Tools (Function Calling)

```typescript
const TOOLS = [
  // Firecrawl tools
  {
    name: 'search_incubators',
    description: 'Find open incubator applications matching criteria',
    parameters: { industry: string, stage: string, deadline_after?: Date }
  },
  {
    name: 'scrape_vc_info',
    description: 'Scrape VC firm info including partners, portfolio, focus areas',
    parameters: { url: string } | { firm_name: string }
  },
  {
    name: 'extract_application_fields',
    description: 'Extract form fields from incubator application page',
    parameters: { url: string }
  },

  // Reducto tools
  {
    name: 'parse_document',
    description: 'Parse a document (PDF, image) to extract structured data',
    parameters: { file_url: string, extraction_schema?: object }
  },
  {
    name: 'fill_application',
    description: 'Auto-fill an application form with company data',
    parameters: { application_fields: object, company_data: object }
  },

  // Resend tools
  {
    name: 'draft_email',
    description: 'Draft a personalized outreach email',
    parameters: { recipient: object, template: string, personalization: object }
  },
  {
    name: 'send_email',
    description: 'Send an email via Resend',
    parameters: { to: string, subject: string, body: string, attachments?: string[] }
  },
  {
    name: 'schedule_followup',
    description: 'Schedule a follow-up email',
    parameters: { email_id: string, delay_days: number, followup_body: string }
  },

  // Google tools
  {
    name: 'search_drive',
    description: 'Search Google Drive for relevant files',
    parameters: { query: string, file_types?: string[] }
  },
  {
    name: 'read_drive_file',
    description: 'Read contents of a Google Drive file',
    parameters: { file_id: string }
  },
  {
    name: 'create_slides',
    description: 'Create a Google Slides presentation',
    parameters: { title: string, slides: SlideContent[] }
  },
  {
    name: 'create_sheet',
    description: 'Create a Google Sheets spreadsheet',
    parameters: { title: string, data: SheetData }
  },
  {
    name: 'create_doc',
    description: 'Create a Google Doc',
    parameters: { title: string, content: string }
  },
  {
    name: 'create_calendar_event',
    description: 'Create a calendar event (e.g., follow-up reminder)',
    parameters: { title: string, datetime: Date, description?: string }
  },

  // Artifact tools
  {
    name: 'create_artifact',
    description: 'Create an artifact to display to the user',
    parameters: { type: ArtifactType, title: string, content: any }
  },
  {
    name: 'update_artifact',
    description: 'Update an existing artifact',
    parameters: { artifact_id: string, updates: object }
  },
];
```

### 7.4 Data Models

```typescript
// MongoDB Collections

interface User {
  _id: ObjectId;
  email: string;
  googleTokens: {
    access_token: string;
    refresh_token: string;
    expiry_date: number;
  };
  companyProfile: {
    name: string;
    description: string;
    stage: 'idea' | 'pre-seed' | 'seed' | 'series-a';
    industry: string;
    teamSize: number;
    founded: Date;
    location: string;
    brandAssets?: {
      logo: string;
      colors: string[];
      fonts: string[];
    };
  };
  savedAnswers: Record<string, string>; // Reusable form answers
  createdAt: Date;
  updatedAt: Date;
}

interface Chat {
  _id: ObjectId;
  userId: ObjectId;
  title: string;
  messages: Message[];
  artifacts: Artifact[];
  createdAt: Date;
  updatedAt: Date;
}

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  toolCalls?: ToolCall[];
  timestamp: Date;
}

interface ScrapedData {
  _id: ObjectId;
  url: string;
  type: 'incubator' | 'vc' | 'competitor' | 'other';
  data: any;
  scrapedAt: Date;
  expiresAt: Date; // Cache expiry
}

interface EmailCampaign {
  _id: ObjectId;
  userId: ObjectId;
  name: string;
  recipients: Recipient[];
  template: string;
  status: 'draft' | 'sending' | 'sent' | 'completed';
  sentEmails: SentEmail[];
  scheduledFollowups: ScheduledFollowup[];
  createdAt: Date;
}
```

---

## 8. Authentication & Security

### 8.1 Google OAuth Flow

1. User clicks "Sign in with Google"
2. Redirect to Google OAuth with scopes:
   - `https://www.googleapis.com/auth/drive`
   - `https://www.googleapis.com/auth/documents`
   - `https://www.googleapis.com/auth/spreadsheets`
   - `https://www.googleapis.com/auth/presentations`
   - `https://www.googleapis.com/auth/gmail.compose`
   - `https://www.googleapis.com/auth/calendar`
3. Callback stores tokens in MongoDB
4. Tokens refreshed automatically via refresh_token

### 8.2 Security Considerations

- Store OAuth tokens encrypted at rest
- Never log or expose tokens in frontend
- Rate limit API calls per user
- Validate all file operations against user's Drive permissions
- Sanitize all user inputs before Firecrawl/Reducto calls

---

## 9. Workflow Details

### 9.1 Incubator Application Workflow

```
┌─────────────────────────────────────────────────────────────┐
│ Step 1: Discovery                                           │
│   User: "Find YC-like incubators accepting fintech startups"│
│   → Firecrawl /agent scrapes incubator directories          │
│   → Returns: List of incubators with deadlines, requirements│
│   → Artifact: Table of incubators                           │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│ Step 2: Application Selection                               │
│   User: "Start YC W26 application"                          │
│   → Firecrawl extracts application form structure           │
│   → System pulls company data from GDrive                   │
│   → Matches fields to saved answers                         │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│ Step 3: Auto-Fill                                           │
│   → Reducto fills form fields with matched data             │
│   → AI generates answers for essay questions                │
│   → Artifact: Filled application preview                    │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│ Step 4: Review & Submit                                     │
│   → User reviews, edits in artifact viewer                  │
│   → One-click submit or save draft to GDrive                │
│   → Answers saved for future applications                   │
└─────────────────────────────────────────────────────────────┘
```

### 9.2 VC Outreach Workflow

```
┌─────────────────────────────────────────────────────────────┐
│ Step 1: Target List Building                                │
│   User: "Find seed VCs who invest in AI + healthcare"       │
│   → Firecrawl scrapes VC directories, portfolio pages       │
│   → Extracts: Partner names, emails, investment thesis      │
│   → Artifact: VC table with qualification scores            │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│ Step 2: Email Drafting                                      │
│   User: "Draft outreach emails for top 10"                  │
│   → AI generates personalized emails per VC                 │
│   → References their portfolio, recent investments          │
│   → Artifact: Email previews (approve/edit each)            │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│ Step 3: Send & Schedule                                     │
│   User: "Send approved emails, follow up in 5 days"         │
│   → Resend delivers emails (with tracking)                  │
│   → Follow-ups scheduled in system + GCal reminder          │
│   → Opens/clicks tracked                                    │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│ Step 4: Follow-up Automation                                │
│   → System sends follow-ups if no reply                     │
│   → User can pause/edit/cancel follow-ups                   │
│   → Pipeline view of all outreach status                    │
└─────────────────────────────────────────────────────────────┘
```

---

## 10. API Integration Details

### 10.1 Firecrawl Integration

**Primary endpoint:** `/agent` for intelligent, multi-step scraping

```typescript
// Example: Find open incubators
const response = await firecrawl.agent({
  prompt: `Find all startup incubator programs accepting applications for ${industry} companies at ${stage} stage.
           Extract: program name, application deadline, requirements, application URL, program benefits.`,
  maxSteps: 10,
});

// Example: Extract VC portfolio
const response = await firecrawl.extract({
  url: 'https://a16z.com/portfolio',
  schema: {
    companies: [{
      name: 'string',
      description: 'string',
      stage: 'string',
      sector: 'string',
    }]
  }
});
```

### 10.2 Reducto Integration

**Primary use:** Form filling with vision-based AI

```typescript
// Parse an application PDF
const parsed = await reducto.parse({
  file_url: 'https://...',
  output_format: 'form_fields',
});

// Fill form with company data
const filled = await reducto.fill({
  form_fields: parsed.fields,
  data: companyProfile,
  ai_assistance: true, // For essay questions
});
```

### 10.3 Resend Integration

```typescript
// Send personalized outreach
const result = await resend.emails.send({
  from: 'founder@startup.com',
  to: vc.email,
  subject: `${companyName} - ${stage} ${industry} startup`,
  html: personalizedEmailHTML,
  attachments: [{ filename: 'deck.pdf', content: deckBuffer }],
  tags: [{ name: 'campaign', value: campaignId }],
});

// Track opens/clicks
// Configured via Resend webhooks
```

---

## 11. MVP Scope (Hackathon)

### 11.1 Must Have (P0)
- [ ] Google OAuth login
- [ ] Chat interface with artifact panel
- [ ] Incubator discovery via Firecrawl
- [ ] Basic application auto-fill via Reducto
- [ ] VC list building via Firecrawl
- [ ] Email drafting and sending via Resend
- [ ] GSheets artifact viewer (financial model display)
- [ ] GSlides artifact viewer (pitch deck display)
- [ ] Export to Google Drive

### 11.2 Should Have (P1)
- [ ] Follow-up email automation
- [ ] Saved answers database
- [ ] Chat history persistence
- [ ] Multiple artifact tabs

### 11.3 Nice to Have (P2)
- [ ] Email open/click tracking
- [ ] Calendar integration for reminders
- [ ] Voice input (future)
- [ ] Brand asset management

---

## 12. File Structure

```
/AppleStartupSystem
├── src/
│   ├── app/
│   │   ├── page.tsx                    # Landing/home
│   │   ├── dashboard/
│   │   │   └── page.tsx                # Main app (chat + artifacts)
│   │   ├── auth/
│   │   │   ├── signin/page.tsx
│   │   │   └── callback/page.tsx
│   │   └── api/
│   │       ├── auth/
│   │       │   ├── google/route.ts
│   │       │   └── callback/route.ts
│   │       ├── chat/route.ts
│   │       ├── artifacts/[id]/route.ts
│   │       ├── firecrawl/
│   │       │   ├── agent/route.ts
│   │       │   └── extract/route.ts
│   │       ├── reducto/
│   │       │   ├── parse/route.ts
│   │       │   └── fill/route.ts
│   │       ├── resend/
│   │       │   └── send/route.ts
│   │       └── google/
│   │           ├── drive/route.ts
│   │           ├── sheets/route.ts
│   │           └── slides/route.ts
│   ├── components/
│   │   ├── layout-sidebar.tsx
│   │   ├── chat-panel.tsx
│   │   ├── artifact-viewer.tsx
│   │   ├── artifacts/
│   │   │   ├── slides-viewer.tsx
│   │   │   ├── sheet-viewer.tsx
│   │   │   ├── doc-viewer.tsx
│   │   │   ├── email-preview.tsx
│   │   │   ├── form-viewer.tsx
│   │   │   └── table-viewer.tsx
│   │   ├── ui/
│   │   │   └── (shadcn components)
│   │   └── auth/
│   │       └── google-signin-button.tsx
│   ├── lib/
│   │   ├── firecrawl.ts                # Firecrawl client
│   │   ├── reducto.ts                  # Reducto client
│   │   ├── resend.ts                   # Resend client
│   │   ├── google/
│   │   │   ├── auth.ts
│   │   │   ├── drive.ts
│   │   │   ├── sheets.ts
│   │   │   └── slides.ts
│   │   ├── ai-tools.ts                 # Tool definitions
│   │   ├── mongodb.ts                  # DB connection
│   │   └── artifacts/
│   │       ├── types.ts
│   │       └── builders/
│   │           ├── slides-builder.ts
│   │           ├── sheet-builder.ts
│   │           └── email-builder.ts
│   ├── hooks/
│   │   ├── useChat.ts
│   │   ├── useArtifacts.ts
│   │   └── useGoogleAuth.ts
│   ├── types/
│   │   ├── artifacts.ts
│   │   ├── chat.ts
│   │   └── google.ts
│   └── contexts/
│       └── AuthContext.tsx
├── public/
│   └── (assets)
├── .env.example
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── PRD.md
```

---

## 13. Environment Variables

```bash
# .env.example

# MongoDB
MONGODB_URI=mongodb+srv://...

# Google OAuth
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/callback

# Firecrawl
FIRECRAWL_API_KEY=

# Reducto
REDUCTO_API_KEY=

# Resend
RESEND_API_KEY=

# OpenAI (for chat completions)
OPENAI_API_KEY=

# App
NEXTAUTH_SECRET=
NEXTAUTH_URL=http://localhost:3000
```

---

## 14. Success Metrics (Hackathon Demo)

### 14.1 Demo Flow
1. **Show login** → Google OAuth in 2 clicks
2. **Find incubators** → "Find AI incubators accepting applications" → Table of 5+ results in <10s
3. **Auto-fill application** → "Start application for [incubator]" → Form fields populated from Drive
4. **Build VC list** → "Find seed VCs in AI" → Table of VCs with emails
5. **Send outreach** → "Draft and send email to first 3" → Emails sent via Resend (show Resend dashboard)
6. **Create pitch deck** → "Create 5-slide deck for investors" → Slides artifact rendered

### 14.2 Judging Criteria Alignment
- **Real data ingestion**: Live Firecrawl scraping, real Google Drive data
- **Working systems**: End-to-end flows, actual emails sent
- **Thoughtful tradeoffs**: Focus on founder pain points, not polish

---

## 15. Risk & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Google OAuth setup time | High | Pre-configure app, test locally first |
| Firecrawl rate limits | Medium | Cache scraped data, batch requests |
| Form filling accuracy | Medium | Show preview, allow manual edits |
| Email deliverability | Low | Use Resend's reputation, test domains |

---

## 16. Additional Workflow Ideas (Post-Hackathon)

1. **Competitive Intelligence**: Monitor competitor websites for changes, send alerts
2. **Investor Pipeline CRM**: Track all VC interactions, meeting notes, follow-ups
3. **Board Deck Automation**: Monthly updates generated from Drive data
4. **Hiring Pipeline**: Job posting creation, applicant tracking via Gmail parsing
5. **Legal Document Prep**: Term sheet analysis via Reducto
6. **Market Research Agents**: Continuous web monitoring for industry news

---

## 17. Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | Jan 31, 2026 | Initial PRD for Hack the Stackathon |

---

*End of PRD*
