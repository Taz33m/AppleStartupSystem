'use client';

import { useState } from 'react';
import { Send, Edit2, Clock, Paperclip, Loader2, Check } from 'lucide-react';
import type { EmailContent } from '@/types/artifacts';

interface EmailPreviewProps {
  content: EmailContent;
  onUpdate?: (updates: Partial<EmailContent>) => void;
}

export function EmailPreview({ content, onUpdate }: EmailPreviewProps) {
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendSuccess, setSendSuccess] = useState(false);

  const handleSendEmail = async () => {
    if (!content.to || !content.subject || !content.body) {
      setSendError('Missing required fields (to, subject, body)');
      return;
    }

    setIsSending(true);
    setSendError(null);

    try {
      const response = await fetch('/api/resend/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: content.to,
          subject: content.subject,
          body: content.body,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setSendSuccess(true);
        onUpdate?.({ status: 'sent' });
      } else {
        setSendError(data.error || 'Failed to send email');
      }
    } catch (error: any) {
      setSendError(error.message || 'Failed to send email');
    } finally {
      setIsSending(false);
    }
  };
  const getStatusBadge = () => {
    switch (content.status) {
      case 'draft':
        return (
          <span className="flex items-center gap-1 px-2 py-0.5 bg-brand-warning/10 text-brand-warning text-xs rounded">
            <Edit2 className="w-3 h-3" />
            Draft
          </span>
        );
      case 'scheduled':
        return (
          <span className="flex items-center gap-1 px-2 py-0.5 bg-brand-accent/10 text-brand-accent text-xs rounded">
            <Clock className="w-3 h-3" />
            Scheduled
          </span>
        );
      case 'sent':
        return (
          <span className="flex items-center gap-1 px-2 py-0.5 bg-brand-success/10 text-brand-success text-xs rounded">
            <Send className="w-3 h-3" />
            Sent
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-2xl mx-auto p-6">
        {/* Email card */}
        <div className="bg-white border border-divider rounded-lg shadow-sm overflow-hidden">
          {/* Header */}
          <div className="px-6 py-4 border-b border-divider bg-brand-gray-bg">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs text-brand-gray-medium">New Message</span>
              {getStatusBadge()}
            </div>

            {/* To field */}
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs text-brand-gray-medium w-12">To:</span>
              <span className="text-sm text-ink">{content.to}</span>
            </div>

            {/* Subject field */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-brand-gray-medium w-12">Subject:</span>
              <span className="text-sm font-medium text-ink">{content.subject}</span>
            </div>
          </div>

          {/* Body */}
          <div className="px-6 py-4">
            <div className="whitespace-pre-wrap text-sm text-ink leading-relaxed">
              {content.body}
            </div>
          </div>

          {/* Attachments */}
          {content.attachments && content.attachments.length > 0 && (
            <div className="px-6 py-3 border-t border-divider bg-brand-gray-bg">
              <div className="flex items-center gap-2 text-xs text-brand-gray-medium mb-2">
                <Paperclip className="w-3 h-3" />
                Attachments ({content.attachments.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {content.attachments.map((attachment, index) => (
                  <a
                    key={index}
                    href={attachment.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-3 py-1.5 bg-white border border-divider rounded text-sm text-brand-gray-dark hover:border-brand-accent hover:text-brand-accent transition-colors"
                  >
                    <Paperclip className="w-3 h-3" />
                    {attachment.name}
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Error/Success Messages */}
          {sendError && (
            <div className="px-6 py-2 bg-red-50 border-t border-red-200">
              <p className="text-xs text-red-600">{sendError}</p>
            </div>
          )}
          {sendSuccess && (
            <div className="px-6 py-2 bg-green-50 border-t border-green-200">
              <p className="text-xs text-green-600 flex items-center gap-1">
                <Check className="w-3 h-3" /> Email sent successfully!
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="px-6 py-3 border-t border-divider flex items-center justify-between">
            <button className="flex items-center gap-2 px-4 py-2 text-sm text-brand-gray-medium hover:text-brand-gray-dark transition-colors">
              <Edit2 className="w-4 h-4" />
              Edit
            </button>
            <button
              onClick={handleSendEmail}
              disabled={isSending || sendSuccess}
              className="flex items-center gap-2 px-4 py-2 bg-brand-navy text-white text-sm rounded-lg hover:bg-brand-navy-light transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : sendSuccess ? (
                <Check className="w-4 h-4" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              {isSending ? 'Sending...' : sendSuccess ? 'Sent!' : content.status === 'draft' ? 'Send Now' : 'Send Again'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
