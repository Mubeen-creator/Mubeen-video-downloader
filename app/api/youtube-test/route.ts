import { NextRequest, NextResponse } from 'next/server';
import ytdl from '@distube/ytdl-core';

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    console.log('Testing YouTube access for:', url);

    // Test 1: URL validation
    const isValidUrl = ytdl.validateURL(url);
    console.log('URL validation:', isValidUrl);

    if (!isValidUrl) {
      return NextResponse.json({
        test: 'failed',
        step: 'url_validation',
        error: 'Invalid YouTube URL'
      });
    }

    // Test 2: Basic info access
    let basicInfo;
    try {
      basicInfo = await ytdl.getBasicInfo(url);
      console.log('Basic info success:', basicInfo.videoDetails.title);
    } catch (error) {
      return NextResponse.json({
        test: 'failed',
        step: 'basic_info',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Test 3: Full info access
    let fullInfo;
    let formats = [];
    try {
      fullInfo = await ytdl.getInfo(url);
      formats = fullInfo.formats || [];
      console.log('Full info success, formats found:', formats.length);
    } catch (error) {
      return NextResponse.json({
        test: 'partial_success',
        step: 'full_info',
        basicInfo: {
          title: basicInfo.videoDetails.title,
          duration: basicInfo.videoDetails.lengthSeconds,
          author: basicInfo.videoDetails.author?.name
        },
        error: error instanceof Error ? error.message : 'Unknown error',
        message: 'Basic info works but full format info failed'
      });
    }

    // Test 4: Format analysis
    const videoFormats = formats.filter(f => f.hasVideo && f.container);
    const audioFormats = formats.filter(f => f.hasAudio && !f.hasVideo && f.container);
    const combinedFormats = formats.filter(f => f.hasVideo && f.hasAudio && f.container);

    // Test 5: Try to create a simple stream
    let streamTest = 'not_tested';
    try {
      const testStream = ytdl(url, { quality: 'lowest' });
      
      // Test if stream starts
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Stream timeout'));
        }, 5000);
        
        testStream.once('data', () => {
          clearTimeout(timeout);
          testStream.destroy();
          resolve(true);
        });
        
        testStream.once('error', (error) => {
          clearTimeout(timeout);
          reject(error);
        });
      });
      
      streamTest = 'success';
    } catch (error) {
      streamTest = `failed: ${error instanceof Error ? error.message : 'Unknown'}`;
    }

    return NextResponse.json({
      test: 'success',
      videoInfo: {
        title: basicInfo.videoDetails.title,
        duration: basicInfo.videoDetails.lengthSeconds,
        author: basicInfo.videoDetails.author?.name,
        viewCount: basicInfo.videoDetails.viewCount,
        isLiveContent: basicInfo.videoDetails.isLiveContent,
        isPrivate: basicInfo.videoDetails.isPrivate,
      },
      formatAnalysis: {
        totalFormats: formats.length,
        videoOnlyFormats: videoFormats.length,
        audioOnlyFormats: audioFormats.length,
        combinedFormats: combinedFormats.length,
        availableContainers: [...new Set(formats.map(f => f.container).filter(Boolean))],
        availableQualities: [...new Set(formats.map(f => f.qualityLabel).filter(Boolean))],
      },
      streamTest,
      recommendations: generateRecommendations(formats, basicInfo.videoDetails)
    });

  } catch (error) {
    console.error('YouTube test error:', error);
    
    return NextResponse.json({
      test: 'failed',
      step: 'general_error',
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack?.split('\n').slice(0, 3) : undefined
    });
  }
}

function generateRecommendations(formats: any[], videoDetails: any) {
  const recommendations = [];

  if (formats.length === 0) {
    recommendations.push('No formats available - video may be restricted or live content');
  }

  if (videoDetails.isLiveContent) {
    recommendations.push('This is live content - downloads may not be available');
  }

  if (videoDetails.isPrivate) {
    recommendations.push('This video is private - downloads not available');
  }

  const hasHighQuality = formats.some(f => f.height && f.height >= 720);
  if (!hasHighQuality) {
    recommendations.push('No high quality formats available - try lower quality');
  }

  const hasAudio = formats.some(f => f.hasAudio);
  if (!hasAudio) {
    recommendations.push('No audio formats found - video may have audio restrictions');
  }

  if (recommendations.length === 0) {
    recommendations.push('Video appears to be downloadable with available formats');
  }

  return recommendations;
}