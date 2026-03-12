import { NextRequest, NextResponse } from "next/server";
import ytdl from "@distube/ytdl-core";
import youtubedl from "youtube-dl-exec";

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    console.log("Robust API: Processing URL:", url);

    // Method 1: Try yt-dlp first (most reliable)
    try {
      console.log("Trying yt-dlp method...");
      
      // First get available formats to see what's actually available
      const formatsInfo = await youtubedl(url, {
        listFormats: true,
        noCheckCertificates: true,
        noWarnings: true
      });

      console.log("YT-DLP formats check completed");

      const info = await youtubedl(url, {
        dumpSingleJson: true,
        noCheckCertificates: true,
        noWarnings: true,
        preferFreeFormats: true,
        addHeader: [
          'referer:youtube.com',
          'user-agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        ]
      });

      if (typeof info === 'string') {
        throw new Error('Unexpected string response from yt-dlp');
      }

      console.log("YT-DLP success:", {
        title: info.title,
        duration: info.duration,
        formatCount: info.formats?.length || 0
      });

      const formats = info.formats || [];
      
      // Process video formats - capture ALL available qualities including 4K/8K
      const videoFormats = formats
        .filter((format: any) => {
          // Filter for video formats with valid height
          const hasVideo = format.vcodec && format.vcodec !== 'none';
          const hasHeight = format.height && format.height >= 144;
          return hasVideo && hasHeight;
        })
        .map((format: any) => ({
          quality: `${format.height}p`,
          height: format.height,
          width: format.width,
          container: format.ext || 'mp4',
          itag: format.format_id,
          hasAudio: format.acodec && format.acodec !== 'none',
          filesize: format.filesize,
          fps: format.fps,
          vcodec: format.vcodec,
          acodec: format.acodec,
          available: true // Mark as actually available
        }))
        .sort((a: any, b: any) => (b.height || 0) - (a.height || 0)) // Sort by height descending
        .filter((format: any, index: number, self: any[]) => 
          // Keep unique heights but preserve all quality levels
          index === self.findIndex(f => f.height === format.height)
        );
        // Removed .slice(0, 6) to keep ALL available qualities!

      // Process audio formats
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
          acodec: format.acodec,
          available: true // Mark as actually available
        }))
        .sort((a: any, b: any) => (b.audioBitrate || 0) - (a.audioBitrate || 0))
        .slice(0, 4);

      // If no formats found, add some common fallback options with full quality range
      if (videoFormats.length === 0) {
        console.log("No video formats found, adding fallback options up to 2160p");
        videoFormats.push(
          { quality: "2160p", height: 2160, width: 3840, container: "mp4", itag: "best[height<=2160]", hasAudio: true, filesize: null, fps: null, vcodec: "h264", acodec: "aac", available: false },
          { quality: "1440p", height: 1440, width: 2560, container: "mp4", itag: "best[height<=1440]", hasAudio: true, filesize: null, fps: null, vcodec: "h264", acodec: "aac", available: false },
          { quality: "1080p", height: 1080, width: 1920, container: "mp4", itag: "best[height<=1080]", hasAudio: true, filesize: null, fps: null, vcodec: "h264", acodec: "aac", available: false },
          { quality: "720p", height: 720, width: 1280, container: "mp4", itag: "best[height<=720]", hasAudio: true, filesize: null, fps: null, vcodec: "h264", acodec: "aac", available: false },
          { quality: "480p", height: 480, width: 854, container: "mp4", itag: "best[height<=480]", hasAudio: true, filesize: null, fps: null, vcodec: "h264", acodec: "aac", available: false },
          { quality: "360p", height: 360, width: 640, container: "mp4", itag: "best[height<=360]", hasAudio: true, filesize: null, fps: null, vcodec: "h264", acodec: "aac", available: false }
        );
      }

      if (audioFormats.length === 0) {
        console.log("No audio formats found, adding fallback options");
        audioFormats.push(
          { quality: "128kbps", container: "m4a", itag: "bestaudio", audioBitrate: 128, filesize: null, acodec: "aac", available: false }
        );
      }

      return NextResponse.json({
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
      });

    } catch (ytdlpError) {
      console.log("YT-DLP failed:", ytdlpError instanceof Error ? ytdlpError.message : 'Unknown');
    }

    // Method 2: Try ytdl-core with enhanced options
    try {
      console.log("Trying enhanced ytdl-core method...");
      
      if (!ytdl.validateURL(url)) {
        throw new Error("Invalid YouTube URL");
      }

      // Get basic info first
      const basicInfo = await ytdl.getBasicInfo(url);
      console.log("Basic info retrieved:", basicInfo.videoDetails.title);

      let info: any = null;
      let formats: any[] = [];

      // Try simple approach first
      try {
        console.log('Trying simple ytdl-core approach...');
        info = await ytdl.getInfo(url);
        formats = info.formats || [];
        if (formats.length > 0) {
          console.log(`Success with simple approach, formats:`, formats.length);
        }
      } catch (error) {
        console.log('Simple approach failed:', error instanceof Error ? error.message : 'Unknown');
      }

      if (formats.length > 0) {
        const videoDetails = info.videoDetails;

        // Process formats - capture ALL available qualities
        const videoFormats = formats
          .filter((format) => format.hasVideo && format.container)
          .map((format) => ({
            quality: format.qualityLabel || `${format.height}p`,
            height: format.height || 360,
            width: format.width || 640,
            container: format.container,
            itag: format.itag,
            hasAudio: format.hasAudio,
            filesize: format.contentLength,
          }))
          .sort((a, b) => (b.height || 0) - (a.height || 0))
          .filter(
            (format, index, self) =>
              index === self.findIndex((f) => f.height === format.height)
          );
          // Removed .slice(0, 6) to keep ALL qualities!

        const audioFormats = formats
          .filter((format) => format.hasAudio && !format.hasVideo && format.container)
          .map((format) => ({
            quality: format.audioBitrate ? `${format.audioBitrate}kbps` : "128kbps",
            container: format.container,
            itag: format.itag,
            audioBitrate: format.audioBitrate || 128,
            filesize: format.contentLength,
          }))
          .sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0))
          .slice(0, 4);

        return NextResponse.json({
          title: videoDetails.title,
          duration: videoDetails.lengthSeconds,
          thumbnail: videoDetails.thumbnails?.[0]?.url,
          author: videoDetails.author?.name,
          videoFormats,
          audioFormats,
          method: "ytdl-core-enhanced",
          debug: {
            totalFormats: formats.length,
            videoFormatsFound: videoFormats.length,
            audioFormatsFound: audioFormats.length,
            hasBasicInfo: true,
            extractionMethod: "ytdl-core-simple"
          }
        });
      }

    } catch (ytdlError) {
      console.log("Enhanced ytdl-core failed:", ytdlError instanceof Error ? ytdlError.message : 'Unknown');
    }

    // Method 3: Fallback with basic info only
    try {
      console.log("Using fallback method with basic info...");
      
      const basicInfo = await ytdl.getBasicInfo(url);
      const videoDetails = basicInfo.videoDetails;

      // Create reasonable default formats with full quality range up to 2160p
      const defaultVideoFormats = [
        { quality: "2160p", height: 2160, width: 3840, container: "mp4", itag: 313, hasAudio: true },
        { quality: "1440p", height: 1440, width: 2560, container: "mp4", itag: 271, hasAudio: true },
        { quality: "1080p", height: 1080, width: 1920, container: "mp4", itag: 137, hasAudio: false },
        { quality: "720p", height: 720, width: 1280, container: "mp4", itag: 22, hasAudio: true },
        { quality: "480p", height: 480, width: 854, container: "mp4", itag: 135, hasAudio: false },
        { quality: "360p", height: 360, width: 640, container: "mp4", itag: 18, hasAudio: true },
      ];

      const defaultAudioFormats = [
        { quality: "128kbps", container: "m4a", itag: 140, audioBitrate: 128 },
      ];

      return NextResponse.json({
        title: videoDetails.title,
        duration: videoDetails.lengthSeconds,
        thumbnail: videoDetails.thumbnails?.[0]?.url,
        author: videoDetails.author?.name,
        videoFormats: defaultVideoFormats,
        audioFormats: defaultAudioFormats,
        method: "fallback-basic",
        warning: "Limited format information available due to YouTube restrictions",
        message: "Basic download options provided. Success depends on video accessibility.",
        suggestions: [
          "Try the 360p option first as it's most likely to work",
          "If downloads fail, the video may have restrictions",
          "Use yt-dlp download method for better compatibility"
        ],
        debug: {
          totalFormats: 0,
          videoFormatsFound: defaultVideoFormats.length,
          audioFormatsFound: defaultAudioFormats.length,
          hasBasicInfo: true,
          extractionMethod: "basic-info-fallback"
        }
      });

    } catch (fallbackError) {
      console.log("Fallback method failed:", fallbackError instanceof Error ? fallbackError.message : 'Unknown');
    }

    // If all methods fail
    throw new Error("All extraction methods failed");

  } catch (error) {
    console.error("Robust API error:", error);
    
    if (error instanceof Error) {
      if (error.message.includes("Video unavailable")) {
        return NextResponse.json(
          { error: "Video is unavailable, private, deleted, or region-restricted" },
          { status: 404 }
        );
      }

      if (error.message.includes("age")) {
        return NextResponse.json(
          { error: "Age-restricted videos are not supported" },
          { status: 403 }
        );
      }
    }

    return NextResponse.json(
      {
        error: "Failed to process video",
        details: error instanceof Error ? error.message : "Unknown error",
        suggestions: [
          "Try a different video that is public and not restricted",
          "Check if the video plays normally in YouTube",
          "Some videos may have DRM protection or regional restrictions"
        ]
      },
      { status: 500 }
    );
  }
}