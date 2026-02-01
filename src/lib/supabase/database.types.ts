export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      chat_sessions: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          created_at: string;
          updated_at: string;
          metadata: Json | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          title?: string;
          created_at?: string;
          updated_at?: string;
          metadata?: Json | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          created_at?: string;
          updated_at?: string;
          metadata?: Json | null;
        };
      };
      chat_messages: {
        Row: {
          id: string;
          session_id: string;
          user_id: string;
          role: 'user' | 'assistant' | 'system';
          content: string;
          created_at: string;
          tool_calls: Json | null;
          artifact_ids: string[] | null;
        };
        Insert: {
          id?: string;
          session_id: string;
          user_id: string;
          role: 'user' | 'assistant' | 'system';
          content: string;
          created_at?: string;
          tool_calls?: Json | null;
          artifact_ids?: string[] | null;
        };
        Update: {
          id?: string;
          session_id?: string;
          user_id?: string;
          role?: 'user' | 'assistant' | 'system';
          content?: string;
          created_at?: string;
          tool_calls?: Json | null;
          artifact_ids?: string[] | null;
        };
      };
      deliverables: {
        Row: {
          id: string;
          user_id: string;
          session_id: string | null;
          type: 'doc' | 'slides' | 'sheet' | 'email' | 'form' | 'table';
          title: string;
          content: Json;
          status: 'draft' | 'ready' | 'exported' | 'sent';
          google_id: string | null;
          source_data: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          session_id?: string | null;
          type: 'doc' | 'slides' | 'sheet' | 'email' | 'form' | 'table';
          title: string;
          content: Json;
          status?: 'draft' | 'ready' | 'exported' | 'sent';
          google_id?: string | null;
          source_data?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          session_id?: string | null;
          type?: 'doc' | 'slides' | 'sheet' | 'email' | 'form' | 'table';
          title?: string;
          content?: Json;
          status?: 'draft' | 'ready' | 'exported' | 'sent';
          google_id?: string | null;
          source_data?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
  };
}
