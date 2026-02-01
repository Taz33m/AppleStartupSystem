/**
 * Kimi K2.5 Integration
 *
 * Kimi K2.5 is Moonshot AI's most powerful model with:
 * - 256K context window
 * - Native multimodal support (vision, video)
 * - Agent Swarm capability for complex tasks
 * - OpenAI-compatible API
 *
 * Access options:
 * 1. Direct API: https://api.moonshot.ai/v1
 * 2. OpenRouter: https://openrouter.ai/api/v1
 * 3. Together AI: https://api.together.xyz/v1
 */

import OpenAI from 'openai';

// Provider configuration
type KimiProvider = 'moonshot' | 'openrouter' | 'together';

interface ProviderConfig {
  baseURL: string;
  model: string;
  apiKeyEnv: string;
}

const PROVIDERS: Record<KimiProvider, ProviderConfig> = {
  moonshot: {
    baseURL: 'https://api.moonshot.ai/v1',
    model: 'kimi-k2.5-preview',
    apiKeyEnv: 'MOONSHOT_API_KEY',
  },
  openrouter: {
    baseURL: 'https://openrouter.ai/api/v1',
    model: 'moonshotai/kimi-k2.5',
    apiKeyEnv: 'OPENROUTER_API_KEY',
  },
  together: {
    baseURL: 'https://api.together.xyz/v1',
    model: 'moonshotai/Kimi-K2.5',
    apiKeyEnv: 'TOGETHER_API_KEY',
  },
};

// Get the configured provider (default to moonshot)
function getProvider(): KimiProvider {
  const provider = process.env.KIMI_PROVIDER as KimiProvider;
  if (provider && PROVIDERS[provider]) {
    return provider;
  }
  // Auto-detect based on available API keys
  if (process.env.MOONSHOT_API_KEY) return 'moonshot';
  if (process.env.OPENROUTER_API_KEY) return 'openrouter';
  if (process.env.TOGETHER_API_KEY) return 'together';
  return 'moonshot'; // Default
}

// Lazy initialization
let kimiClient: OpenAI | null = null;
let currentProvider: KimiProvider | null = null;

export function getKimiClient(): OpenAI {
  const provider = getProvider();

  if (!kimiClient || currentProvider !== provider) {
    const config = PROVIDERS[provider];
    const apiKey = process.env[config.apiKeyEnv] || '';

    if (!apiKey) {
      throw new Error(
        `Missing API key for Kimi K2.5. Please set ${config.apiKeyEnv} in your .env.local file.\n` +
        `Get your key at:\n` +
        `  - Moonshot: https://platform.moonshot.ai\n` +
        `  - OpenRouter: https://openrouter.ai\n` +
        `  - Together AI: https://www.together.ai`
      );
    }

    // OpenRouter requires additional headers
    const defaultHeaders: Record<string, string> = {};
    if (provider === 'openrouter') {
      defaultHeaders['HTTP-Referer'] = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
      defaultHeaders['X-Title'] = 'AppleStartup';
    }

    kimiClient = new OpenAI({
      apiKey,
      baseURL: config.baseURL,
      defaultHeaders,
    });
    currentProvider = provider;
  }

  return kimiClient;
}

export function getKimiModel(): string {
  const provider = getProvider();
  return PROVIDERS[provider].model;
}

// Kimi-specific options
export interface KimiOptions {
  thinking?: boolean; // Enable "Thinking" mode (slower but more thorough)
  agentSwarm?: boolean; // Enable Agent Swarm for complex multi-step tasks
}

export function getKimiExtraBody(options: KimiOptions = {}): Record<string, any> {
  const extraBody: Record<string, any> = {};

  // Thinking mode (default: true for complex tasks)
  if (options.thinking !== undefined) {
    extraBody.chat_template_kwargs = {
      thinking: options.thinking,
    };
  }

  // Agent Swarm mode
  if (options.agentSwarm) {
    extraBody.agent_swarm = true;
  }

  return Object.keys(extraBody).length > 0 ? extraBody : {};
}

// Recommended parameters for Kimi K2.5
export const KIMI_RECOMMENDED_PARAMS = {
  thinking: {
    temperature: 1.0,
    top_p: 0.95,
  },
  instant: {
    temperature: 0.6,
    top_p: 0.95,
  },
};

// Helper to create a chat completion with Kimi
export async function kimiChat(
  messages: OpenAI.ChatCompletionMessageParam[],
  options: {
    tools?: OpenAI.ChatCompletionTool[];
    mode?: 'thinking' | 'instant';
    agentSwarm?: boolean;
  } = {}
): Promise<OpenAI.ChatCompletion> {
  const client = getKimiClient();
  const model = getKimiModel();
  const params = options.mode === 'instant'
    ? KIMI_RECOMMENDED_PARAMS.instant
    : KIMI_RECOMMENDED_PARAMS.thinking;

  const extraBody = getKimiExtraBody({
    thinking: options.mode !== 'instant',
    agentSwarm: options.agentSwarm,
  });

  return client.chat.completions.create({
    model,
    messages,
    tools: options.tools,
    tool_choice: options.tools ? 'auto' : undefined,
    ...params,
    ...(Object.keys(extraBody).length > 0 ? { extra_body: extraBody } : {}),
  } as any);
}
