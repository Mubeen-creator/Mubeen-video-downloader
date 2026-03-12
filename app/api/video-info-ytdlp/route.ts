import { NextRequest, NextResponse } from "next/server";
import youtubedl from "youtube-dl-exec";

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    console.log("YT-DLP API: Processing URL:", url);

    // Use yt-dlp to get video information
    const info = await youtubedl(url, {
      dumpSingleJson: true,
      noCheckCertificates: true,
      noWarnings: true,
      preferFreeFormats: true,
      addHeader: [
        'referer:youtube.com',
        'user-agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      ]
    });

    // Type guard to ensure info is an object
    if (typeof info === 'string') {
      throw new Error('Unexpected string response from yt-dlp');
    }

    console.log("YT-DLP info retrieved:", {
      title: info.title,
      duration: info.duration,
      formatCount: info.formats?.length || 0
    });

    // Process formats
    const formats = info.formats || [];
    
    // Get video formats
    const videoFormats = formats
      .filter((format: any) => {
        return format.vcodec && format.vcodec !== 'none' && format.height;
      })
      .map((format: any) => ({
        quality: `${format.height}p`,
        height: format.height,
        container: format.ext || 'mp4',
        itag: format.format_id,
        hasAudio: format.acodec && format.acodec !== 'none',
        filesize: format.filesize,
        fps: format.fps,
        vcodec: format.vcodec,
        acodec: format.acodec
      }))
      .sort((a: any, b: any) => (b.height || 0) - (a.height || 0))
      .filter((format: any, index: number, self: any[]) => 
        index === self.findIndex(f => f.height === format.height)
      )
      .slice(0, 6);

    // Get audio formats
    const audioFormats = formats
      .filter((format: any) => {
        return format.acodec && format.acodec !== 'none' && (!format.vcodec || format.vcodec === 'none');
      })
      .map((format: any) => ({
        quality: format.abr ? `${format.abr}kbps` : '128kbps',
        container: format.ext || 'm4a',
        itag: format.format_id,
        audioBitrate: format.abr || 128,
        filesize: format.filesize,
        acodec: format.acodec
      }))
      .sort((a: any, b: any) => (b.audioBitrate || 0) - (a.audioBitrate || 0))
      .slice(0, 4);

    // If no separate audio formats, create some from video formats
    if (audioFormats.length === 0) {
      const audioFromVideo = formats
        .filter((format: any) => format.acodec && format.acodec !== 'none')
        .slice(0, 2)
        .map((format: any) => ({
          quality: format.abr ? `${format.abr}kbps` : '128kbps',
          container: 'm4a',
          itag: format.format_id,
          audioBitrate: format.abr || 128,
          filesize: format.filesize,
          acodec: format.acodec,
          extractedFromVideo: true
        }));
      
      audioFormats.push(...audioFromVideo);
    }

    const response = {
      title: info.title,
      duration: info.duration,
      thumbnail: info.thumbnail,
      author: info.uploader || info.channel,
      videoFormats,
      audioFormats,
      method: "yt-dlp",
      debug: {
        totalFormats: formats.length,
        videoFormatsFound: videoFormats.length,
        audioFormatsFound: audioFormats.length,
        hasBasicInfo: true,
        extractionMethod: "youtube-dl-exec"
      }
    };

    console.log("YT-DLP processing complete:", {
      videoFormats: videoFormats.length,
      audioFormats: audioFormats.length
    });

    return NextResponse.json(response);

  } catch (error) {
    console.error("YT-DLP API error:", error);
    
    if (error instanceof Error) {
      // Handle specific yt-dlp errors
      if (error.message.includes('Video unavailable')) {
        return NextResponse.json(
          { error: "Video is unavailable or private" },
          { status: 404 }
        );
      }
      
      if (error.message.includes('age')) {
        return NextResponse.json(
          { error: "Age-restricted videos are not supported" },
          { status: 403 }
        );
      }
      
      if (error.message.includes('private')) {
        return NextResponse.json(
          { error: "Private videos cannot be accessed" },
          { status: 403 }
        );
      }
    }

    return NextResponse.json(
      {
        error: "Failed to process video with yt-dlp",
        details: error instanceof Error ? error.message : "Unknown error",
        suggestion: "This video may not be accessible or may have restrictions"
      },
      { status: 500 }
    );
  }
}