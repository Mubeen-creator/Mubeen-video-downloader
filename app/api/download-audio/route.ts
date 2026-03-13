import { NextRequest, NextResponse } from 'next/server';
import ytdl from '@distube/ytdl-core';
import ffmpeg from 'fluent-ffmpeg';
import { Readable } from 'stream';

export async function POST(request: NextRequest) {
  try {
    const { url, quality = 'highestaudio' } = await request.json();

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    if (!ytdl.validateURL(url)) {
      return NextResponse.json({ error: 'Invalid YouTube URL' }, { status: 400 });
    }

    const info = await ytdl.getInfo(url);
    const videoDetails = info.videoDetails;

    // Set headers for MP3 download with properly encoded filename
    const headers = new Headers();
    headers.set('Content-Type', 'audio/mpeg');
    const filename = `${videoDetails.title.replace(/[^\w\s]/gi, '')}.mp3`;
    
    // Properly encode filename for Content-Disposition header
    const encodedFilename = encodeURIComponent(filename).replace(/['()]/g, escape);
    headers.set('Content-Disposition', `attachment; filename="${filename}"; filename*=UTF-8''${encodedFilename}`);

    // Create audio stream
    const audioStream = ytdl(url, {
      quality: quality,
      filter: 'audioonly'
    });

    // Convert to MP3 using ffmpeg
    const readableStream = new ReadableStream({
      start(controller) {
        const ffmpegProcess = ffmpeg(audioStream)
          .audioBitrate(128)
          .format('mp3')
          .on('error', (error) => {
            console.error('FFmpeg error:', error);
            controller.error(error);
          });

        // Pipe the output
        const outputStream = ffmpegProcess.pipe();
        
        outputStream.on('data', (chunk) => {
          controller.enqueue(chunk);
        });
        
        outputStream.on('end', () => {
          controller.close();
        });
        
        outputStream.on('error', (error) => {
          controller.error(error);
        });
      }
    });

    return new NextResponse(readableStream, { headers });

  } catch (error) {
    console.error('Error downloading audio:', error);
    return NextResponse.json(
      { error: 'Failed to download audio' }, 
      { status: 500 }
    );
  }
}