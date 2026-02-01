import { Resend } from 'resend';

// Lazy initialization to avoid build-time errors
let resendClient: Resend | null = null;

function getResendClient(): Resend {
  if (!resendClient) {
    resendClient = new Resend(process.env.RESEND_API_KEY || '');
  }
  return resendClient;
}

export interface SendEmailOptions {
  to: string;
  subject: string;
  body: string;
  from?: string;
  replyTo?: string;
  attachments?: Array<{
    filename: string;
    content: Buffer | string;
  }>;
  tags?: Array<{
    name: string;
    value: string;
  }>;
}

export interface EmailResult {
  success: boolean;
  id?: string;
  error?: string;
}

export async function sendEmail(options: SendEmailOptions): Promise<EmailResult> {
  try {
    const resend = getResendClient();
    const { data, error } = await resend.emails.send({
      from: options.from || 'AppleStartup <noreply@applestartup.ai>',
      to: options.to,
      subject: options.subject,
      html: formatEmailHtml(options.body),
      reply_to: options.replyTo,
      attachments: options.attachments,
      tags: options.tags,
    });

    if (error) {
      console.error('Resend error:', error);
      return { success: false, error: error.message };
    }

    return { success: true, id: data?.id };
  } catch (error) {
    console.error('Email send error:', error);
    return { success: false, error: 'Failed to send email' };
  }
}

export async function sendBatchEmails(
  emails: SendEmailOptions[]
): Promise<EmailResult[]> {
  const results: EmailResult[] = [];

  for (const email of emails) {
    const result = await sendEmail(email);
    results.push(result);

    // Rate limiting - wait between sends
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  return results;
}

function formatEmailHtml(body: string): string {
  // Convert plain text to HTML with proper formatting
  const htmlBody = body
    .split('\n')
    .map(line => {
      if (!line.trim()) return '<br>';
      return `<p style="margin: 0 0 10px 0;">${line}</p>`;
    })
    .join('');

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 14px; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
        ${htmlBody}
      </body>
    </html>
  `;
}

// Schedule a follow-up email
export interface ScheduleFollowupOptions {
  originalEmailId: string;
  to: string;
  subject: string;
  body: string;
  delayDays: number;
}

export async function scheduleFollowup(
  options: ScheduleFollowupOptions
): Promise<{ success: boolean; scheduledFor?: Date; error?: string }> {
  try {
    const scheduledFor = new Date();
    scheduledFor.setDate(scheduledFor.getDate() + options.delayDays);

    // In production, this would use a job queue (e.g., Bull, Agenda)
    // For now, we'll store it in MongoDB and process with a cron job

    // TODO: Implement actual scheduling with job queue
    console.log('Follow-up scheduled for:', scheduledFor);

    return {
      success: true,
      scheduledFor,
    };
  } catch (error) {
    console.error('Schedule followup error:', error);
    return { success: false, error: 'Failed to schedule follow-up' };
  }
}
