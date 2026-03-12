import { NextRequest, NextResponse } from 'next/server';
import ytdl from '@distube/ytdl-core';

export async function GET() {
  try {
    // Test with a simple, known working YouTube URL
    const testUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; // Rick Roll - always available
    
    const isValid = ytdl.validateURL(testUrl);
    
    if (!isValid) {
      return NextResponse.json({ 
        status: 'error', 
        message: 'URL validation failed' 
      });
    }

    // Try to get basic info without full extraction
    const info = await ytdl.getBasicInfo(testUrl);
    
    return NextResponse.json({ 
      status: 'success', 
      message: 'ytdl-core is working',
      title: info.videoDetails.title,
      author: info.videoDetails.author.name
    });

  } catch (error) {
    console.error('Test error:', error);
    return NextResponse.json({ 
      status: 'error', 
      message: error instanceof Error ? error.message : 'Unknown error',
      error: error
    }, { status: 500 });
  }
}