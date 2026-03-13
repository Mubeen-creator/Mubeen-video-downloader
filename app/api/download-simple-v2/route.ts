import { NextRequest, NextResponse } from 'next/server';
import ytdl from '@distube/ytdl-core';

export async function POST(request: NextRequest) {
  try {
    const { url, type = 'video' } = await request.json();

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    if (!ytdl.validateURL(url)) {
      return NextResponse.json({ error: 'Invalid YouTube URL' }, { status: 400 });
    }

    console.log('Simple download v2:', type, 'from', url);

    // Get basic info for filename
    let videoDetails;
    try {
      const basicInfo = await ytdl.getBasicInfo(url);
      videoDetails = basicInfo.videoDetails;
    } catch (error) {
      console.log('Failed to get basic info:', error instanceof Error ? error.message : 'Unknown');
      videoDetails = { title: 'YouTube_Video' };
    }

    // Create filename
    const sanitizedTitle = videoDetails.title.replace(/[^\w\s.-]/gi, '').trim() || 'YouTube_Video';
    const filename = type === 'video' 
      ? `${sanitizedTitle}.mp4`
      : `${sanitizedTitle}.m4a`;

    // Use the simplest possible approach
    let stream: any = null;
    try {
      if (type === 'audio') {
        console.log('Creating audio stream...');
        stream = ytdl(url, { 
          filter: 'audioonly',
          quality: 'lowestaudio'
        });
      } else {
        console.log('Creating video stream...');
        stream = ytdl(url, { 
          quality: 'lowest'
        });
      }

      // Test stream validity with a shorter timeout
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Stream initialization timeout'));
        }, 8000);
        
        stream.once('data', () => {
          clearTimeout(timeout);
          resolve(true);
        });
        
        stream.once('error', (error: any) => {
          clearTimeout(timeout);
          reject(error);
        });
      });

      console.log('Stream created successfully');

    } catch (error) {
      console.error('Stream creation failed:', error instanceof Error ? error.message : 'Unknown');
      
      return NextResponse.json({
        error: 'Unable to create download stream',
        details: error instanceof Error ? error.message : 'Unknown error',
        suggestions: [
          'Try a different video',
          'Check if the video is public and not live',
          'Some videos may have download restrictions'
        ]
      }, { status: 422 });
    }

    // Set headers for download with properly encoded filename
    const headers = new Headers();
    headers.set('Content-Type', 'application/octet-stream');
    
    // Properly encode filename for Content-Disposition header
    const encodedFilename = encodeURIComponent(filename).replace(/['()]/g, escape);
    headers.set('Content-Disposition', `attachment; filename="${filename}"; filename*=UTF-8''${encodedFilename}`);

    // Convert to web stream
    const readableStream = new ReadableStream({
      start(controller) {
        stream.on('data', (chunk: any) => {
          controller.enqueue(chunk);
        });
        
        stream.on('end', () => {
          controller.close();
        });
        
        stream.on('error', (error: any) => {
          console.error('Stream error:', error);
          controller.error(error);
        });
      }
    });

    return new NextResponse(readableStream, { headers });

  } catch (error) {
    console.error('Simple download v2 error:', error);
    
    return NextResponse.json({
      error: 'Download failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}