import { NextRequest, NextResponse } from 'next/server';
import youtubedl from 'youtube-dl-exec';

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    console.log('Using youtube-dl-exec fallback for:', url);

    // Get video info using youtube-dl-exec
    const info: any = await youtubedl(url, {
      dumpSingleJson: true,
      noCheckCertificates: true,
      noWarnings: true,
      preferFreeFormats: true,
      addHeader: [
        'referer:youtube.com',
        'user-agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      ]
    });

    console.log('youtube-dl-exec info retrieved successfully');
    console.log('Available formats:', info.formats?.length || 0);

    // Process video formats
    const videoFormats = [];
    const audioFormats = [];

    if (info.formats && Array.isArray(info.formats)) {
      // Filter video formats (up to 1080p)
      const videoOnlyFormats = info.formats
        .filter((format: any) => 
          format.vcodec && 
          format.vcodec !== 'none' && 
          format.height && 
          format.height <= 1080 &&
          (!format.acodec || format.acodec === 'none') // Video only or combined
        )
        .map((format: any) => ({
          quality: `${format.height}p`,
          height: format.height,
          container: format.ext || 'mp4',
          itag: format.format_id,
          filesize: format.filesize,
          fps: format.fps
        }))
        .sort((a: any, b: any) => (b.height || 0) - (a.height || 0))
        .filter((format: any, index: number, self: any[]) => 
          index === self.findIndex((f: any) => f.height === format.height)
        )
        .slice(0, 6);

      videoFormats.push(...videoOnlyFormats);

      // Filter audio formats
      const audioOnlyFormats = info.formats
        .filter((format: any) => 
          format.acodec && 
          format.acodec !== 'none' && 
          (!format.vcodec || format.vcodec === 'none') && // Audio only
          format.abr // Has audio bitrate
        )
        .map((format: any) => ({
          quality: `${format.abr}kbps`,
          container: format.ext || 'm4a',
          itag: format.format_id,
          audioBitrate: format.abr,
          filesize: format.filesize
        }))
        .sort((a: any, b: any) => (b.audioBitrate || 0) - (a.audioBitrate || 0))
        .slice(0, 5);

      audioFormats.push(...audioOnlyFormats);
    }

    console.log('Processed formats - Video:', videoFormats.length, 'Audio:', audioFormats.length);

    return NextResponse.json({
      title: info.title || 'Unknown Title',
      duration: info.duration?.toString() || '0',
      thumbnail: info.thumbnail || info.thumbnails?.[0]?.url,
      author: info.uploader || info.channel || 'Unknown',
      videoFormats,
      audioFormats,
      source: 'youtube-dl-exec',
      debug: {
        totalFormats: info.formats?.length || 0,
        videoFormatsFound: videoFormats.length,
        audioFormatsFound: audioFormats.length
      }
    });

  } catch (error) {
    console.error('youtube-dl-exec error:', error);
    
    if (error instanceof Error) {
      if (error.message.includes('Video unavailable')) {
        return NextResponse.json(
          { error: 'Video is unavailable, private, or deleted' }, 
          { status: 404 }
        );
      }
      
      if (error.message.includes('not found') || error.message.includes('command not found')) {
        return NextResponse.json(
          { 
            error: 'youtube-dl is not installed on this system',
            suggestion: 'This is a fallback method that requires youtube-dl to be installed'
          }, 
          { status: 503 }
        );
      }
    }
    
    return NextResponse.json(
      { 
        error: 'Fallback method failed. Please try again later.',
        details: error instanceof Error ? error.message : 'Unknown error'
      }, 
      { status: 500 }
    );
  }
}