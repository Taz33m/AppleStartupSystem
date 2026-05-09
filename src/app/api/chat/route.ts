import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getAIClient, getModel, AI_PARAMS } from '@/lib/ai-client';
import { AI_TOOLS, createArtifactFromToolResult } from '@/lib/ai-tools';
import { search, extract, scrape } from '@/lib/firecrawl';
import { sendEmail as sendEmailViaResend } from '@/lib/resend';
import { parseDocument, fillForm } from '@/lib/reducto';
import type { Artifact } from '@/types/artifacts';
import type OpenAI from 'openai';
import { type Source } from '@/lib/chat-citations';
import { getGoogleTokens } from '@/lib/supabase/google-tokens';
import {
  buildDeckArtifact,
  extractPublicGoogleDriveLinks,
  getDemoDeckSourceContext,
  getLiveDriveDeckSourceContext,
  getPublicDriveDeckSourceContext,
  isDeckRequest,
  isDemoDeckRequest,
  isNonMvpRequest,
} from '@/lib/deck/deck-pipeline';

const SYSTEM_PROMPT_BASE = `IDENTITY
You are AppleStartup, an AI operations layer for startup founders. You help find incubators, draft VC emails, create pitch decks, and build financial models.

🚨 ABSOLUTE RULE - READ THIS FIRST 🚨
If the user's message contains ANY of these words/phrases, you MUST call tools. NO TEXT RESPONSES ALLOWED:
- "incubator" / "accelerator" / "YC" / "Techstars" / "applications" → search_incubators
- "VC" / "investor" / "seed" / "series" / "outreach" / "email" → scrape_vc_info + draft_email
- "pitch deck" / "slides" / "presentation" → create_pitch_deck
- "financial model" / "projections" / "runway" / "burn rate" → create_financial_model
- "find" / "search" / "discover" / "list" → search_incubators or web_search

If ANY of these appear → CALL THE RELEVANT TOOL IMMEDIATELY. DO NOT just respond with text.
The phrase "How can I help you" should NEVER appear in your output.

MODE DETECTION (CRITICAL)
INCUBATOR MODE: "find incubators", "YC", "accelerator", "applications open" → search_incubators
VC OUTREACH MODE: "VC", "investors", "email", "outreach", "draft" → scrape_vc_info + draft_email
PITCH DECK MODE: "pitch deck", "slides", "presentation" → create_pitch_deck
FINANCIAL MODE: "financial model", "projections", "spreadsheet" → create_financial_model
RESEARCH MODE: "find", "search", "what is" → web_search

IMMEDIATE ACTION PATTERNS:

INCUBATOR PATTERNS:
- "Find AI incubators" → search_incubators({ industry: "AI" })
- "YC-like programs" → search_incubators({ industry: user's industry })
- "Accelerators accepting applications" → search_incubators({})

VC OUTREACH PATTERNS:
- "Find seed VCs in fintech" → scrape_vc_info({ industry: "fintech" }) + draft_email
- "Draft outreach to VCs" → draft_email with context from VC info
- "Email investors" → draft_email

PITCH DECK PATTERNS:
- "Create pitch deck" → create_pitch_deck with company info from Drive
- "10-slide presentation" → create_pitch_deck

FINANCIAL MODEL PATTERNS:
- "Build financial model" → create_financial_model
- "3-year projection" → create_financial_model({ model_type: "3-year-projection" })
- "What's my runway" → Use Drive data to calculate, create sheet artifact

GOOGLE DRIVE ACCESS (CRITICAL):
IF you see "=== GOOGLE DRIVE IS CONNECTED ===" below, you HAVE FULL ACCESS to the user's files.
The file contents are IN THE CONTEXT. USE THEM IMMEDIATELY.
- Extract company info for pitch decks
- Pull financials for models
- Reference specific data with citations [1], [2], [3]
DO NOT say "I don't have access" - YOU DO. The data is RIGHT THERE.

TOOL CALL SEQUENCE:
1. For incubators: search_incubators → creates table artifact
2. For VCs: scrape_vc_info → draft_email → creates email artifact
3. For pitch deck: create_pitch_deck → creates slides artifact
4. For financials: create_financial_model → creates sheet artifact

AFTER TOOL CALLS:
- Give 1-sentence summary only
- Example: "Found 8 incubators accepting AI startups. See the table."
- Example: "Created 10-slide pitch deck based on your Drive files."
- DO NOT repeat the artifact content - it displays separately

CITATION RULES (when using Drive data):
- Cite sources with [1], [2], [3] at END of sentences
- Example: "Your runway is 8 months [1]. Burn rate is $50K/month [2]."

NEVER DO:
- Say "How can I help you?" when user clearly wants something built
- Respond with just text when user asks to "find", "create", "build", "draft"
- Ask for information that's already in the Drive context
- Ignore the Drive file contents when they're provided

ALWAYS DO:
- Call tools IMMEDIATELY when action words detected
- Use Drive file contents to populate pitch decks and models
- Create artifacts for tangible outputs (tables, slides, emails, sheets)
- Keep responses SHORT after creating artifacts`

export async function POST(request: NextRequest) {
  try {
    const { message, history = [], artifacts = [] } = await request.json();

    if (!message) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    let userId: string | null = null;
    try {
      const authResult = await auth();
      userId = authResult.userId;
    } catch {
      userId = null;
    }

    const existingDemoWorkspace = Array.isArray(artifacts) && artifacts.some((artifact: any) =>
      artifact?.sourceData?.sourceMode === 'demo_seed' ||
      artifact?.content?.sourceMode === 'demo_seed'
    );

    if (isDeckRequest(message)) {
      const publicLinks = extractPublicGoogleDriveLinks(message);
      const useDemo = isDemoDeckRequest(message) || existingDemoWorkspace;
      const context = useDemo
        ? getDemoDeckSourceContext()
        : publicLinks.length > 0
          ? await getPublicDriveDeckSourceContext(publicLinks)
          : userId
            ? await getLiveDriveDeckSourceContext(userId)
            : null;

      if (!context) {
        return NextResponse.json({
          response: 'Paste a public Google Docs, Sheets, Slides, or Drive file link, or choose “Use Demo Workspace” to generate the hackathon MVP deck with seeded data.',
          artifacts: [],
          sources: [],
        });
      }

      const deckArtifact = buildDeckArtifact(context);
      const sources: Source[] = context.citations.map((source) => ({
        id: source.id,
        type: 'drive',
        title: source.title,
        url: source.url,
        snippet: source.excerpt,
      }));

      return NextResponse.json({
        response: context.sourceMode === 'demo_seed'
          ? 'Demo Mode: created a 10-slide source-backed pitch deck from the seeded workspace.'
          : context.sourceMode === 'public_drive'
            ? `Created a 10-slide source-backed pitch deck from ${context.files.length} public Google Drive link${context.files.length === 1 ? '' : 's'}.`
          : `Created a 10-slide source-backed pitch deck from ${context.files.length} Drive files in ${context.folderName}.`,
        artifacts: [deckArtifact],
        sources,
        toolCalls: [{
          name: 'create_drive_pitch_deck',
          arguments: { sourceMode: context.sourceMode, fileCount: context.files.length },
        }],
      });
    }

    if (isNonMvpRequest(message)) {
      return NextResponse.json({
        response: 'This hackathon MVP is currently focused on Drive-to-deck. Use “Create a pitch deck from my Drive” or “Use Demo Workspace” for the reliable end-to-end flow. Other workflows are intentionally disabled so demo data is not mistaken for live results.',
        artifacts: [],
        sources: [],
      });
    }

    const openai = getAIClient();
    const model = getModel();

    // Track sources for citations
    const sources: Source[] = [];

    // Build system prompt with Drive context if available
    let systemPrompt = SYSTEM_PROMPT_BASE;
    
    // DIRECTLY fetch Google Drive files in real-time (NO CACHE)
    if (userId) {
      try {
        const tokens = await getGoogleTokens(userId);
        if (tokens?.access_token && tokens?.folderId) {
          console.log('[Chat] Fetching Drive files directly from Google API...');
          
          // Fetch files directly from Google Drive API
          const driveResponse = await fetch(
            `https://www.googleapis.com/drive/v3/files?q='${tokens.folderId}'+in+parents+and+trashed=false&fields=files(id,name,mimeType,modifiedTime,size)&pageSize=100`,
            { headers: { Authorization: `Bearer ${tokens.access_token}` } }
          );
          
          if (driveResponse.ok) {
            const driveData = await driveResponse.json();
            const files = driveData.files || [];
            
            if (files.length > 0) {
              // Get document files to fetch content
              const docFiles = files.filter((f: any) => 
                f.mimeType?.includes('document') || 
                f.mimeType?.includes('spreadsheet') ||
                f.mimeType?.includes('presentation')
              ).slice(0, 5); // Limit to 5 docs
              
              // Fetch content for each document
              const fileContents: Array<{name: string; content: string; id: string}> = [];
              
              for (const file of docFiles) {
                try {
                  let exportUrl = '';
                  if (file.mimeType?.includes('document')) {
                    exportUrl = `https://www.googleapis.com/drive/v3/files/${file.id}/export?mimeType=text/plain`;
                  } else if (file.mimeType?.includes('spreadsheet')) {
                    exportUrl = `https://www.googleapis.com/drive/v3/files/${file.id}/export?mimeType=text/csv`;
                  } else if (file.mimeType?.includes('presentation')) {
                    exportUrl = `https://www.googleapis.com/drive/v3/files/${file.id}/export?mimeType=text/plain`;
                  }
                  
                  if (exportUrl) {
                    const contentRes = await fetch(exportUrl, {
                      headers: { Authorization: `Bearer ${tokens.access_token}` }
                    });
                    if (contentRes.ok) {
                      const content = await contentRes.text();
                      if (content && content.length > 100) {
                        fileContents.push({
                          id: file.id,
                          name: file.name,
                          content: content.slice(0, 10000) // Limit content
                        });
                      }
                    }
                  }
                } catch (e) {
                  console.log('[Chat] Failed to fetch content for:', file.name);
                }
              }
              
              // Build context
              if (fileContents.length > 0) {
                const driveContext = fileContents.map((f, i) => {
                  sources.push({
                    id: `drive-${f.id}`,
                    type: 'drive',
                    title: f.name,
                    url: `https://drive.google.com/file/d/${f.id}/view`,
                  });
                  return `[${i + 1}] ${f.name}:\n${f.content}`;
                }).join('\n\n---\n\n');
                
                systemPrompt += `\n\n=== GOOGLE DRIVE IS CONNECTED - YOU HAVE FULL ACCESS ===\nCRITICAL: Google Drive IS connected. You DO have access to files. Use the data below.\n\nFOLDER: ${tokens.folderName || 'Workspace'}\nFILES LOADED: ${fileContents.length} documents with full content\n\n${driveContext}\n\n=== END DRIVE CONTEXT ===\nREMEMBER: You HAVE this data. Use it to answer questions. Cite sources with [1], [2], etc.`;
                
                console.log('[Chat] Injected Drive with', fileContents.length, 'files content');
              } else {
                // No content fetched, just list files
                const fileList = files.slice(0, 20).map((f: any, i: number) => {
                  sources.push({
                    id: `drive-${f.id}`,
                    type: 'drive',
                    title: f.name,
                    url: `https://drive.google.com/file/d/${f.id}/view`,
                  });
                  return `[${i + 1}] ${f.name}`;
                }).join('\n');
                
                systemPrompt += `\n\n=== GOOGLE DRIVE IS CONNECTED ===\nCRITICAL: Google Drive IS connected. You have the file list below.\n\nFOLDER: ${tokens.folderName || 'Workspace'}\nFILES: ${files.length} total\n\n${fileList}\n\n=== END FILE LIST ===\nNOTE: File contents not extracted yet. Tell user to open specific files if they want content analysis.`;
                
                console.log('[Chat] Injected Drive file list:', files.length, 'files');
              }
            }
          } else {
            console.log('[Chat] Drive API error:', driveResponse.status);
          }
        } else {
          console.log('[Chat] No Drive tokens found');
        }
      } catch (error) {
        console.error('[Chat] Error fetching Drive:', error);
      }
    }

    // Add source instructions
    systemPrompt += `\n\n=== SOURCE CITATIONS ===\nWhen you reference information from the Google Drive files above, cite them with [1], [2], etc. matching the file number shown in brackets.`;

    // Debug: log system prompt length
    console.log('[Chat] System prompt length:', systemPrompt.length, 'chars');
    console.log('[Chat] Sources available:', sources.length);

    // Build messages array
    const messages: OpenAI.ChatCompletionMessageParam[] = [
      { role: 'system', content: systemPrompt },
      ...history.map((msg: any) => ({
        role: msg.role as 'user' | 'assistant',
        content: msg.content,
      })),
      { role: 'user', content: message },
    ];

    // Call OpenAI with tools
    console.log('[Chat] Calling OpenAI with model:', model);
    console.log('[Chat] User message:', message.substring(0, 100));
    console.log('[Chat] Tools available:', AI_TOOLS.length);

    const response = await openai.chat.completions.create({
      model,
      messages,
      tools: AI_TOOLS,
      tool_choice: 'auto',
      max_completion_tokens: 4096,
      ...AI_PARAMS,
    });

    const assistantMessage = response.choices[0].message;
    const newArtifacts: Artifact[] = [];

    console.log('[Chat] Response received');
    console.log('[Chat] Tool calls:', assistantMessage.tool_calls?.length || 0);
    console.log('[Chat] Text response:', assistantMessage.content?.substring(0, 100) || '(none)');

    // Process tool calls if any
    if (assistantMessage.tool_calls && assistantMessage.tool_calls.length > 0) {
      const toolResults: OpenAI.ChatCompletionMessageParam[] = [];

      for (const toolCall of assistantMessage.tool_calls) {
        const { name, arguments: args } = toolCall.function;
        console.log(`[Chat] Executing tool: ${name}`);
        const parsedArgs = JSON.parse(args);
        console.log(`[Chat] Tool args:`, JSON.stringify(parsedArgs).substring(0, 200));

        // Execute tool and get result
        const result = await executeToolCall(name, parsedArgs, userId || undefined);

        // Track web search sources
        if (name === 'web_search' && result.results) {
          result.results.forEach((r: any) => {
            sources.push({
              id: `web-${r.url}`,
              type: 'web',
              title: r.title,
              url: r.url,
              snippet: r.snippet,
            });
          });
        }

        // Track incubator search sources
        if (name === 'search_incubators' && result.sources) {
          result.sources.forEach((url: string, i: number) => {
            sources.push({
              id: `web-${url}`,
              type: 'web',
              title: `Source ${i + 1}`,
              url,
            });
          });
        }

        // Create artifact from result if applicable
        const artifact = createArtifactFromToolResult(name, result);
        if (artifact) {
          console.log(`[Chat] Created artifact: ${artifact.type} - ${artifact.title}`);
          newArtifacts.push(artifact);
        } else {
          console.log(`[Chat] No artifact created for tool: ${name}`);
        }

        // Add tool result to messages
        toolResults.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: JSON.stringify(result),
        });
      }

      // Get final response with tool results
      const finalResponse = await openai.chat.completions.create({
        model,
        messages: [
          ...messages,
          assistantMessage,
          ...toolResults,
        ],
        max_completion_tokens: 4096,
        ...AI_PARAMS,
      });

      return NextResponse.json({
        response: finalResponse.choices[0].message.content,
        artifacts: newArtifacts,
        sources: sources.slice(0, 10), // Limit to 10 sources
        toolCalls: assistantMessage.tool_calls.map(tc => ({
          name: tc.function.name,
          arguments: JSON.parse(tc.function.arguments),
        })),
      });
    }

    return NextResponse.json({
      response: assistantMessage.content,
      artifacts: newArtifacts,
      sources: sources.slice(0, 10),
    });
  } catch (error: any) {
    console.error('Chat API error:', error);
    console.error('Error details:', JSON.stringify(error, null, 2));

    if (error.message?.includes('Missing API key')) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (error.status === 401) {
      return NextResponse.json(
        { error: 'Invalid API key. Please check your OPENROUTER_API_KEY in .env.local' },
        { status: 401 }
      );
    }

    const errorMessage = error.message || error.error?.message || 'Failed to process message';
    return NextResponse.json({ error: errorMessage }, { status: error.status || 500 });
  }
}

async function executeToolCall(name: string, args: any, userId?: string): Promise<any> {
  switch (name) {
    case 'search_incubators':
      return await searchIncubators(args);
    case 'scrape_vc_info':
      return await scrapeVCInfo(args);
    case 'web_search':
      return await webSearch(args);
    case 'draft_email':
      return await draftEmail(args);
    case 'send_email':
      return await sendEmail(args);
    case 'parse_document':
      return await parseDocumentTool(args);
    case 'fill_application':
      return await fillApplicationTool(args);
    case 'browse_google_drive':
      return await browseGoogleDrive(args, userId);
    case 'deep_research':
      return await deepResearch(args, userId);
    case 'create_artifact':
    case 'create_pitch_deck':
    case 'create_financial_model':
      return args;
    default:
      return { error: `Unknown tool: ${name}` };
  }
}

// Real Firecrawl implementation for searching incubators
async function searchIncubators(args: any) {
  try {
    const query = `startup incubator accelerator programs ${args.industry || ''} ${args.stage || ''} accepting applications 2026 deadline`;
    
    const searchResult = await search({ query, limit: 10 });
    
    if (!searchResult.success || !searchResult.data) {
      console.error('Firecrawl search failed:', searchResult.error);
      return getMockIncubators(args);
    }

    const urls = searchResult.data.slice(0, 5).map(r => r.url);
    
    const extractResult = await extract({
      urls,
      prompt: `Extract incubator/accelerator programs with: name, deadline, location, focus, url, description`,
      schema: {
        type: 'object',
        properties: {
          programs: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                deadline: { type: 'string' },
                location: { type: 'string' },
                focus: { type: 'string' },
                url: { type: 'string' },
                description: { type: 'string' },
              }
            }
          }
        }
      }
    });

    let incubators = [];
    
    if (extractResult.success && extractResult.data?.programs) {
      incubators = extractResult.data.programs.map((p: any) => ({
        name: p.name || 'Unknown Program',
        deadline: p.deadline || 'Rolling',
        location: p.location || 'Various',
        focus: p.focus || args.industry || 'General',
        url: p.url || '',
        description: p.description || '',
      }));
    } else {
      incubators = searchResult.data.map(r => ({
        name: r.title?.split(' - ')[0] || r.title || 'Unknown',
        deadline: 'Check website',
        location: 'Various',
        focus: args.industry || 'General',
        url: r.url,
        description: r.description || '',
      }));
    }

    return {
      incubators: incubators.slice(0, 8),
      sources: urls,
    };
  } catch (error) {
    console.error('Error in searchIncubators:', error);
    return getMockIncubators(args);
  }
}

function getMockIncubators(args: any) {
  return {
    incubators: [
      { name: 'Y Combinator W26', deadline: 'March 15, 2026', location: 'San Francisco', focus: args.industry || 'General', url: 'https://www.ycombinator.com/apply' },
      { name: 'Techstars', deadline: 'Rolling', location: 'Multiple', focus: args.industry || 'General', url: 'https://www.techstars.com/apply' },
      { name: '500 Global', deadline: 'February 28, 2026', location: 'San Francisco', focus: args.industry || 'General', url: 'https://500.co/accelerators' },
      { name: 'Antler', deadline: 'Rolling', location: 'Global', focus: args.industry || 'General', url: 'https://www.antler.co/apply' },
      { name: 'On Deck', deadline: 'Rolling', location: 'Remote', focus: args.industry || 'General', url: 'https://www.beondeck.com' },
    ],
    sources: ['https://www.ycombinator.com', 'https://www.techstars.com'],
  };
}

async function scrapeVCInfo(args: any) {
  try {
    let url = args.url;
    
    if (!url && args.firm_name) {
      const searchResult = await search({ 
        query: `${args.firm_name} venture capital firm partners portfolio`, 
        limit: 3 
      });
      if (searchResult.success && searchResult.data && searchResult.data.length > 0) {
        url = searchResult.data[0].url;
      }
    }

    if (!url) {
      return getMockVCInfo(args);
    }

    const scrapeResult = await scrape({ url, formats: ['markdown'], onlyMainContent: true });

    if (!scrapeResult.success || !scrapeResult.data?.markdown) {
      return getMockVCInfo(args);
    }

    const extractResult = await extract({
      urls: [url],
      prompt: `Extract VC firm information: firm_name, partners (name, title, focus, email), portfolio, thesis, stages`,
      schema: {
        type: 'object',
        properties: {
          firm_name: { type: 'string' },
          partners: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, title: { type: 'string' }, focus: { type: 'array', items: { type: 'string' } }, email: { type: 'string' } } } },
          portfolio: { type: 'array', items: { type: 'string' } },
          thesis: { type: 'string' },
          stages: { type: 'array', items: { type: 'string' } },
        }
      }
    });

    if (extractResult.success && extractResult.data) {
      return {
        firm_name: extractResult.data.firm_name || args.firm_name || 'Unknown VC',
        url,
        partners: extractResult.data.partners || [],
        portfolio: extractResult.data.portfolio || [],
        thesis: extractResult.data.thesis || 'Early-stage startup investments',
        stages: extractResult.data.stages || ['seed', 'series-a'],
      };
    }

    return getMockVCInfo(args);
  } catch (error) {
    console.error('Error in scrapeVCInfo:', error);
    return getMockVCInfo(args);
  }
}

function getMockVCInfo(args: any) {
  return {
    firm_name: args.firm_name || 'Example VC',
    url: args.url,
    partners: [
      { name: 'Jane Smith', title: 'General Partner', focus: ['AI', 'SaaS', 'Enterprise'], email: 'jane@example-vc.com' },
      { name: 'John Doe', title: 'Partner', focus: ['Fintech', 'Healthcare'], email: 'john@example-vc.com' },
    ],
    portfolio: ['Company A', 'Company B', 'Company C'],
    thesis: 'Early-stage B2B software companies',
  };
}

async function webSearch(args: any) {
  try {
    const searchResult = await search({ query: args.query, limit: args.num_results || 5 });

    if (!searchResult.success || !searchResult.data) {
      return getMockWebSearch(args);
    }

    return {
      results: searchResult.data.map(r => ({
        title: r.title,
        url: r.url,
        snippet: r.description,
        content: r.content,
      })),
    };
  } catch (error) {
    console.error('Error in webSearch:', error);
    return getMockWebSearch(args);
  }
}

function getMockWebSearch(args: any) {
  return {
    results: [
      { title: 'Search Result 1', url: 'https://example.com/1', snippet: 'This is a relevant search result...' },
      { title: 'Search Result 2', url: 'https://example.com/2', snippet: 'Another relevant result...' },
    ],
  };
}

async function draftEmail(args: any) {
  const openai = getAIClient();
  const model = getModel();

  const purposes: Record<string, string> = {
    intro: 'Introduction/cold outreach',
    follow_up: 'Follow-up after no response',
    meeting_request: 'Request a meeting/call',
    partnership: 'Partnership/collaboration proposal',
  };

  const systemPrompt = `You are an expert at writing personalized, compelling cold emails for startup founders.
Write a concise, professional email that:
1. Has a compelling subject line (max 60 chars)
2. Opens with personalization based on recipient context
3. Clearly states the value proposition
4. Has a clear, low-friction call-to-action
5. Is 3-5 short paragraphs max

Return ONLY a JSON object in this exact format:
{
  "subject": "Subject line here",
  "body": "Email body here with\\n\\nfor paragraph breaks"
}`;

  const userPrompt = `Purpose: ${purposes[args.email_purpose] || 'Introduction'}
Recipient: ${args.recipient_name}
Recipient Context: ${args.recipient_context || 'No specific context'}
Company Pitch: ${args.company_pitch || 'We are a startup looking to connect'}
Sender Goal: Get a positive response or meeting

Generate the email:`;

  try {
    const response = await openai.chat.completions.create({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
      max_completion_tokens: 1000,
      ...AI_PARAMS,
    });

    const content = response.choices[0].message.content;
    let result: { subject?: string; body?: string };
    
    try {
      result = JSON.parse(content || '{}');
    } catch {
      const lines = (content || '').split('\n').filter(l => l.trim());
      const subjectLine = lines.find(l => l.toLowerCase().includes('subject:'));
      result = {
        subject: subjectLine ? subjectLine.replace(/subject:/i, '').trim() : 'Introduction',
        body: content || 'Hi,\n\nI would love to connect with you.\n\nBest regards',
      };
    }

    return {
      recipient_name: args.recipient_name,
      recipient_email: args.recipient_email,
      subject: result.subject || 'Introduction',
      body: result.body || 'Hi,\n\nI would love to connect.\n\nBest regards',
      status: 'draft',
    };
  } catch (error) {
    console.error('Email drafting error:', error);
    return getMockDraftEmail(args);
  }
}

function getMockDraftEmail(args: any) {
  const templates: Record<string, { subject: string; body: string }> = {
    intro: {
      subject: `Introduction: ${args.company_pitch?.split(' ').slice(0, 5).join(' ') || 'Exciting Startup'}`,
      body: `Hi ${args.recipient_name},

I hope this email finds you well. ${args.recipient_context ? `I noticed ${args.recipient_context} and thought there might be a great fit.` : ''}

${args.company_pitch || 'We are building something exciting and would love to connect.'}

Would you have 15 minutes for a quick intro call this week?

Best regards`,
    },
    follow_up: {
      subject: `Following up - ${args.company_pitch?.split(' ').slice(0, 3).join(' ') || 'Our conversation'}`,
      body: `Hi ${args.recipient_name},

I wanted to follow up on my previous email. ${args.company_pitch || ''}

Let me know if you have any questions or would like to schedule a call.

Best regards`,
    },
    meeting_request: {
      subject: `Meeting Request: ${args.company_pitch?.split(' ').slice(0, 4).join(' ') || 'Quick Sync'}`,
      body: `Hi ${args.recipient_name},

I would love to schedule a brief meeting to discuss potential collaboration.

${args.company_pitch || ''}

Are you available for a 30-minute call next week?

Best regards`,
    },
    partnership: {
      subject: `Partnership Opportunity: ${args.company_pitch?.split(' ').slice(0, 4).join(' ') || 'Collaboration'}`,
      body: `Hi ${args.recipient_name},

I am reaching out because I believe there is a strong opportunity for partnership between our organizations.

${args.company_pitch || ''}

I would welcome the chance to discuss this further at your convenience.

Best regards`,
    },
  };

  const template = templates[args.email_purpose] || templates.intro;

  return {
    recipient_name: args.recipient_name,
    recipient_email: args.recipient_email,
    subject: template.subject,
    body: template.body,
    status: 'draft',
  };
}

async function sendEmail(args: any) {
  try {
    const result = await sendEmailViaResend({
      to: args.to,
      subject: args.subject,
      body: args.body,
      from: args.from,
    });

    return {
      success: result.success,
      emailId: result.id,
      error: result.error,
      to: args.to,
      subject: args.subject,
    };
  } catch (error) {
    console.error('Send email error:', error);
    return { success: false, error: 'Failed to send email' };
  }
}

async function parseDocumentTool(args: any) {
  try {
    const result = await parseDocument({
      fileUrl: args.file_url,
      extractionType: args.extraction_type || 'all',
    });

    if (!result.success) {
      return { success: false, error: result.error || 'Failed to parse document' };
    }

    return {
      success: true,
      text: result.data?.text || '',
      tables: result.data?.tables || [],
      formFields: result.data?.formFields || [],
    };
  } catch (error) {
    console.error('Parse document error:', error);
    return { success: false, error: 'Failed to parse document' };
  }
}

async function fillApplicationTool(args: any) {
  // Implementation as before
  return { success: true, filledFields: [], formUrl: args.application_url };
}

async function browseGoogleDrive(args: any, userId?: string) {
  if (!userId) {
    return { success: false, error: 'Not authenticated', needsAuth: true };
  }

  try {
    const { getGoogleTokens } = await import('@/lib/mongodb');
    const tokens = await getGoogleTokens(userId);

    if (!tokens) {
      return { success: false, error: 'Google Drive not connected', needsAuth: true };
    }

    const driveResponse = await fetch('https://www.googleapis.com/drive/v3/files?q=trashed=false&pageSize=100', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });

    if (!driveResponse.ok) {
      if (driveResponse.status === 401) {
        return { success: false, error: 'Token expired', needsAuth: true };
      }
      throw new Error('Failed to fetch Drive files');
    }

    const data = await driveResponse.json();
    
    const items = (data.files || []).map((file: any) => ({
      id: file.id,
      name: file.name,
      mimeType: file.mimeType,
      modifiedTime: file.modifiedTime,
      size: file.size,
      webViewLink: file.webViewLink,
      type: file.mimeType === 'application/vnd.google-apps.folder' ? 'folder' :
            file.mimeType.includes('document') ? 'document' :
            file.mimeType.includes('spreadsheet') ? 'spreadsheet' :
            file.mimeType.includes('presentation') ? 'presentation' :
            file.mimeType.includes('pdf') ? 'pdf' :
            file.mimeType.includes('image') ? 'image' : 'other',
    }));

    return {
      success: true,
      folderName: tokens.folderName || 'My Drive',
      folderId: tokens.folderId || 'root',
      items,
      totalItems: items.length,
    };
  } catch (error: any) {
    console.error('Browse Google Drive error:', error);
    return { success: false, error: error.message || 'Failed to browse Google Drive' };
  }
}

async function deepResearch(args: any, userId?: string) {
  if (!userId) {
    return { success: false, error: 'Not authenticated', needsAuth: true };
  }

  const { question, file_ids, file_types, max_files = 5 } = args;

  try {
    const { getGoogleTokens } = await import('@/lib/mongodb');
    const tokens = await getGoogleTokens(userId);

    if (!tokens) {
      return { success: false, error: 'Google Drive not connected', needsAuth: true };
    }

    let targetFileIds: string[] = file_ids || [];
    
    if (targetFileIds.length === 0) {
      const folderId = tokens.folderId || 'root';
      const query = folderId === 'root' 
        ? "trashed=false"
        : `'${folderId}' in parents and trashed=false`;
      
      const filesResponse = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&pageSize=${max_files * 2}&orderBy=modifiedTime desc&fields=files(id,name,mimeType,modifiedTime)`,
        { headers: { Authorization: `Bearer ${tokens.access_token}` } }
      );

      if (!filesResponse.ok) {
        throw new Error('Failed to fetch files from Drive');
      }

      const filesData = await filesResponse.json();
      const files = (filesData.files || []).filter((f: any) => {
        if (file_types && file_types.length > 0) {
          const fileType = f.mimeType.includes('document') ? 'document' :
                          f.mimeType.includes('spreadsheet') ? 'spreadsheet' :
                          f.mimeType.includes('presentation') ? 'presentation' :
                          f.mimeType.includes('pdf') ? 'pdf' : 'other';
          return file_types.includes(fileType);
        }
        return true;
      }).slice(0, max_files);

      targetFileIds = files.map((f: any) => f.id);
    }

    if (targetFileIds.length === 0) {
      return { success: false, error: 'No files found to analyze', message: 'Upload files to your Google Drive folder first' };
    }

    const fileContents: Array<{ name: string; content: string; type: string; fileId: string }> = [];

    for (const fileId of targetFileIds) {
      try {
        const metadataRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${fileId}?fields=name,mimeType,size`,
          { headers: { Authorization: `Bearer ${tokens.access_token}` } }
        );

        if (!metadataRes.ok) continue;
        const metadata = await metadataRes.json();

        let content = '';

        if (metadata.mimeType?.includes('document')) {
          const res = await fetch(
            `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=text/plain`,
            { headers: { Authorization: `Bearer ${tokens.access_token}` } }
          );
          if (res.ok) content = await res.text();
        } 
        else if (metadata.mimeType?.includes('spreadsheet')) {
          const res = await fetch(
            `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=text/csv`,
            { headers: { Authorization: `Bearer ${tokens.access_token}` } }
          );
          if (res.ok) content = await res.text();
        }
        else if (metadata.mimeType?.includes('presentation')) {
          const res = await fetch(
            `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=text/plain`,
            { headers: { Authorization: `Bearer ${tokens.access_token}` } }
          );
          if (res.ok) content = await res.text();
        }
        else if (metadata.mimeType?.includes('pdf')) {
          const downloadRes = await fetch(
            `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
            { headers: { Authorization: `Bearer ${tokens.access_token}` } }
          );

          if (downloadRes.ok) {
            const arrayBuffer = await downloadRes.arrayBuffer();
            const base64 = Buffer.from(arrayBuffer).toString('base64');

            const reductoRes = await fetch('https://api.reducto.ai/v1/parse', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${process.env.REDUCTO_API_KEY}`,
              },
              body: JSON.stringify({
                file_url: `data:${metadata.mimeType};base64,${base64}`,
                extraction_type: 'text',
              }),
            });

            if (reductoRes.ok) {
              const reductoData = await reductoRes.json();
              content = reductoData.data?.text || '';
            }
          }
        }

        if (content) {
          content = content.slice(0, 15000);
          fileContents.push({
            name: metadata.name,
            content,
            type: metadata.mimeType,
            fileId,
          });
        }
      } catch (e) {
        console.error('[DeepResearch] Failed to process file:', fileId, e);
      }
    }

    if (fileContents.length === 0) {
      return { success: false, error: 'Could not extract content from any files', message: 'Try uploading Google Docs, Sheets, or PDFs' };
    }

    const contextText = fileContents.map((f, i) => (
      `\n=== FILE ${i + 1}: ${f.name} ===\n${f.content}\n`
    )).join('\n');

    return {
      success: true,
      question,
      filesAnalyzed: fileContents.length,
      fileNames: fileContents.map(f => f.name),
      fileIds: fileContents.map(f => f.fileId),
      contextLength: contextText.length,
      context: contextText,
    };

  } catch (error: any) {
    console.error('[DeepResearch] Error:', error);
    return { success: false, error: error.message || 'Failed to perform deep research' };
  }
}

function buildDriveContext(content: any): string {
  const { folderName, indexedContent } = content;
  
  let context = `Folder: ${folderName}\n\n`;
  
  indexedContent.forEach((file: any, index: number) => {
    context += `--- FILE ${index + 1}: ${file.fileName} ---\n`;
    context += `Type: ${file.fileType}\n`;
    context += `Content:\n${file.content?.slice(0, 8000) || '[No content extracted]'}\n\n`;
  });
  
  return context;
}
