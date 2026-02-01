import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getCachedGmailData, updateCachedEmail } from '@/lib/supabase/gmail-cache';
import { getAIClient, getModel } from '@/lib/ai-client';

// POST - Generate AI summary for an email
export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { emailId, content, subject, sender } = await request.json();

    if (!emailId || !content) {
      return NextResponse.json({ error: 'Email ID and content required' }, { status: 400 });
    }

    // Check if already summarized in cache
    const cached = await getCachedGmailData(userId);
    const cachedEmail = cached?.emails.find(e => e.id === emailId);
    
    if (cachedEmail?.summaryGenerated && cachedEmail.summary) {
      return NextResponse.json({
        summary: cachedEmail.summary,
        priority: cachedEmail.priority,
        events: cachedEmail.eventsExtracted,
        fromCache: true,
      });
    }

    // Truncate content if too long
    const maxLength = 15000;
    const truncatedContent = content.length > maxLength 
      ? content.slice(0, maxLength) + '...' 
      : content;

    // Generate AI summary
    const openai = getAIClient();
    const response = await openai.chat.completions.create({
      model: getModel(),
      messages: [
        {
          role: 'system',
          content: `You are an expert email analyzer for startup founders. Analyze emails and provide:
1. A concise summary (under 50 words)
2. Priority score (1-10, where 10 is urgent)
3. Extracted events (meetings, deadlines, appointments)

Respond in JSON format:
{
  "summary": "concise summary here",
  "priority": 5,
  "events": [
    {
      "description": "event description",
      "date": "YYYY-MM-DD or relative date",
      "time": "HH:MM if specified",
      "location": "location if mentioned",
      "type": "meeting|deadline|event|appointment|other"
    }
  ]
}`,
        },
        {
          role: 'user',
          content: `Subject: ${subject || 'No Subject'}
From: ${sender || 'Unknown'}

Content:
${truncatedContent}`,
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.3,
    });

    const result = JSON.parse(response.choices[0].message.content || '{}');

    // Update cache with summary
    await updateCachedEmail(userId, emailId, {
      summary: result.summary,
      priority: result.priority,
      eventsExtracted: result.events || [],
      summaryGenerated: true,
    });

    return NextResponse.json({
      summary: result.summary,
      priority: result.priority,
      events: result.events || [],
      fromCache: false,
    });

  } catch (error: any) {
    console.error('[API /gmail/summarize] Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST batch summarize multiple emails
export async function PUT(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { emailIds } = await request.json();
    
    if (!Array.isArray(emailIds) || emailIds.length === 0) {
      return NextResponse.json({ error: 'Email IDs array required' }, { status: 400 });
    }

    const cached = await getCachedGmailData(userId);
    const results = [];

    for (const emailId of emailIds.slice(0, 5)) { // Limit to 5 at a time
      const email = cached?.emails.find(e => e.id === emailId);
      
      if (!email) continue;
      if (email.summaryGenerated) {
        results.push({
          emailId,
          summary: email.summary,
          priority: email.priority,
          events: email.eventsExtracted,
          fromCache: true,
        });
        continue;
      }

      // Get best content
      const content = email.bodyText || email.bodyHtml || email.snippet;
      if (!content || content.length < 50) continue;

      try {
        const openai = getAIClient();
        const response = await openai.chat.completions.create({
          model: getModel(),
          messages: [
            {
              role: 'system',
              content: `Summarize this email in 30 words. Rate priority 1-10. Extract any dates/events. Return JSON: {"summary": "...", "priority": 5, "events": []}`,
            },
            {
              role: 'user',
              content: `Subject: ${email.subject}\nFrom: ${email.sender}\n\n${content.slice(0, 10000)}`,
            },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.3,
        });

        const result = JSON.parse(response.choices[0].message.content || '{}');

        await updateCachedEmail(userId, emailId, {
          summary: result.summary,
          priority: result.priority,
          eventsExtracted: result.events || [],
          summaryGenerated: true,
        });

        results.push({
          emailId,
          summary: result.summary,
          priority: result.priority,
          events: result.events || [],
          fromCache: false,
        });

        // Small delay to avoid rate limits
        await new Promise(resolve => setTimeout(resolve, 500));

      } catch (e) {
        console.error('Failed to summarize email:', emailId, e);
      }
    }

    return NextResponse.json({ results });

  } catch (error: any) {
    console.error('[API /gmail/summarize] PUT Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
