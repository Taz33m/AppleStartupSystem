# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AppleStartupSystem is the "GLUE" for early-stage startup founders - an AI-powered operations layer built for the Hack the Stackathon hackathon (Firecrawl + Reducto + Resend @ YC HQ).

## Build & Development Commands

```bash
# Install dependencies
npm install

# Development server (Next.js on port 3000)
npm run dev

# Production build
npm run build

# Linting
npm run lint
```

## Required Environment Variables

Copy `.env.example` to `.env.local` and configure:

**Authentication (Clerk):**
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` - From Clerk dashboard
- `CLERK_SECRET_KEY` - From Clerk dashboard

**AI (OpenAI - primary):**
- `OPENAI_API_KEY` - From OpenAI platform
- `OPENAI_MODEL` - Model to use (default: `gpt-4o`)

**AI (Kimi K2.5 - alternative, choose one provider):**
- `MOONSHOT_API_KEY` - Direct from platform.moonshot.ai
- OR `OPENROUTER_API_KEY` - Via OpenRouter
- OR `TOGETHER_API_KEY` - Via Together AI

**Database:**
- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anon key
- `MONGODB_URI` - MongoDB connection string (optional, for caching)

**External APIs:**
- `FIRECRAWL_API_KEY` - Firecrawl for web scraping (also used via MCP)
- `REDUCTO_API_KEY` - Reducto for document parsing/form filling
- `RESEND_API_KEY` - Resend for email delivery

**Google APIs (for export features):**
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_REDIRECT_URI`

## MCP Server Setup (Firecrawl)

Add Firecrawl MCP server:
```bash
claude mcp add firecrawl -e FIRECRAWL_API_KEY=your-api-key -- npx -y firecrawl-mcp
```

Available MCP tools:
- `firecrawl_scrape` - Scrape a single URL
- `firecrawl_search` - Search the web
- `firecrawl_extract` - LLM-based structured extraction
- `firecrawl_map` - Discover URLs on a website
- `firecrawl_crawl` - Crawl multiple pages

## Architecture Overview

### Tech Stack
- **Frontend:** Next.js 16, React 18, Tailwind CSS, Framer Motion
- **Backend:** Next.js API Routes
- **Auth:** Clerk (Google OAuth, email/password)
- **AI:** OpenAI GPT-4o (primary) or Kimi K2.5 (alternative) with function calling
- **Database:** Supabase (chat sessions, deliverables) + MongoDB (Google tokens, caching)
- **External APIs:** Firecrawl, Reducto, Resend, Google APIs

### Key Directories

```
src/
├── app/
│   ├── page.tsx              # Landing page
│   ├── dashboard/page.tsx    # Main app (chat + artifacts)
│   ├── sign-in/              # Clerk sign-in page
│   ├── sign-up/              # Clerk sign-up page
│   └── api/
│       ├── chat/route.ts     # Chat API with OpenAI
│       ├── artifacts/export/ # Export to Google
│       └── resend/send/      # Email sending
├── components/
│   ├── layout-sidebar.tsx    # Sidebar navigation
│   ├── chat-panel.tsx        # Chat interface
│   ├── artifact-viewer.tsx   # Artifact display
│   └── artifacts/            # Type-specific viewers
│       ├── slides-viewer.tsx
│       ├── sheet-viewer.tsx
│       ├── doc-viewer.tsx
│       ├── email-preview.tsx
│       ├── form-viewer.tsx
│       └── table-viewer.tsx
├── lib/
│   ├── kimi.ts               # Kimi K2.5 client (OpenAI-compatible)
│   ├── ai-tools.ts           # AI tool definitions
│   ├── firecrawl.ts          # Firecrawl client
│   ├── reducto.ts            # Reducto client
│   └── resend.ts             # Resend client
├── middleware.ts             # Clerk auth middleware
└── types/
    ├── artifacts.ts          # Artifact types
    └── chat.ts               # Chat types
```

### AI Client Configuration

The AI client is configured in `src/lib/ai-client.ts`:
- Primary: OpenAI GPT-4o (`OPENAI_API_KEY` + `OPENAI_MODEL`)
- Alternative: Kimi K2.5 via `src/lib/kimi.ts` (Moonshot, OpenRouter, or Together AI)
- Default params: `temperature=0.7, top_p=0.95`

### Dual Database Architecture

**Supabase** (primary data):
- Chat sessions and messages (`src/lib/supabase/client.ts`)
- Deliverables
- Google tokens (`src/lib/supabase/google-tokens.ts`)
- Gmail/Drive caches

**MongoDB** (fallback/caching):
- Google OAuth tokens (`src/lib/mongodb/index.ts`)
- Drive content cache (`src/lib/mongodb/drive-cache.ts`)
- In-memory fallback if MongoDB unavailable

### Core Workflows

1. **Incubator Discovery:** User prompts → Firecrawl scrapes → Table artifact
2. **VC Outreach:** User prompts → Firecrawl scrapes VCs → Email drafts
3. **Application Auto-Fill:** Reducto parses forms → AI fills with company data
4. **Pitch Decks:** AI generates slides → Slides artifact
5. **Financial Models:** AI generates projections → Sheet artifact

### AI Tools

The chat API uses OpenAI function calling with these tools:
- `search_incubators` - Find open incubator applications
- `scrape_vc_info` - Scrape VC firm information
- `web_search` - General web search
- `draft_email` - Draft personalized emails
- `send_email` - Send via Resend
- `create_artifact` - Create any artifact type
- `create_pitch_deck` - Generate pitch deck slides
- `create_financial_model` - Generate financial model

### Artifact Types

| Type | Description | Google Export |
|------|-------------|---------------|
| `slides` | Pitch deck presentations | Google Slides |
| `sheet` | Spreadsheets/models | Google Sheets |
| `doc` | Documents | Google Docs |
| `email` | Email drafts | Gmail |
| `form` | Application forms | PDF |
| `table` | Data tables | Google Sheets |

## Design System

Based on Apple Analyst (ai-financial-analyst) with Goldman/Bloomberg-inspired navy theme:
- Primary: `brand-navy` (#1e3a5f)
- Accent: `brand-accent` (#3b82f6)
- Font: Inter

## Google Drive Integration

Google Drive uses a **separate OAuth flow** from Clerk sign-in (needs Drive scopes and refresh tokens).

**Key endpoints:**
- `/api/google/auth` - Initiates OAuth
- `/api/google/callback` - Handles OAuth callback
- `/api/google/status` - Check connection status
- `/api/google/folders` and `/api/google/files` - Browse Drive

**Critical:** OAuth must use `access_type=offline` and `prompt=consent` to get refresh tokens.

## Request Flow

1. User sends chat message → `POST /api/chat`
2. Chat API authenticates via Clerk, builds system prompt with Drive context
3. OpenAI called with AI_TOOLS for function calling
4. Tool calls executed (Firecrawl, Reducto, Resend, etc.)
5. Results converted to Artifacts via `createArtifactFromToolResult()`
6. Response + artifacts returned to frontend

## Key Implementation Notes

- **Chat with Drive context:** When Google Drive is connected, file contents are fetched in real-time and injected into the system prompt (not cached)
- **Fallback mocks:** All external API calls (Firecrawl, VC scraping, etc.) have mock fallbacks when APIs fail
- **Clerk middleware:** Public routes defined in `src/middleware.ts` (landing, sign-in, sign-up, Google callback)
- **Artifact types:** `slides`, `sheet`, `doc`, `email`, `form`, `table`, `drive`, `gmail` - each has a dedicated viewer component
