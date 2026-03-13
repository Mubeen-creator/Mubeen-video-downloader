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

    console.log('Enhanced download: Processing', type, 'format:', JSON.stringify(format, null, 2));

    // Try multiple approaches to get the video info and stream
    let stream: any = null;
    let videoDetails: any;
    let filename: string;

    // First try to get basic info for filename
    try {
      console.log('Getting basic info for filename...');
      const basicInfo = await ytdl.getBasicInfo(url);
      videoDetails = basicInfo.videoDetails;
      console.log('Basic info success:', {
        title: videoDetails.title,
        duration: videoDetails.lengthSeconds,
        isLive: videoDetails.isLiveContent,
        isPrivate: videoDetails.isPrivate
      });
    } catch (error) {
      console.log('Failed to get basic info:', error instanceof Error ? error.message : 'Unknown');
      console.log('Using fallback title');
      videoDetails = { title: 'YouTube_Video' };
    }

    // Create filename
    const sanitizedTitle = videoDetails.title.replace(/[^\w\s.-]/gi, '').trim() || 'YouTube_Video';
    
    if (type === 'video') {
      filename = `${sanitizedTitle}_${format.quality || 'video'}.${format.container || 'mp4'}`;
    } else {
      filename = `${sanitizedTitle}_audio.${format.container || 'mp3'}`;
    }

    // First, get actual available formats to verify what we can download
    let availableFormats: any[] = [];
    let formatError: Error | null = null;
    
    try {
      console.log('Attempting to get format information...');
      const info = await ytdl.getInfo(url);
      availableFormats = info.formats || [];
      console.log('Format info success:', {
        totalFormats: availableFormats.length,
        videoFormats: availableFormats.filter(f => f.hasVideo).length,
        audioFormats: availableFormats.filter(f => f.hasAudio && !f.hasVideo).length,
        combinedFormats: availableFormats.filter(f => f.hasVideo && f.hasAudio).length
      });
      
      // Log some sample formats for debugging
      if (availableFormats.length > 0) {
        console.log('Sample formats:', availableFormats.slice(0, 3).map(f => ({
          itag: f.itag,
          quality: f.qualityLabel,
          container: f.container,
          hasVideo: f.hasVideo,
          hasAudio: f.hasAudio,
          hasUrl: !!f.url
        })));
      }
    } catch (error) {
      formatError = error instanceof Error ? error : new Error('Unknown format error');
      console.log('Could not get format info:', error instanceof Error ? error.message : 'Unknown');
      console.log('Error details:', {
        name: error instanceof Error ? error.name : 'Unknown',
        message: error instanceof Error ? error.message : 'Unknown',
        stack: error instanceof Error ? error.stack?.split('\n').slice(0, 3) : 'Unknown'
      });
    }

    // Try different download approaches based on actual available formats
    const downloadMethods = [];

    console.log('Building download methods...');

    // Method 1: If we have the exact itag, try it
    if (format.itag && availableFormats.some((f: any) => f.itag === format.itag)) {
      downloadMethods.push({
        name: `itag-${format.itag}`,
        method: () => {
          console.log('Trying download with verified itag:', format.itag);
          return ytdl(url, { quality: format.itag });
        }
      });
    }

    // Method 2: Try with quality-based selection for video
    if (type === 'video') {
      downloadMethods.push(
        {
          name: 'video-best-combined',
          method: () => {
            console.log('Trying download with best video+audio');
            return ytdl(url, { 
              filter: 'audioandvideo',
              quality: 'highest'
            });
          }
        },
        {
          name: 'video-any-combined',
          method: () => {
            console.log('Trying download with any video format');
            return ytdl(url, { 
              filter: 'videoandaudio',
              quality: 'lowest'
            });
          }
        },
        {
          name: 'video-only-highest',
          method: () => {
            console.log('Trying download with video only (highest)');
            return ytdl(url, { 
              filter: 'videoonly',
              quality: 'highest'
            });
          }
        }
      );
    }

    // Method 3: Try with audio-only for audio downloads
    if (type === 'audio') {
      downloadMethods.push(
        {
          name: 'audio-best',
          method: () => {
            console.log('Trying download with best audio');
            return ytdl(url, { 
              filter: 'audioonly',
              quality: 'highestaudio'
            });
          }
        },
        {
          name: 'audio-any',
          method: () => {
            console.log('Trying download with any audio');
            return ytdl(url, { 
              filter: 'audio',
              quality: 'lowestaudio'
            });
          }
        }
      );
    }

    // Method 4: Generic fallbacks
    downloadMethods.push(
      {
        name: 'generic-highest',
        method: () => {
          console.log('Trying download with highest quality');
          return ytdl(url, { quality: 'highest' });
        }
      },
      {
        name: 'generic-lowest',
        method: () => {
          console.log('Trying download with lowest quality');
          return ytdl(url, { quality: 'lowest' });
        }
      },
      {
        name: 'no-options',
        method: () => {
          console.log('Trying download with no options');
          return ytdl(url);
        }
      }
    );

    console.log('Will try', downloadMethods.length, 'download methods:', downloadMethods.map(m => m.name));

    let downloadError: Error | null = null;
    let methodIndex = 0;
    
    for (const downloadMethod of downloadMethods) {
      methodIndex++;
      try {
        console.log(`\n--- Attempt ${methodIndex}/${downloadMethods.length}: ${downloadMethod.name} ---`);
        stream = downloadMethod.method();
        
        // Test if the stream is valid by waiting for the first data chunk
        console.log('Testing stream validity...');
        await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => {
            reject(new Error('Stream timeout after 8 seconds'));
          }, 8000); // 8 second timeout
          
          let dataReceived = false;
          
          stream.once('data', (chunk: any) => {
            clearTimeout(timeout);
            dataReceived = true;
            console.log('Stream data received, chunk size:', chunk.length);
            resolve(true);
          });
          
          stream.once('error', (error: any) => {
            clearTimeout(timeout);
            console.log('Stream error:', error.message);
            reject(error);
          });
          
          stream.once('end', () => {
            clearTimeout(timeout);
            if (!dataReceived) {
              reject(new Error('Stream ended without data'));
            }
          });
        });
        
        console.log(`✅ Stream created successfully with method: ${downloadMethod.name}`);
        break;
        
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown';
        console.log(`❌ Download method ${downloadMethod.name} failed:`, errorMsg);
        downloadError = error instanceof Error ? error : new Error('Unknown download error');
        stream = null;
        continue;
      }
    }

    if (!stream) {
      console.error('\n🚫 All download methods failed');
      console.error('Format error details:', formatError instanceof Error ? formatError.message : 'None');
      console.error('Last download error:', downloadError instanceof Error ? downloadError.message : 'None');
      console.error('Available formats count:', availableFormats.length);
      
      // Provide detailed error information
      const errorDetails = {
        formatInfoError: formatError instanceof Error ? formatError.message : null,
        lastDownloadError: downloadError instanceof Error ? downloadError.message : null,
        availableFormatsCount: availableFormats.length,
        requestedFormat: format,
        videoDetails: {
          title: videoDetails.title,
          isLive: videoDetails.isLiveContent,
          isPrivate: videoDetails.isPrivate
        }
      };
      
      console.error('Complete error context:', JSON.stringify(errorDetails, null, 2));
      
      // Return a helpful error message
      return NextResponse.json(
        { 
          error: 'Unable to download this video',
          details: 'All download methods failed. This video may have restrictions or use unsupported formats.',
          suggestions: [
            'Try a different video that is public and not live',
            'Check if the video plays normally in YouTube',
            'Some videos may be region-restricted or have DRM protection',
            'Try using the simple download API instead'
          ],
          debug: errorDetails
        }, 
        { status: 422 }
      );
    }

    // Set appropriate headers for file download with properly encoded filename
    const headers = new Headers();
    headers.set('Content-Type', 'application/octet-stream');
    
    // Properly encode filename for Content-Disposition header
    const encodedFilename = encodeURIComponent(filename).replace(/['()]/g, escape);
    headers.set('Content-Disposition', `attachment; filename="${filename}"; filename*=UTF-8''${encodedFilename}`);

    // Convert the Node.js stream to a Web Stream
    const readableStream = new ReadableStream({
      start(controller) {
        stream.on('data', (chunk: any) => {
          controller.enqueue(chunk);
        });
        
        stream.on('end', () => {
          controller.close();
        });
        
        stream.on('error', (error: unknown) => {
          console.error('Stream error:', error);
          controller.error(error);
        });
      }
    });

    return new NextResponse(readableStream, { headers });

  } catch (error) {
    console.error('\n💥 Enhanced download error:', error);
    
    if (error instanceof Error) {
      console.error('Error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack?.split('\n').slice(0, 5)
      });
      
      if (error.message.includes('Video unavailable')) {
        return NextResponse.json(
          { 
            error: 'Video is unavailable or private',
            details: error.message,
            suggestions: ['Check if the video exists and is public']
          }, 
          { status: 404 }
        );
      }
      
      if (error.message.includes('formats') || error.message.includes('playable')) {
        return NextResponse.json(
          { 
            error: 'No downloadable formats available',
            details: error.message,
            suggestions: [
              'This video may have download restrictions',
              'Try a different video',
              'Some videos use formats that are not supported'
            ]
          }, 
          { status: 422 }
        );
      }
      
      if (error.message.includes('age')) {
        return NextResponse.json(
          { 
            error: 'Age-restricted content not supported',
            details: error.message,
            suggestions: ['Try a video that is not age-restricted']
          }, 
          { status: 403 }
        );
      }
    }
    
    return NextResponse.json(
      { 
        error: 'Download failed',
        details: error instanceof Error ? error.message : 'Unknown error',
        suggestions: [
          'Try again in a few minutes',
          'Try a different video',
          'Check if the video is public and accessible'
        ]
      }, 
      { status: 500 }
    );
  }
}