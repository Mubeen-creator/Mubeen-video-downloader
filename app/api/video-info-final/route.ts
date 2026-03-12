import { NextRequest, NextResponse } from 'next/server';
import ytdl from '@distube/ytdl-core';

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    console.log('Final API: Processing URL:', url);
    
    if (!ytdl.validateURL(url)) {
      return NextResponse.json({ error: 'Invalid YouTube URL' }, { status: 400 });
    }

    console.log('Getting basic info first...');
    
    // Get basic info to check if video exists
    const basicInfo = await ytdl.getBasicInfo(url);
    console.log('Basic info success:', basicInfo.videoDetails.title);

    // Try to get formats with different approaches
    let info;
    let formats = [];

    try {
      console.log('Attempting full info with options...');
      info = await ytdl.getInfo(url, { 
        requestOptions: {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Accept-Language': 'en-US,en;q=0.9',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
          }
        }
      });
      formats = info.formats || [];
      console.log('Full info success, formats:', formats.length);
    } catch (fullInfoError) {
      console.log('Full info failed, trying alternative approach...');
      
      // Fallback: try without special options
      try {
        info = await ytdl.getInfo(url);
        formats = info.formats || [];
        console.log('Alternative approach success, formats:', formats.length);
      } catch (altError) {
        console.log('Alternative approach also failed, using basic info only');
        // Use basic info and create minimal response
        return NextResponse.json({
          title: basicInfo.videoDetails.title,
          duration: basicInfo.videoDetails.lengthSeconds,
          thumbnail: basicInfo.videoDetails.thumbnails?.[0]?.url,
          author: basicInfo.videoDetails.author?.name,
          videoFormats: [],
          audioFormats: [],
          warning: 'Video information retrieved but no downloadable formats found. This video may have download restrictions.',
          method: 'basic-info-only',
          debug: {
            basicInfoAvailable: true,
            fullInfoError: fullInfoError instanceof Error ? fullInfoError.message : 'Unknown',
            altError: altError instanceof Error ? altError.message : 'Unknown'
          }
        });
      }
    }

    const videoDetails = info.videoDetails;

    // Process formats more carefully
    console.log('Processing formats...');
    
    // Get video formats - be more permissive
    const videoFormats = formats
      .filter(format => {
        // More flexible filtering
        const hasVideo = format.hasVideo;
        const hasValidHeight = format.height && format.height <= 1080 && format.height >= 144;
        const hasValidContainer = format.container && ['mp4', 'webm'].includes(format.container);
        
        return hasVideo && hasValidHeight && hasValidContainer;
      })
      .map(format => ({
        quality: format.qualityLabel || `${format.height}p`,
        height: format.height,
        container: format.container,
        itag: format.itag,
        hasAudio: format.hasAudio,
        filesize: format.contentLength
      }))
      .sort((a, b) => (b.height || 0) - (a.height || 0))
      // Remove duplicates by height
      .filter((format, index, self) => 
        index === self.findIndex(f => f.height === format.height)
      )
      .slice(0, 8); // Limit to 8 formats

    // Get audio formats
    const audioFormats = formats
      .filter(format => {
        const hasAudio = format.hasAudio;
        const noVideo = !format.hasVideo;
        const hasBitrate = format.audioBitrate && format.audioBitrate > 0;
        const hasValidContainer = format.container && ['mp4', 'webm', 'm4a'].includes(format.container);
        
        return hasAudio && noVideo && hasBitrate && hasValidContainer;
      })
      .map(format => ({
        quality: `${format.audioBitrate}kbps`,
        container: format.container,
        itag: format.itag,
        audioBitrate: format.audioBitrate,
        filesize: format.contentLength
      }))
      .sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0))
      .slice(0, 5);

    console.log('Final results - Video formats:', videoFormats.length, 'Audio formats:', audioFormats.length);

    // Always return something, even if no formats found
    const response: any = {
      title: videoDetails.title,
      duration: videoDetails.lengthSeconds,
      thumbnail: videoDetails.thumbnails?.[0]?.url,
      author: videoDetails.author?.name,
      videoFormats,
      audioFormats,
      method: 'ytdl-core-final',
      debug: {
        totalFormats: formats.length,
        videoFormatsFound: videoFormats.length,
        audioFormatsFound: audioFormats.length,
        hasBasicInfo: true
      }
    };

    // Add warning if no formats found
    if (videoFormats.length === 0 && audioFormats.length === 0) {
      response.warning = 'No downloadable formats found. This video may be protected, live content, or have restricted access.';
    }

    return NextResponse.json(response);

  } catch (error) {
    console.error('Final API error:', error);
    
    if (error instanceof Error) {
      console.error('Error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack?.split('\n').slice(0, 5).join('\n')
      });
      
      // Specific error handling
      if (error.message.includes('Video unavailable')) {
        return NextResponse.json(
          { error: 'Video is unavailable, private, deleted, or region-restricted' }, 
          { status: 404 }
        );
      }
      
      if (error.message.includes('age')) {
        return NextResponse.json(
          { error: 'Age-restricted videos are not supported' }, 
          { status: 403 }
        );
      }
      
      if (error.message.includes('formats') || error.message.includes('playable')) {
        return NextResponse.json(
          { 
            error: 'No downloadable formats available for this video',
            suggestion: 'This video may be live content, premium content, or have download restrictions'
          }, 
          { status: 422 }
        );
      }
    }
    
    return NextResponse.json(
      { 
        error: 'Failed to process video. Please try a different video or try again later.',
        details: error instanceof Error ? error.message : 'Unknown error'
      }, 
      { status: 500 }
    );
  }
}