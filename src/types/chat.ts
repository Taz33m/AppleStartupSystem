export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  toolCalls?: ToolCall[];
  artifacts?: string[]; // Artifact IDs associated with this message
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, any>;
  result?: any;
  status: 'pending' | 'running' | 'completed' | 'failed';
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  artifactIds: string[];
  createdAt: Date;
  updatedAt: Date;
}
