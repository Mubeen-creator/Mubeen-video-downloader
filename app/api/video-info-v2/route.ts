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

    // Try getting basic info first (less likely to fail)
    const basicInfo = await ytdl.getBasicInfo(url);
    console.log('Basic info retrieved successfully');

    // Then try to get full info
    console.log('Attempting to get full info...');
    const info = await ytdl.getInfo(url);
    console.log('Full info retrieved successfully');

    const videoDetails = info.videoDetails;

    // Get available video formats with more flexible filtering
    const allFormats = info.formats;
    console.log('Total formats available:', allFormats.length);

    const videoFormats = allFormats
      .filter(format => {
        const hasVideo = format.hasVideo;
        const hasAudio = format.hasAudio;
        const hasHeight = format.height && format.height <= 1080;
        const isGoodContainer = ['mp4', 'webm'].includes(format.container || '');
        
        return hasVideo && hasAudio && hasHeight && isGoodContainer;
      })
      .map(format => ({
        quality: format.qualityLabel || `${format.height}p`,
        height: format.height,
        container: format.container,
        itag: format.itag,
        filesize: format.contentLength
      }))
      .sort((a, b) => (b.height || 0) - (a.height || 0))
      .filter((format, index, self) => 
        index === self.findIndex(f => f.height === format.height)
      );

    // Get audio formats
    const audioFormats = allFormats
      .filter(format => 
        format.hasAudio && 
        !format.hasVideo && 
        format.audioBitrate &&
        ['mp4', 'webm', 'm4a'].includes(format.container || '')
      )
      .map(format => ({
        quality: `${format.audioBitrate}kbps`,
        container: format.container,
        itag: format.itag,
        audioBitrate: format.audioBitrate,
        filesize: format.contentLength
      }))
      .sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0))
      .slice(0, 5);

    console.log('Processed formats - Video:', videoFormats.length, 'Audio:', audioFormats.length);

    return NextResponse.json({
      title: videoDetails.title,
      duration: videoDetails.lengthSeconds,
      thumbnail: videoDetails.thumbnails?.[0]?.url || videoDetails.thumbnail?.thumbnails?.[0]?.url,
      author: videoDetails.author?.name || videoDetails.ownerChannelName,
      videoFormats,
      audioFormats,
      debug: {
        totalFormats: allFormats.length,
        videoFormatsFound: videoFormats.length,
        audioFormatsFound: audioFormats.length
      }
    });

  } catch (error) {
    console.error('Detailed error in video-info-v2:', error);
    
    if (error instanceof Error) {
      console.error('Error name:', error.name);
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
      
      // More specific error handling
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