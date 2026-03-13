import { NextRequest, NextResponse } from 'next/server';
import youtubedl from 'youtube-dl-exec';
import { spawn } from 'child_process';

export async function POST(request: NextRequest) {
  try {
    const { url, format, type } = await request.json();

    if (!url || !format || !type) {
      return NextResponse.json(
        { error: 'URL, format, and type are required' }, 
        { status: 400 }
      );
    }

    console.log('YT-DLP Download: Processing', type, 'format:', JSON.stringify(format, null, 2));

    // Get video info first for filename
    let videoInfo: any;
    try {
      videoInfo = await youtubedl(url, {
        dumpSingleJson: true,
        noCheckCertificates: true,
        noWarnings: true
      });
    } catch (error) {
      console.log('Failed to get video info:', error instanceof Error ? error.message : 'Unknown');
      videoInfo = { title: 'YouTube_Video' };
    }

    // Create filename
    const sanitizedTitle = (videoInfo?.title || 'YouTube_Video')
      .replace(/[^\w\s.-]/gi, '')
      .trim()
      .substring(0, 100); // Limit length
    
    const filename = type === 'video' 
      ? `${sanitizedTitle}.${format.container || 'mp4'}`
      : `${sanitizedTitle}.${format.container || 'm4a'}`;

    console.log('Generated filename:', filename);

    // Build yt-dlp command options
    const ytdlpOptions = [
      '--no-check-certificates',
      '--no-warnings',
      '--prefer-free-formats',
      '--add-header', 'referer:youtube.com',
      '--add-header', 'user-agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      '-o', '-', // Output to stdout
    ];

    // Add format selection
    if (type === 'video') {
      if (format.itag) {
        ytdlpOptions.push('-f', format.itag);
      } else if (format.height) {
        ytdlpOptions.push('-f', `best[height<=${format.height}]`);
      } else {
        ytdlpOptions.push('-f', 'best');
      }
    } else {
      // Audio download
      if (format.itag) {
        ytdlpOptions.push('-f', format.itag);
      } else {
        ytdlpOptions.push('-f', 'bestaudio');
      }
    }

    ytdlpOptions.push(url);

    console.log('YT-DLP command options:', ytdlpOptions.join(' '));

    // Set headers for download with properly encoded filename
    const headers = new Headers();
    headers.set('Content-Type', 'application/octet-stream');
    
    // Properly encode filename for Content-Disposition header
    const encodedFilename = encodeURIComponent(filename).replace(/['()]/g, escape);
    headers.set('Content-Disposition', `attachment; filename="${filename}"; filename*=UTF-8''${encodedFilename}`);

    // Create a readable stream from yt-dlp process
    const readableStream = new ReadableStream({
      start(controller) {
        console.log('Starting yt-dlp process...');
        
        // Spawn yt-dlp process
        const ytdlpProcess = spawn('yt-dlp', ytdlpOptions, {
          stdio: ['ignore', 'pipe', 'pipe']
        });

        let hasStarted = false;
        let errorOutput = '';

        // Handle stdout (video data)
        ytdlpProcess.stdout.on('data', (chunk) => {
          if (!hasStarted) {
            console.log('Stream started, first chunk size:', chunk.length);
            hasStarted = true;
          }
          controller.enqueue(chunk);
        });

        // Handle stderr (error messages)
        ytdlpProcess.stderr.on('data', (chunk) => {
          errorOutput += chunk.toString();
        });

        // Handle process completion
        ytdlpProcess.on('close', (code) => {
          console.log('YT-DLP process finished with code:', code);
          
          if (code === 0) {
            console.log('Download completed successfully');
            controller.close();
          } else {
            console.error('YT-DLP process failed:', errorOutput);
            controller.error(new Error(`Download failed: ${errorOutput}`));
          }
        });

        // Handle process errors
        ytdlpProcess.on('error', (error) => {
          console.error('YT-DLP process error:', error);
          controller.error(error);
        });

        // Timeout after 5 minutes
        const timeout = setTimeout(() => {
          console.log('Download timeout, killing process');
          ytdlpProcess.kill();
          controller.error(new Error('Download timeout'));
        }, 5 * 60 * 1000);

        // Clear timeout when process ends
        ytdlpProcess.on('close', () => {
          clearTimeout(timeout);
        });
      }
    });

    return new NextResponse(readableStream, { headers });

  } catch (error) {
    console.error('YT-DLP download error:', error);
    
    return NextResponse.json({
      error: 'Download failed',
      details: error instanceof Error ? error.message : 'Unknown error',
      suggestions: [
        'Make sure yt-dlp is installed on the system',
        'Try a different video or format',
        'Check if the video is accessible'
      ]
    }, { status: 500 });
  }
}