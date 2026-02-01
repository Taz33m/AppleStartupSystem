/**
 * Google Drive API Integration
 * Uses stored OAuth tokens from our database
 */

import { getGoogleTokens } from '@/lib/supabase/google-tokens';

const GOOGLE_API_BASE = 'https://www.googleapis.com';

interface FileResult {
  success: boolean;
  id?: string;
  webViewLink?: string;
  error?: string;
}

// Helper to get valid access token
async function getValidAccessToken(userId: string): Promise<string | null> {
  const tokens = await getGoogleTokens(userId);
  
  if (!tokens) {
    console.log('[GoogleDrive] No tokens found for user:', userId);
    return null;
  }
  
  // Check if expired (with 5 minute buffer)
  if (Date.now() > (tokens.expires_at - 5 * 60 * 1000)) {
    console.log('[GoogleDrive] Token expired for user:', userId);
    return null;
  }
  
  return tokens.access_token;
}

// Create a Google Doc
export async function createGoogleDoc(
  userId: string,
  title: string,
  content: string
): Promise<FileResult> {
  try {
    const accessToken = await getValidAccessToken(userId);
    
    if (!accessToken) {
      return {
        success: false,
        error: 'Google Drive not connected. Please connect your Google account.',
      };
    }

    // Create the document
    const createResponse = await fetch(`${GOOGLE_API_BASE}/drive/v3/files`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: title,
        mimeType: 'application/vnd.google-apps.document',
      }),
    });

    if (!createResponse.ok) {
      const error = await createResponse.json();
      return { success: false, error: error.error?.message || 'Failed to create document' };
    }

    const file = await createResponse.json();

    // Update document content
    await fetch(`${GOOGLE_API_BASE}/docs/v1/documents/${file.id}:batchUpdate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [{
          insertText: {
            location: { index: 1 },
            text: content,
          },
        }],
      }),
    });

    return {
      success: true,
      id: file.id,
      webViewLink: `https://docs.google.com/document/d/${file.id}/edit`,
    };
  } catch (error: any) {
    console.error('Create Google Doc error:', error);
    return { success: false, error: 'Failed to create Google Doc' };
  }
}

// Create a Google Sheet
export async function createGoogleSheet(
  userId: string,
  title: string,
  sheets: Array<{ name: string; data: (string | number | null)[][] }>
): Promise<FileResult> {
  try {
    const accessToken = await getValidAccessToken(userId);
    
    if (!accessToken) {
      return {
        success: false,
        error: 'Google account not connected.',
      };
    }

    const createResponse = await fetch(`${GOOGLE_API_BASE}/sheets/v4/spreadsheets`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: { title },
        sheets: sheets.map((sheet, index) => ({
          properties: {
            title: sheet.name || `Sheet${index + 1}`,
          },
        })),
      }),
    });

    if (!createResponse.ok) {
      const error = await createResponse.json();
      return { success: false, error: error.error?.message || 'Failed to create spreadsheet' };
    }

    const spreadsheet = await createResponse.json();

    // Populate data
    for (let i = 0; i < sheets.length; i++) {
      const sheet = sheets[i];
      if (sheet.data.length === 0) continue;

      const range = `'${sheet.name || `Sheet${i + 1}`}'!A1:${columnToLetter(sheet.data[0].length)}${sheet.data.length}`;
      
      await fetch(`${GOOGLE_API_BASE}/sheets/v4/spreadsheets/${spreadsheet.spreadsheetId}/values/${range}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: sheet.data }),
      });
    }

    return {
      success: true,
      id: spreadsheet.spreadsheetId,
      webViewLink: `https://docs.google.com/spreadsheets/d/${spreadsheet.spreadsheetId}/edit`,
    };
  } catch (error: any) {
    console.error('Create Google Sheet error:', error);
    return { success: false, error: 'Failed to create Google Sheet' };
  }
}

// Create a Google Slides presentation
export async function createGoogleSlides(
  userId: string,
  title: string,
  slides: Array<{ title: string; subtitle?: string; bullets?: string[] }>
): Promise<FileResult> {
  try {
    const accessToken = await getValidAccessToken(userId);
    
    if (!accessToken) {
      return {
        success: false,
        error: 'Google account not connected.',
      };
    }

    const createResponse = await fetch(`${GOOGLE_API_BASE}/slides/v1/presentations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title }),
    });

    if (!createResponse.ok) {
      const error = await createResponse.json();
      return { success: false, error: error.error?.message || 'Failed to create presentation' };
    }

    const presentation = await createResponse.json();
    
    return {
      success: true,
      id: presentation.presentationId,
      webViewLink: `https://docs.google.com/presentation/d/${presentation.presentationId}/edit`,
    };
  } catch (error: any) {
    console.error('Create Google Slides error:', error);
    return { success: false, error: 'Failed to create Google Slides' };
  }
}

function columnToLetter(col: number): string {
  let letter = '';
  while (col > 0) {
    const temp = (col - 1) % 26;
    letter = String.fromCharCode(temp + 65) + letter;
    col = Math.floor((col - temp) / 26);
  }
  return letter || 'A';
}
