import { NextRequest, NextResponse } from 'next/server';
import InstagramService from '../../../../services/instagram';
import { adminOnlyResponse } from '../../../../lib/adminApiGuard';

export async function GET(request: NextRequest) {
  const denied = await adminOnlyResponse();
  if (denied) return denied;

  try {
    const instagramService = InstagramService.getInstance();
    const hasCredentials = instagramService.hasCredentials();

    return NextResponse.json({
      success: true,
      hasCredentials,
      message: hasCredentials 
        ? 'Credenciales de Instagram encontradas' 
        : 'No hay credenciales de Instagram configuradas'
    });

  } catch (error) {
    console.error('Error checking Instagram credentials:', error);
    return NextResponse.json(
      { 
        success: false,
        hasCredentials: false,
        error: 'Error checking Instagram credentials' 
      },
      { status: 500 }
    );
  }
} 