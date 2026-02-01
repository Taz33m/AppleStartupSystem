import { NextRequest, NextResponse } from 'next/server';
import { sendEmail, type SendEmailOptions } from '@/lib/resend';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { to, subject, body: emailBody, from, replyTo, attachments } = body;

    if (!to || !subject || !emailBody) {
      return NextResponse.json(
        { error: 'to, subject, and body are required' },
        { status: 400 }
      );
    }

    const options: SendEmailOptions = {
      to,
      subject,
      body: emailBody,
      from,
      replyTo,
      attachments,
    };

    const result = await sendEmail(options);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Failed to send email' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      emailId: result.id,
      message: 'Email sent successfully',
    });
  } catch (error) {
    console.error('Send email API error:', error);
    return NextResponse.json(
      { error: 'Failed to send email' },
      { status: 500 }
    );
  }
}
