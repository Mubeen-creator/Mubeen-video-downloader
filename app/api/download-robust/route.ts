import { NextRequest, NextResponse } from 'next/server';
import ytdl from '@distube/ytdl-core';
import youtubedl from 'youtube-dl-exec';
import { spawn } from 'child_process';

export async function POST(request: NextRequest) {
  try {
    const { url, format, type, title } = await request.json();

    if (!url || !format || !type) {
      return NextResponse.json(
        { error: 'URL, format, and type are required' }, 
        { status: 400 }
      );
    }

    console.log('Robust Download: Processing', type, 'format:', JSON.stringify(format, null, 2));

    // Use provided title or get from YouTube as fallback
    let videoTitle = title;
    if (!videoTitle) {
      videoTitle = 'YouTube_Video';
      try {
        const basicInfo = await ytdl.getBasicInfo(url);
        videoTitle = basicInfo.videoDetails.title;
      } catch (error) {
        console.log('Could not get title from ytdl, trying yt-dlp...');
        try {
          const info = await youtubedl(url, {
            dumpSingleJson: true,
            noCheckCertificates: true,
            noWarnings: true
          });
          if (typeof info !== 'string' && info.title) {
            videoTitle = info.title;
          }
        } catch (ytdlpError) {
          console.log('Could not get title from yt-dlp either, using default');
        }
      }
    }

    const sanitizedTitle = videoTitle.replace(/[^\w\s.-]/gi, '').trim().substring(0, 100);
    const qualityTag = format.height ? `_${format.height}p` : '';
    const filename = type === 'video' 
      ? `${sanitizedTitle}${qualityTag}.mp4`
      : `${sanitizedTitle}_audio.m4a`;

    console.log('Generated filename:', filename);
    console.log('Original video title:', videoTitle);
    console.log('Sanitized title:', sanitizedTitle);

    // Method 1: Try yt-dlp first (most reliable for current YouTube)
    try {
      console.log('Attempting yt-dlp download...');
      
      const ytdlpOptions = [
        '--no-check-certificates',
        '--no-warnings',
        '--merge-output-format', 'mp4', // Force MP4 container
        '--remux-video', 'mp4', // Remux to MP4 if needed
        '--add-header', 'referer:youtube.com',
        '--add-header', 'user-agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        '-o', '-', // Output to stdout
      ];

      // Enhanced format selection with ORIGINAL SOURCE QUALITY - NO RE-ENCODING
      if (type === 'video') {
        if (format.itag && typeof format.itag === 'string' && format.itag.includes('best')) {
          // If itag is already a yt-dlp format selector, use it directly
          ytdlpOptions.push('-f', format.itag);
        } else if (format.height && format.height >= 1080) {
          // For high qualities (1080p+), get ORIGINAL source streams ONLY
          const height = format.height;
          const width = format.width || Math.round(height * 16 / 9);
          
          console.log(`🎯 Targeting ${height}p (${width}x${height}) - ORIGINAL SOURCE QUALITY (NOT RE-ENCODED)`);
          
          // CRITICAL: Download NATIVE resolution, avoid upscaled lower qualities
          // Prioritize H.264 video + AAC audio for editing compatibility
          ytdlpOptions.push('-f', 
            `bestvideo[width=${width}][height=${height}][vcodec^=avc1][acodec=none]+bestaudio[acodec^=mp4a]/` +
            `bestvideo[height=${height}][vcodec^=avc1][acodec=none]+bestaudio[acodec^=mp4a]/` +
            `bestvideo[width=${width}][height=${height}][vcodec=h264]+bestaudio[acodec=aac]/` +
            `bestvideo[height=${height}][vcodec=h264]+bestaudio[acodec=aac]/` +
            `bestvideo[height<=${height}][vcodec^=avc1][acodec=none]+bestaudio[acodec^=mp4a]/` +
            `bestvideo[height<=${height}][vcodec=h264]+bestaudio[acodec=aac]/` +
            `bestvideo[height<=${height}]+bestaudio/` +
            `best[height<=${height}]/` +
            `best`
          );
        } else if (format.itag && !isNaN(Number(format.itag))) {
          // If specific ITAG provided, try it with fallbacks
          const targetHeight = format.height || 720;
          ytdlpOptions.push('-f', `${format.itag}/best[height<=${targetHeight}]/best`);
        } else if (format.height) {
          // Use height-based selection with ORIGINAL source priority
          const targetHeight = format.height;
          if (targetHeight >= 1080) {
            console.log(`🎯 Targeting ${targetHeight}p - NATIVE resolution (not upscaled)`);
            ytdlpOptions.push('-f', 
              `bestvideo[height=${targetHeight}][vcodec^=avc1][acodec=none]+bestaudio[acodec^=mp4a]/` +
              `bestvideo[height=${targetHeight}][vcodec=h264]+bestaudio[acodec=aac]/` +
              `bestvideo[height<=${targetHeight}][vcodec^=avc1][acodec=none]+bestaudio[acodec^=mp4a]/` +
              `bestvideo[height<=${targetHeight}]+bestaudio/` +
              `best`
            );
          } else {
            ytdlpOptions.push('-f', `best[height<=${targetHeight}]/best[height<=${Math.max(360, targetHeight - 240)}]/best`);
          }
        } else {
          // Generic best video - get ORIGINAL source quality
          console.log('🎯 Getting BEST ORIGINAL source quality (no re-encoding)');
          ytdlpOptions.push('-f', 
            'bestvideo[vcodec^=avc1][acodec=none]+bestaudio[acodec^=mp4a]/' +
            'bestvideo[vcodec=h264][acodec=none]+bestaudio[acodec^=mp4a]/' +
            'bestvideo[acodec=none]+bestaudio[acodec^=mp4a]/' +
            'bestvideo+bestaudio/' +
            'best[height<=1080]/best/best[height<=720]'
          );
        }
      } else {
        // Audio download - very flexible
        if (format.itag && typeof format.itag === 'string' && format.itag.includes('bestaudio')) {
          ytdlpOptions.push('-f', format.itag);
        } else if (format.itag && !isNaN(Number(format.itag))) {
          ytdlpOptions.push('-f', `${format.itag}/bestaudio/best[acodec!=none]`);
        } else {
          ytdlpOptions.push('-f', 'bestaudio/best[acodec!=none]/best');
        }
      }

      ytdlpOptions.push(url);

      console.log('YT-DLP command:', 'yt-dlp', ytdlpOptions.join(' '));
      console.log('Target quality:', format.height ? `${format.height}p (${format.width || format.height * 16/9}x${format.height})` : 'Best available');

      // Set headers for download - properly encode filename
      const headers = new Headers();
      headers.set('Content-Type', 'application/octet-stream');
      
      // Properly encode filename for Content-Disposition header
      const encodedFilename = encodeURIComponent(filename).replace(/['()]/g, escape);
      headers.set('Content-Disposition', `attachment; filename="${filename}"; filename*=UTF-8''${encodedFilename}`);
      
      // Add quality info header
      if (format.height) {
        headers.set('X-Quality', `${format.height}p`);
        headers.set('X-Resolution', `${format.width || Math.round(format.height * 16/9)}x${format.height}`);
      }

      // Create a readable stream from yt-dlp process
      const readableStream = new ReadableStream({
        start(controller) {
          console.log('Starting yt-dlp process...');
          
          const ytdlpProcess = spawn('yt-dlp', ytdlpOptions, {
            stdio: ['ignore', 'pipe', 'pipe']
          });

          let hasStarted = false;
          let errorOutput = '';

          ytdlpProcess.stdout.on('data', (chunk) => {
            if (!hasStarted) {
              console.log('YT-DLP stream started, first chunk size:', chunk.length);
              hasStarted = true;
            }
            controller.enqueue(chunk);
          });

          ytdlpProcess.stderr.on('data', (chunk) => {
            errorOutput += chunk.toString();
          });

          ytdlpProcess.on('close', (code) => {
            console.log('YT-DLP process finished with code:', code);
            
            if (code === 0) {
              console.log('YT-DLP download completed successfully');
              controller.close();
            } else {
              console.error('YT-DLP process failed:', errorOutput);
              
              // Check if it's a format availability issue
              if (errorOutput.includes('Requested format is not available')) {
                controller.error(new Error(`Format not available. Try a different quality or use automatic format selection.`));
              } else {
                controller.error(new Error(`YT-DLP failed: ${errorOutput}`));
              }
            }
          });

          ytdlpProcess.on('error', (error) => {
            console.error('YT-DLP process error:', error);
            controller.error(error);
          });

          // Timeout after 10 minutes
          const timeout = setTimeout(() => {
            console.log('YT-DLP timeout, killing process');
            ytdlpProcess.kill();
            controller.error(new Error('Download timeout'));
          }, 10 * 60 * 1000);

          ytdlpProcess.on('close', () => {
            clearTimeout(timeout);
          });
        }
      });

      return new NextResponse(readableStream, { headers });

    } catch (ytdlpError) {
      console.log('YT-DLP method failed:', ytdlpError instanceof Error ? ytdlpError.message : 'Unknown');
    }

    // Method 2: Try ytdl-core with enhanced options and quality verification
    try {
      console.log('Attempting ytdl-core download with quality verification...');
      
      if (!ytdl.validateURL(url)) {
        throw new Error('Invalid YouTube URL');
      }

      let stream: any = null;
      
      // Enhanced ytdl-core strategies with EXACT quality matching
      const downloadStrategies = [
        {
          name: 'exact-itag',
          options: format.itag && !isNaN(Number(format.itag)) ? { quality: Number(format.itag) } : null
        },
        {
          name: 'highest-quality',
          options: format.height >= 1080 ? { quality: 'highest' as any, filter: 'videoandaudio' as any } : null
        },
        {
          name: 'height-based',
          options: format.height ? { quality: format.height.toString() } : null
        },
        {
          name: 'specific-itag',
          options: format.itag ? { quality: format.itag } : null
        },
        {
          name: 'no-options',
          options: {}
        }
      ];

      for (const strategy of downloadStrategies) {
        if (!strategy.options) continue;
        
        try {
          console.log(`Trying ytdl-core strategy: ${strategy.name}`);
          stream = ytdl(url, strategy.options);
          
          // Test stream validity
          await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
              reject(new Error('Stream timeout'));
            }, 10000);
            
            stream.once('data', () => {
              clearTimeout(timeout);
              resolve(true);
            });
            
            stream.once('error', (error: any) => {
              clearTimeout(timeout);
              reject(error);
            });
          });
          
          console.log(`✅ ytdl-core strategy ${strategy.name} successful`);
          break;
          
        } catch (error) {
          console.log(`❌ ytdl-core strategy ${strategy.name} failed:`, error instanceof Error ? error.message : 'Unknown');
          stream = null;
          continue;
        }
      }

      if (stream) {
        const headers = new Headers();
        headers.set('Content-Type', 'application/octet-stream');
        headers.set('Content-Disposition', `attachment; filename="${filename}"`);

        const readableStream = new ReadableStream({
          start(controller) {
            stream.on('data', (chunk: any) => {
              controller.enqueue(chunk);
            });
            
            stream.on('end', () => {
              controller.close();
            });
            
            stream.on('error', (error: unknown) => {
              console.error('ytdl-core stream error:', error);
              controller.error(error);
            });
          }
        });

        return new NextResponse(readableStream, { headers });
      }

    } catch (ytdlError) {
      console.log('ytdl-core method failed:', ytdlError instanceof Error ? ytdlError.message : 'Unknown');
    }

    // If all methods fail
    console.error('🚫 All download methods failed');
    
    return NextResponse.json({
      error: 'Unable to download this video',
      details: 'All download methods failed. This video may have restrictions or use unsupported formats.',
      suggestions: [
        'Make sure yt-dlp is installed on your system for best compatibility',
        'Try a different video that is public and not live',
        'Check if the video plays normally in YouTube',
        'Some videos may be region-restricted or have DRM protection',
        'Try using a different format or quality'
      ],
      troubleshooting: {
        ytdlpAvailable: 'Check if yt-dlp is installed: yt-dlp --version',
        videoAccessible: 'Verify the video is public and accessible',
        networkIssues: 'Check your internet connection and firewall settings'
      }
    }, { status: 422 });

  } catch (error) {
    console.error('💥 Robust download error:', error);
    
    return NextResponse.json({
      error: 'Download failed',
      details: error instanceof Error ? error.message : 'Unknown error',
      suggestions: [
        'Try again in a few minutes',
        'Try a different video',
        'Check if the video is public and accessible',
        'Ensure yt-dlp is installed for best compatibility'
      ]
    }, { status: 500 });
  }
}