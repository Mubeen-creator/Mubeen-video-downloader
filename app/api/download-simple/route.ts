import { NextRequest, NextResponse } from 'next/server';
import ytdl from '@distube/ytdl-core';

export async function POST(request: NextRequest) {
  try {
    const { url, type, quality } = await request.json();

    if (!url) {
      return NextResponse.json(
        { error: 'URL is required' }, 
        { status: 400 }
      );
    }

    if (!ytdl.validateURL(url)) {
      return NextResponse.json({ error: 'Invalid YouTube URL' }, { status: 400 });
    }

    console.log('Simple download: Processing', type || 'video', 'quality:', quality || 'default');

    // Get basic info for filename
    let videoTitle = 'YouTube_Video';
    try {
      const basicInfo = await ytdl.getBasicInfo(url);
      videoTitle = basicInfo.videoDetails.title.replace(/[^\w\s.-]/gi, '').trim() || 'YouTube_Video';
    } catch (error) {
      console.log('Could not get video title, using default');
    }

    // Determine download options based on type and quality
    let downloadOptions: any = {};
    let filename: string;

    if (type === 'audio') {
      downloadOptions = {
        filter: 'audioonly',
        quality: 'highestaudio'
      };
      filename = `${videoTitle}_audio.mp3`;
    } else {
      // Video download - try different quality options
      const qualityOptions: { [key: string]: any } = {
        '1080p': { quality: 'highest', filter: 'audioandvideo' },
        '720p': { quality: 'highestvideo', filter: 'audioandvideo' },
        '480p': { quality: 'highestvideo', filter: 'audioandvideo' },
        '360p': { quality: 'highestvideo', filter: 'audioandvideo' },
        'default': { quality: 'highest' }
      };
      
      downloadOptions = qualityOptions[quality] || qualityOptions['default'];
      filename = `${videoTitle}_${quality || 'video'}.mp4`;
    }

    console.log('Download options:', downloadOptions);

    // Set headers with properly encoded filename
    const headers = new Headers();
    headers.set('Content-Type', 'application/octet-stream');
    
    // Properly encode filename for Content-Disposition header
    const encodedFilename = encodeURIComponent(filename).replace(/['()]/g, escape);
    headers.set('Content-Disposition', `attachment; filename="${filename}"; filename*=UTF-8''${encodedFilename}`);

    // Create stream with error handling
    let stream;
    try {
      stream = ytdl(url, downloadOptions);
    } catch (error) {
      console.error('Failed to create stream with options, trying basic approach');
      // Fallback to most basic approach
      stream = ytdl(url, { quality: 'highest' });
    }

    // Convert to Web Stream with better error handling
    const readableStream = new ReadableStream({
      start(controller) {
        let hasStarted = false;
        
        stream.on('data', (chunk: any) => {
          hasStarted = true;
          try {
            controller.enqueue(chunk);
          } catch (error) {
            console.error('Error enqueueing chunk:', error);
          }
        });
        
        stream.on('end', () => {
          try {
            controller.close();
          } catch (error) {
            console.error('Error closing stream:', error);
          }
        });
        
        stream.on('error', (error: any) => {
          console.error('Stream error:', error);
          if (!hasStarted) {
            controller.error(new Error('Failed to start download. This video may not be available for download.'));
          } else {
            controller.error(error);
          }
        });

        // Timeout if no data received within 30 seconds
        const timeout = setTimeout(() => {
          if (!hasStarted) {
            controller.error(new Error('Download timeout. The video may not be available.'));
          }
        }, 30000);

        stream.once('data', () => {
          clearTimeout(timeout);
        });
      }
    });

    return new NextResponse(readableStream, { headers });

  } catch (error) {
    console.error('Simple download error:', error);
    
    if (error instanceof Error) {
      if (error.message.includes('Video unavailable')) {
        return NextResponse.json(
          { error: 'Video is unavailable, private, or deleted' }, 
          { status: 404 }
        );
      }
      
      if (error.message.includes('formats') || error.message.includes('playable')) {
        return NextResponse.json(
          { 
            error: 'This video cannot be downloaded',
            details: 'The video may have download restrictions or be live content'
          }, 
          { status: 422 }
        );
      }
    }
    
    return NextResponse.json(
      { 
        error: 'Download failed',
        details: error instanceof Error ? error.message : 'Unknown error',
        suggestion: 'Try a different video or check if the video is publicly available'
      }, 
      { status: 500 }
    );
  }
}