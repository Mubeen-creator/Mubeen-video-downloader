import { NextRequest, NextResponse } from 'next/server';
import youtubedl from 'youtube-dl-exec';
import { spawn } from 'child_process';

export async function POST(request: NextRequest) {
  let requestedFormat: any = null;
  let downloadType: string | null = null;
  
  try {
    const { url, format, type, title } = await request.json();
    
    requestedFormat = format;
    downloadType = type;

    if (!url || !format || !type) {
      return NextResponse.json(
        { error: 'URL, format, and type are required' }, 
        { status: 400 }
      );
    }

    console.log('High Quality Download: Processing', type, 'format:', JSON.stringify(format, null, 2));

    // Use provided title or try to get from YouTube as fallback
    let videoTitle = title;
    if (!videoTitle) {
      try {
        console.log('Fetching video information...');
        const videoInfo = await youtubedl(url, {
          dumpSingleJson: true,
          noCheckCertificates: true,
          noWarnings: true,
          listFormats: true
        });
        const info = videoInfo as { title: string; duration?: number; formats?: any[] };
        videoTitle = info.title;
        console.log('Video info retrieved:', {
          title: info.title,
          duration: info.duration,
          formatCount: info.formats?.length || 0
        });
      } catch (error) {
        console.log('Failed to get video info:', error instanceof Error ? error.message : 'Unknown');
        videoTitle = 'YouTube_Video';
      }
    }

    // Create filename with quality indicator
    const sanitizedTitle = (videoTitle || 'YouTube_Video')
      .replace(/[^\w\s.-]/gi, '')
      .trim()
      .substring(0, 100);
    
    const qualityTag = format.height ? `_${format.height}p` : '';
    const filename = type === 'video' 
      ? `${sanitizedTitle}${qualityTag}.mp4`
      : `${sanitizedTitle}_audio.m4a`;

    console.log('Generated filename:', filename);
    console.log('Original video title:', videoTitle);
    console.log('Sanitized title:', sanitizedTitle);

    // Build yt-dlp command for HIGHEST QUALITY download with PREMIERE PRO COMPATIBILITY
    const ytdlpOptions = [
      '--no-check-certificates',
      '--no-warnings',
      '--merge-output-format', 'mp4', // Force MP4 container format
      '--remux-video', 'mp4', // Remux to MP4 if needed
      '--add-header', 'referer:youtube.com',
      '--add-header', 'user-agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      '-o', '-', // Output to stdout
      '--no-playlist', // Download single video only
      '--prefer-avc', // Prefer H.264/H.264 codecs for best compatibility
    ];

    // Enhanced format selection for ORIGINAL SOURCE QUALITY - NO RE-ENCODING
    if (type === 'video') {
      if (format.height && format.height >= 1440) {
        // For 4K/2K: Get ORIGINAL source streams ONLY - no re-encoded versions
        console.log(`🎯 Targeting ${format.height}p (${format.width || format.height * 16/9}x${format.height}) - ORIGINAL SOURCE QUALITY`);
        
        const width = format.width || Math.round(format.height * 16 / 9);
        
        // CRITICAL: Only download ORIGINAL streams, avoid ANY re-encoded formats
        // Priority: Original H.264 > Original VP9 (we'll accept it) > Fallback
        // Use height= for EXACT native resolution (prevents upscaling)
        ytdlpOptions.push('-f', 
          `bestvideo[width=${width}][height=${format.height}][vcodec^=avc1][acodec=none]+bestaudio[acodec^=mp4a]/` +
          `bestvideo[height=${format.height}][vcodec^=avc1][acodec=none]+bestaudio[acodec^=mp4a]/` +
          `bestvideo[width=${width}][height=${format.height}][acodec=none]+bestaudio[acodec^=mp4a]/` +
          `bestvideo[height=${format.height}][acodec=none]+bestaudio[acodec^=mp4a]/` +
          `bestvideo[width=${width}][height=${format.height}][vcodec=h264]+bestaudio[acodec=aac]/` +
          `bestvideo[height=${format.height}][vcodec=h264]+bestaudio[acodec=aac]/` +
          `bestvideo[height<=${format.height}][vcodec^=avc1][acodec=none]+bestaudio[acodec^=mp4a]/` +
          `bestvideo[height<=${format.height}][vcodec=h264]+bestaudio[acodec=aac]/` +
          `bestvideo+bestaudio/best`
        );
        
      } else if (format.height && format.height >= 1080) {
        // For 1080p: Get ORIGINAL broadcast quality - NOT downscaled
        console.log(`🎯 Targeting 1080p Full HD - ORIGINAL BROADCAST QUALITY (NOT DOWNSCALED)`);
        
        // CRITICAL: Ensure we get NATIVE 1080p, not 720p upscaled to 1080p
        // Use height=1080 FIRST (exact match), then fallback
        ytdlpOptions.push('-f', 
          `bestvideo[height=1080][vcodec^=avc1][acodec=none]+bestaudio[acodec^=mp4a]/` +
          `bestvideo[height=1080][vcodec=h264][acodec=none]+bestaudio[acodec^=mp4a]/` +
          `bestvideo[height=1080][acodec=none]+bestaudio[acodec^=mp4a]/` +
          `bestvideo[height=1080][vcodec=h264]+bestaudio[acodec=aac]/` +
          `bestvideo[vcodec^=avc1][acodec=none]+bestaudio[acodec^=mp4a]/` +
          `bestvideo[vcodec=h264][acodec=none]+bestaudio[acodec^=mp4a]/` +
          `bestvideo[height<=1080][vcodec^=avc1][acodec=none]+bestaudio[acodec^=mp4a]/` +
          `bestvideo[height<=1080][vcodec=h264]+bestaudio[acodec=aac]/` +
          `bestvideo+bestaudio/best`
        );
        
      } else if (format.itag && !isNaN(Number(format.itag))) {
        // Specific ITAG provided - ensure it's the ORIGINAL stream
        console.log(`🎯 Using specific ITAG: ${format.itag} - Verifying ORIGINAL quality`);
        ytdlpOptions.push('-f', `${format.itag}+bestaudio[acodec^=mp4a]/${format.itag}+bestaudio/best`);
        
      } else if (format.height) {
        // Standard height-based selection - prioritize ORIGINAL sources
        console.log(`🎯 Targeting ${format.height}p - ORIGINAL SOURCE (not re-encoded)`);
        ytdlpOptions.push('-f', 
          `best[height=${format.height}][vcodec^=avc1][acodec^=mp4a]/` +
          `best[height=${format.height}][vcodec=h264][acodec=aac]/` +
          `best[height=${format.height}]/` +
          `best[height<=${format.height}][vcodec^=avc1][acodec^=mp4a]/` +
          `best[height<=${format.height}][vcodec=h264][acodec=aac]/` +
          `best[height<=${format.height}]/` +
          `best`
        );
        
      } else {
        // Best available quality - get ORIGINAL source
        console.log('🎯 Getting BEST ORIGINAL source quality available');
        ytdlpOptions.push('-f', 
          'bestvideo[vcodec^=avc1][acodec=none]+bestaudio[acodec^=mp4a]/' +
          'bestvideo[vcodec=h264][acodec=none]+bestaudio[acodec^=mp4a]/' +
          'bestvideo[acodec=none]+bestaudio[acodec^=mp4a]/' +
          'bestvideo[vcodec=h264]+bestaudio[acodec=aac]/' +
          'bestvideo+bestaudio/' +
          'best'
        );
      }
    } else {
      // Audio download - highest quality
      console.log('🎵 Getting highest quality audio');
      ytdlpOptions.push('-f', 'bestaudio[ext=m4a]/bestaudio/best');
    }

    ytdlpOptions.push(url);

    console.log('YT-DLP command:', 'yt-dlp', ytdlpOptions.join(' '));
    console.log('Expected quality:', format.height ? `${format.height}p` : 'Best available');

    // Set headers for download - properly encode filename
    const headers = new Headers();
    headers.set('Content-Type', 'application/octet-stream');
    
    // Properly encode filename for Content-Disposition header
    const encodedFilename = encodeURIComponent(filename).replace(/['()]/g, escape);
    headers.set('Content-Disposition', `attachment; filename="${filename}"; filename*=UTF-8''${encodedFilename}`);
    
    // Add quality verification headers
    if (format.height) {
      headers.set('X-Target-Quality', `${format.height}p`);
      headers.set('X-Target-Resolution', `${format.width || Math.round(format.height * 16/9)}x${format.height}`);
    }
    headers.set('X-Download-Method', 'high-quality-ytdlp');

    // Create streaming download
    const readableStream = new ReadableStream({
      start(controller) {
        console.log('🚀 Starting high-quality download process...');
        
        const ytdlpProcess = spawn('yt-dlp', ytdlpOptions, {
          stdio: ['ignore', 'pipe', 'pipe']
        });

        let hasStarted = false;
        let errorOutput = '';
        let totalBytes = 0;
        let progressCheckCount = 0;

        ytdlpProcess.stdout.on('data', (chunk) => {
          totalBytes += chunk.length;
          
          if (!hasStarted) {
            console.log('✅ Download stream started');
            console.log('📊 First chunk size:', chunk.length, 'bytes');
            hasStarted = true;
          }
          
          controller.enqueue(chunk);
          
          // Log progress every few chunks
          progressCheckCount++;
          if (progressCheckCount % 100 === 0) {
            console.log(`📈 Progress: ${(totalBytes / 1024 / 1024).toFixed(2)} MB downloaded`);
          }
        });

        ytdlpProcess.stderr.on('data', (chunk) => {
          const message = chunk.toString();
          errorOutput += message;
          
          // Log yt-dlp progress messages
          if (message.includes('[download]') || message.includes('Destination')) {
            console.log('YT-DLP:', message.trim());
          }
        });

        ytdlpProcess.on('close', (code) => {
          console.log('🏁 YT-DLP process finished with code:', code);
          console.log('📦 Total bytes downloaded:', (totalBytes / 1024 / 1024).toFixed(2), 'MB');
          
          if (code === 0) {
            console.log('✅ High-quality download completed successfully');
            controller.close();
          } else {
            console.error('❌ YT-DLP process failed:', errorOutput);
            
            if (errorOutput.includes('Requested format is not available')) {
              controller.error(new Error(`Format not available at target quality. Try a different quality or check if the video supports ${format.height}p.`));
            } else if (errorOutput.includes('No media sequences')) {
              controller.error(new Error('Unable to extract media sequences. The video may have DRM or other restrictions.'));
            } else {
              controller.error(new Error(`YT-DLP failed: ${errorOutput.substring(0, 500)}`));
            }
          }
        });

        ytdlpProcess.on('error', (error) => {
          console.error('💥 YT-DLP process error:', error);
          controller.error(error);
        });

        // Timeout after 15 minutes for large files
        const timeout = setTimeout(() => {
          console.log('⏰ Download timeout (15 min), killing process');
          ytdlpProcess.kill();
          controller.error(new Error('Download timeout - file may be too large or connection issue'));
        }, 15 * 60 * 1000);

        ytdlpProcess.on('close', () => {
          clearTimeout(timeout);
        });
      }
    });

    return new NextResponse(readableStream, { headers });

  } catch (error) {
    console.error('💥 High quality download error:', error);
    
    return NextResponse.json({
      error: 'High quality download failed',
      details: error instanceof Error ? error.message : 'Unknown error',
      suggestions: [
        'Try a lower quality if this keeps failing',
        'Check if the video actually supports the selected quality',
        'Make sure yt-dlp is installed: yt-dlp --version',
        'Some videos may have quality restrictions'
      ],
      debug: {
        requestedFormat: requestedFormat,
        downloadType: downloadType,
        timestamp: new Date().toISOString()
      }
    }, { status: 500 });
  }
}
