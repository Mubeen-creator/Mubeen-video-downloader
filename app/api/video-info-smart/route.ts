import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    console.log('Smart API: Trying multiple methods for:', url);

    // Method 1: Try the improved ytdl-core approach
    try {
      console.log('Trying method 1: ytdl-core v3...');
      const response1 = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/video-info-v3`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      });

      if (response1.ok) {
        const data = await response1.json();
        if (data.videoFormats?.length > 0 || data.audioFormats?.length > 0) {
          console.log('Method 1 successful');
          return NextResponse.json({ ...data, method: 'ytdl-core-v3' });
        }
      }
    } catch (error) {
      console.log('Method 1 failed:', error instanceof Error ? error.message : 'Unknown error');
    }

    // Method 2: Try basic ytdl-core with different options
    try {
      console.log('Trying method 2: basic ytdl-core...');
      const response2 = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/video-info`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      });

      if (response2.ok) {
        const data = await response2.json();
        if (data.videoFormats?.length > 0 || data.audioFormats?.length > 0) {
          console.log('Method 2 successful');
          return NextResponse.json({ ...data, method: 'ytdl-core-basic' });
        }
      }
    } catch (error) {
      console.log('Method 2 failed:', error instanceof Error ? error.message : 'Unknown error');
    }

    // Method 3: Try youtube-dl-exec fallback
    try {
      console.log('Trying method 3: youtube-dl-exec fallback...');
      const response3 = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/video-info-fallback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      });

      if (response3.ok) {
        const data = await response3.json();
        if (data.videoFormats?.length > 0 || data.audioFormats?.length > 0) {
          console.log('Method 3 successful');
          return NextResponse.json({ ...data, method: 'youtube-dl-exec' });
        }
      }
    } catch (error) {
      console.log('Method 3 failed:', error instanceof Error ? error.message : 'Unknown error');
    }

    // If all methods fail, return a comprehensive error
    return NextResponse.json(
      { 
        error: 'All extraction methods failed for this video',
        suggestion: 'This video may have download restrictions, be live content, or be in a format that cannot be processed',
        methods_tried: ['ytdl-core-v3', 'ytdl-core-basic', 'youtube-dl-exec'],
        troubleshooting: [
          'Check if the video plays normally in YouTube',
          'Try a different, simpler video',
          'Ensure the video is public and not age-restricted',
          'Wait a few minutes and try again'
        ]
      }, 
      { status: 422 }
    );

  } catch (error) {
    console.error('Smart API error:', error);
    return NextResponse.json(
      { 
        error: 'Smart API failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      }, 
      { status: 500 }
    );
  }
}