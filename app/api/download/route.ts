import { NextRequest, NextResponse } from 'next/server';
import ytdl from '@distube/ytdl-core';

export async function POST(request: NextRequest) {
  try {
    const { url, format, type } = await request.json();

    if (!url || !format || !type) {
      return NextResponse.json(
        { error: 'URL, format, and type are required' }, 
        { status: 400 }
      );
    }

    if (!ytdl.validateURL(url)) {
      return NextResponse.json({ error: 'Invalid YouTube URL' }, { status: 400 });
    }

    const info = await ytdl.getInfo(url);
    const videoDetails = info.videoDetails;

    // Set appropriate headers for file download
    const headers = new Headers();
    headers.set('Content-Type', 'application/octet-stream');
    
    let filename: string;
    let downloadOptions: any;

    if (type === 'video') {
      filename = `${videoDetails.title.replace(/[^\w\s]/gi, '')}.${format.container}`;
      downloadOptions = { quality: format.itag };
    } else if (type === 'audio') {
      filename = `${videoDetails.title.replace(/[^\w\s]/gi, '')}.${format.container}`;
      downloadOptions = { quality: format.itag };
    } else {
      return NextResponse.json({ error: 'Invalid download type' }, { status: 400 });
    }

    // Properly encode filename for Content-Disposition header
    const encodedFilename = encodeURIComponent(filename).replace(/['()]/g, escape);
    headers.set('Content-Disposition', `attachment; filename="${filename}"; filename*=UTF-8''${encodedFilename}`);

    // Create a readable stream
    const stream = ytdl(url, downloadOptions);

    // Convert the Node.js stream to a Web Stream
    const readableStream = new ReadableStream({
      start(controller) {
        stream.on('data', (chunk) => {
          controller.enqueue(chunk);
        });
        
        stream.on('end', () => {
          controller.close();
        });
        
        stream.on('error', (error) => {
          controller.error(error);
        });
      }
    });

    return new NextResponse(readableStream, { headers });

  } catch (error) {
    console.error('Error downloading video:', error);
    return NextResponse.json(
      { error: 'Failed to download video' }, 
      { status: 500 }
    );
  }
}