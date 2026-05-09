import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { createGoogleDoc, createGoogleSheet, createGoogleSlides } from '@/lib/google/drive';

/**
 * Export Artifact to Google
 *
 * This endpoint exports artifacts to Google Drive/Docs/Sheets/Slides.
 * Uses Clerk's Google OAuth connection for authentication.
 */

export async function POST(request: NextRequest) {
  try {
    let userId: string | null = null;
    try {
      const authResult = await auth();
      userId = authResult.userId;
    } catch {
      userId = null;
    }
    
    if (!userId) {
      return NextResponse.json({
        success: false,
        fallback: 'download',
        message: 'Google export needs a connected Google account. Preview and download still work without sign-in.',
      });
    }

    const { artifactId, artifactType, content, title } = await request.json();

    if (!artifactId || !artifactType) {
      return NextResponse.json(
        { error: 'Artifact ID and type are required' },
        { status: 400 }
      );
    }

    let result: { success: boolean; id?: string; webViewLink?: string; error?: string };

    switch (artifactType) {
      case 'slides': {
        const slides = content?.slides || [];
        result = await createGoogleSlides(userId, title || 'Presentation', slides);
        break;
      }

      case 'sheet': {
        const sheets = content?.sheets || [];
        result = await createGoogleSheet(userId, title || 'Spreadsheet', sheets);
        break;
      }

      case 'doc': {
        const docContent = content?.body || content?.text || content?.markdown || JSON.stringify(content, null, 2);
        result = await createGoogleDoc(userId, title || 'Document', docContent);
        break;
      }

      case 'table': {
        // Convert table to sheet format
        const tableData = [
          content?.headers || [],
          ...(content?.rows || []),
        ];
        result = await createGoogleSheet(userId, title || 'Table Data', [{ name: 'Data', data: tableData }]);
        break;
      }

      case 'email': {
        // For emails, create a Gmail draft link
        const to = encodeURIComponent(content?.to || '');
        const subject = encodeURIComponent(content?.subject || '');
        const body = encodeURIComponent(content?.body || '');
        
        return NextResponse.json({
          success: true,
          googleUrl: `https://mail.google.com/mail/?view=cm&to=${to}&su=${subject}&body=${body}`,
          message: 'Gmail compose link created',
          note: 'Opening Gmail to compose email',
        });
      }

      default:
        return NextResponse.json(
          { error: `Export not supported for type: ${artifactType}` },
          { status: 400 }
        );
    }

    if (!result.success) {
      // If Google auth failed, provide a helpful response with download option
      return NextResponse.json({
        success: false,
        error: result.error,
        fallback: 'download',
        message: result.error || 'Google export failed. Please download the file instead.',
      }, { status: 200 }); // Return 200 so UI can handle gracefully
    }

    return NextResponse.json({
      success: true,
      googleUrl: result.webViewLink,
      googleId: result.id,
      message: `Exported to Google ${artifactType}`,
    });
  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json(
      { error: 'Failed to export artifact' },
      { status: 500 }
    );
  }
}
