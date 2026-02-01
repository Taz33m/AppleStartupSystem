import { MongoClient, Db } from 'mongodb';

const MONGODB_URI = process.env.MONGODB_URI;

// In-memory fallback when MongoDB is not available
const memoryStore: Map<string, any> = new Map();

let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;
let connectionFailed = false;

export async function connectToDatabase(): Promise<{ client: MongoClient; db: Db } | null> {
  // Return cached connection if available
  if (cachedClient && cachedDb) {
    return { client: cachedClient, db: cachedDb };
  }

  // Skip if we already know connection failed
  if (connectionFailed || !MONGODB_URI || MONGODB_URI.includes('...')) {
    console.log('MongoDB: Using in-memory fallback (no valid connection string)');
    return null;
  }

  try {
    const client = await MongoClient.connect(MONGODB_URI);
    const db = client.db('applestartup');

    cachedClient = client;
    cachedDb = db;

    console.log('MongoDB: Connected successfully');
    return { client, db };
  } catch (error) {
    console.error('MongoDB: Connection failed, using in-memory fallback:', error);
    connectionFailed = true;
    return null;
  }
}

// User Google tokens collection
export interface GoogleTokens {
  userId: string;
  access_token: string;
  refresh_token: string;
  expires_at: number;
  folderId?: string;
  folderName?: string;
  connectedAt: Date;
  updatedAt: Date;
}

// Get Google tokens (with fallback to memory)
export async function getGoogleTokens(userId: string): Promise<GoogleTokens | null> {
  // Try MongoDB first
  const conn = await connectToDatabase();
  
  if (conn) {
    try {
      const collection = conn.db.collection<GoogleTokens>('google_tokens');
      return collection.findOne({ userId });
    } catch (error) {
      console.error('MongoDB get error:', error);
    }
  }
  
  // Fallback to memory
  return memoryStore.get(`tokens_${userId}`) || null;
}

// Save Google tokens (with fallback to memory)
export async function saveGoogleTokens(userId: string, tokens: Omit<GoogleTokens, 'userId' | 'connectedAt' | 'updatedAt'>): Promise<void> {
  const data: GoogleTokens = {
    ...tokens,
    userId,
    updatedAt: new Date(),
    connectedAt: new Date(),
  };

  // Try MongoDB first
  const conn = await connectToDatabase();
  
  if (conn) {
    try {
      const collection = conn.db.collection<GoogleTokens>('google_tokens');
      await collection.updateOne(
        { userId },
        { $set: data },
        { upsert: true }
      );
      console.log('MongoDB: Saved tokens for user', userId);
      return;
    } catch (error) {
      console.error('MongoDB save error:', error);
    }
  }
  
  // Fallback to memory
  memoryStore.set(`tokens_${userId}`, data);
  console.log('Memory: Saved tokens for user', userId);
}

// Update folder selection
export async function updateGoogleFolder(userId: string, folderId: string, folderName: string): Promise<void> {
  // Try MongoDB first
  const conn = await connectToDatabase();
  
  if (conn) {
    try {
      const collection = conn.db.collection<GoogleTokens>('google_tokens');
      await collection.updateOne(
        { userId },
        { 
          $set: {
            folderId,
            folderName,
            updatedAt: new Date(),
          }
        },
        { upsert: true }
      );
      console.log('MongoDB: Updated folder for user', userId);
      return;
    } catch (error) {
      console.error('MongoDB update error:', error);
    }
  }
  
  // Fallback to memory
  const existing = memoryStore.get(`tokens_${userId}`) || {};
  memoryStore.set(`tokens_${userId}`, {
    ...existing,
    userId,
    folderId,
    folderName,
    updatedAt: new Date(),
  });
  console.log('Memory: Updated folder for user', userId);
}

// Delete tokens
export async function deleteGoogleTokens(userId: string): Promise<void> {
  // Try MongoDB first
  const conn = await connectToDatabase();
  
  if (conn) {
    try {
      const collection = conn.db.collection<GoogleTokens>('google_tokens');
      await collection.deleteOne({ userId });
      console.log('MongoDB: Deleted tokens for user', userId);
      return;
    } catch (error) {
      console.error('MongoDB delete error:', error);
    }
  }
  
  // Fallback to memory
  memoryStore.delete(`tokens_${userId}`);
  console.log('Memory: Deleted tokens for user', userId);
}
