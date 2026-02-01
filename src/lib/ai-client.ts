/**
 * AI Client - OpenAI GPT-5.2
 */

import OpenAI from 'openai';

let client: OpenAI | null = null;

export function getAIClient(): OpenAI {
  if (!client) {
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      throw new Error('Missing OPENAI_API_KEY in .env file');
    }

    client = new OpenAI({ apiKey });
  }

  return client;
}

export function getModel(): string {
  return process.env.OPENAI_MODEL || 'gpt-4o';
}

export const AI_PARAMS = {
  temperature: 0.7,
  top_p: 0.95,
};
