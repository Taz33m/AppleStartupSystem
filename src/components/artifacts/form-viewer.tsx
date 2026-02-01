'use client';

import { useState } from 'react';
import { ExternalLink, Check, AlertCircle } from 'lucide-react';
import type { FormContent } from '@/types/artifacts';

interface FormViewerProps {
  content: FormContent;
}

export function FormViewer({ content }: FormViewerProps) {
  const [formData, setFormData] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    content.fields.forEach(field => {
      initial[field.id] = field.value || '';
    });
    return initial;
  });

  const handleFieldChange = (fieldId: string, value: string) => {
    setFormData(prev => ({ ...prev, [fieldId]: value }));
  };

  const filledCount = content.fields.filter(f => formData[f.id]?.trim()).length;
  const requiredCount = content.fields.filter(f => f.required).length;
  const filledRequired = content.fields.filter(f => f.required && formData[f.id]?.trim()).length;

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-2xl mx-auto p-6">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-lg font-semibold text-ink">Application Form</h2>
            <a
              href={content.formUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-sm text-brand-accent hover:underline"
            >
              Open original <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Progress */}
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-32 h-2 bg-brand-gray-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand-success transition-all"
                  style={{ width: `${(filledCount / content.fields.length) * 100}%` }}
                />
              </div>
              <span className="text-brand-gray-medium">
                {filledCount}/{content.fields.length} filled
              </span>
            </div>
            {filledRequired < requiredCount && (
              <span className="flex items-center gap-1 text-brand-warning text-xs">
                <AlertCircle className="w-3 h-3" />
                {requiredCount - filledRequired} required fields remaining
              </span>
            )}
          </div>
        </div>

        {/* Form fields */}
        <div className="space-y-6">
          {content.fields.map((field) => (
            <div key={field.id} className="space-y-1.5">
              <label className="flex items-center gap-1 text-sm font-medium text-ink">
                {field.label}
                {field.required && <span className="text-brand-error">*</span>}
                {formData[field.id]?.trim() && (
                  <Check className="w-4 h-4 text-brand-success ml-auto" />
                )}
              </label>

              {field.type === 'textarea' ? (
                <textarea
                  value={formData[field.id]}
                  onChange={(e) => handleFieldChange(field.id, e.target.value)}
                  rows={4}
                  className="w-full px-3 py-2 border border-divider rounded-lg text-sm text-ink placeholder:text-brand-gray-light focus:outline-none focus:ring-2 focus:ring-brand-accent/20 focus:border-brand-accent resize-none"
                  placeholder={`Enter ${field.label.toLowerCase()}`}
                />
              ) : field.type === 'select' ? (
                <select
                  value={formData[field.id]}
                  onChange={(e) => handleFieldChange(field.id, e.target.value)}
                  className="w-full px-3 py-2 border border-divider rounded-lg text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand-accent/20 focus:border-brand-accent"
                >
                  <option value="">Select {field.label.toLowerCase()}</option>
                  {field.options?.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : field.type === 'checkbox' ? (
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={formData[field.id] === 'true'}
                    onChange={(e) => handleFieldChange(field.id, e.target.checked ? 'true' : 'false')}
                    className="w-4 h-4 border border-divider rounded text-brand-accent focus:ring-brand-accent/20"
                  />
                  <span className="text-sm text-brand-gray-medium">{field.label}</span>
                </div>
              ) : field.type === 'radio' ? (
                <div className="space-y-2">
                  {field.options?.map((option) => (
                    <label key={option} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name={field.id}
                        value={option}
                        checked={formData[field.id] === option}
                        onChange={(e) => handleFieldChange(field.id, e.target.value)}
                        className="w-4 h-4 border border-divider text-brand-accent focus:ring-brand-accent/20"
                      />
                      <span className="text-sm text-ink">{option}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <input
                  type="text"
                  value={formData[field.id]}
                  onChange={(e) => handleFieldChange(field.id, e.target.value)}
                  className="w-full px-3 py-2 border border-divider rounded-lg text-sm text-ink placeholder:text-brand-gray-light focus:outline-none focus:ring-2 focus:ring-brand-accent/20 focus:border-brand-accent"
                  placeholder={`Enter ${field.label.toLowerCase()}`}
                />
              )}
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between mt-8 pt-6 border-t border-divider">
          <button className="px-4 py-2 text-sm text-brand-gray-medium hover:text-brand-gray-dark transition-colors">
            Save Draft
          </button>
          <button
            disabled={filledRequired < requiredCount}
            className="px-6 py-2 bg-brand-navy text-white text-sm rounded-lg hover:bg-brand-navy-light disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Submit Application
          </button>
        </div>
      </div>
    </div>
  );
}
