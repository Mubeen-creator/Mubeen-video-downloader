import { NextRequest, NextResponse } from 'next/server';
import ytdl from '@distube/ytdl-core';

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    console.log('Testing URL validation for:', url);
    
    if (!ytdl.validateURL(url)) {
      return NextResponse.json({ error: 'Invalid YouTube URL' }, { status: 400 });
    }

    console.log('URL is valid, attempting to get basic info...');

    // First get basic info to ensure video exists
    const basicInfo = await ytdl.getBasicInfo(url);
    console.log('Basic info retrieved successfully');
    console.log('Video title:', basicInfo.videoDetails.title);
    console.log('Video length:', basicInfo.videoDetails.lengthSeconds);

    // Try different options for getting full info
    const options = {
      quality: 'highest',
      filter: 'audioandvideo',
      requestOptions: {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
      }
    };

    console.log('Attempting to get full info with options...');
    const info = await ytdl.getInfo(url, options);
    console.log('Full info retrieved successfully');

    const videoDetails = info.videoDetails;
    const allFormats = info.formats;
    
    console.log('Total formats available:', allFormats.length);
    console.log('Sample formats:', allFormats.slice(0, 3).map(f => ({
      itag: f.itag,
      quality: f.qualityLabel,
      hasVideo: f.hasVideo,
      hasAudio: f.hasAudio,
      container: f.container
    })));

    // More flexible format filtering
    const videoFormats = [];
    const audioFormats = [];

    // Try to find combined video+audio formats first
    const combinedFormats = allFormats.filter(format => 
      format.hasVideo && 
      format.hasAudio && 
      format.height && 
      format.height <= 1080
    );

    console.log('Combined formats found:', combinedFormats.length);

    if (combinedFormats.length > 0) {
      videoFormats.push(...combinedFormats
        .map(format => ({
          quality: format.qualityLabel || `${format.height}p`,
          height: format.height,
          container: format.container,
          itag: format.itag,
          filesize: format.contentLength,
          type: 'combined'
        }))
        .sort((a, b) => (b.height || 0) - (a.height || 0))
        .filter((format, index, self) => 
          index === self.findIndex(f => f.height === format.height)
        )
      );
    }

    // If no combined formats, try video-only formats
    if (videoFormats.length === 0) {
      const videoOnlyFormats = allFormats.filter(format => 
        format.hasVideo && 
        !format.hasAudio && 
        format.height && 
        format.height <= 1080
      );

      console.log('Video-only formats found:', videoOnlyFormats.length);

      videoFormats.push(...videoOnlyFormats
        .map(format => ({
          quality: format.qualityLabel || `${format.height}p`,
          height: format.height,
          container: format.container,
          itag: format.itag,
          filesize: format.contentLength,
          type: 'video-only'
        }))
        .sort((a, b) => (b.height || 0) - (a.height || 0))
        .filter((format, index, self) => 
          index === self.findIndex(f => f.height === format.height)
        )
        .slice(0, 5) // Limit to top 5
      );
    }

    // Get audio formats
    const audioOnlyFormats = allFormats.filter(format => 
      format.hasAudio && 
      !format.hasVideo && 
      format.audioBitrate
    );

    console.log('Audio-only formats found:', audioOnlyFormats.length);

    audioFormats.push(...audioOnlyFormats
      .map(format => ({
        quality: `${format.audioBitrate}kbps`,
        container: format.container,
        itag: format.itag,
        audioBitrate: format.audioBitrate,
        filesize: format.contentLength
      }))
      .sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0))
      .slice(0, 5)
    );

    console.log('Final processed formats - Video:', videoFormats.length, 'Audio:', audioFormats.length);

    // If still no formats found, return basic info with a message
    if (videoFormats.length === 0 && audioFormats.length === 0) {
      return NextResponse.json({
        title: videoDetails.title,
        duration: videoDetails.lengthSeconds,
        thumbnail: videoDetails.thumbnails?.[0]?.url || basicInfo.videoDetails.thumbnails?.[0]?.url,
        author: videoDetails.author?.name || videoDetails.ownerChannelName,
        videoFormats: [],
        audioFormats: [],
        warning: 'No downloadable formats found for this video. It may be protected or have restricted access.',
        debug: {
          totalFormats: allFormats.length,
          hasBasicInfo: true,
          videoTitle: videoDetails.title
        }
      });
    }

    return NextResponse.json({
      title: videoDetails.title,
      duration: videoDetails.lengthSeconds,
      thumbnail: videoDetails.thumbnails?.[0]?.url || basicInfo.videoDetails.thumbnails?.[0]?.url,
      author: videoDetails.author?.name || videoDetails.ownerChannelName,
      videoFormats,
      audioFormats,
      debug: {
        totalFormats: allFormats.length,
        videoFormatsFound: videoFormats.length,
        audioFormatsFound: audioFormats.length,
        hasBasicInfo: true
      }
    });

  } catch (error) {
    console.error('Detailed error in video-info-v3:', error);
    
    if (error instanceof Error) {
      console.error('Error name:', error.name);
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
      
      // Handle specific "no playable formats" error
      if (error.message.includes('Failed to find any playable formats')) {
        return NextResponse.json(
          { 
            error: 'This video has no downloadable formats available. It may be live content, premium content, or have download restrictions.',
            suggestion: 'Try a different video or check if the video plays normally in YouTube'
          }, 
          { status: 422 }
        );
      }
      
      if (error.message.includes('Video unavailable')) {
        return NextResponse.json(
          { error: 'Video is unavailable, private, or deleted' }, 
          { status: 404 }
        );
      }
      
      if (error.message.includes('Sign in to confirm your age')) {
        return NextResponse.json(
          { error: 'Age-restricted content is not supported' }, 
          { status: 403 }
        );
      }
      
      if (error.message.includes('extract') || error.message.includes('decipher')) {
        return NextResponse.json(
          { 
            error: 'YouTube has updated their system. This video cannot be processed right now.',
            suggestion: 'Try again later or use a different video'
          }, 
          { status: 503 }
        );
      }

      if (error.message.includes('timeout') || error.message.includes('ETIMEDOUT')) {
        return NextResponse.json(
          { error: 'Request timed out. Please try again.' }, 
          { status: 408 }
        );
      }
    }
    
    return NextResponse.json(
      { 
        error: 'Failed to fetch video information. Please try again later.',
        details: error instanceof Error ? error.message : 'Unknown error'
      }, 
      { status: 500 }
    );
  }
}