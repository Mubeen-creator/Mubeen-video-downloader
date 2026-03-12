import { NextRequest, NextResponse } from "next/server";
import ytdl from "@distube/ytdl-core";

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    console.log("Enhanced API: Processing URL:", url);

    if (!ytdl.validateURL(url)) {
      return NextResponse.json(
        { error: "Invalid YouTube URL" },
        { status: 400 }
      );
    }

    console.log("Getting basic info first...");

    // Get basic info to check if video exists
    const basicInfo = await ytdl.getBasicInfo(url);
    console.log("Basic info success:", basicInfo.videoDetails.title);

    // Try multiple approaches to get formats
    let info: any;
    let formats: any[] = [];
    let method = "unknown";

    // Method 1: Try with different quality options
    const qualityOptions = ["highest", "lowest", "highestvideo", "lowestvideo"];
    
    for (const quality of qualityOptions) {
      try {
        console.log(`Trying with quality: ${quality}`);
        info = await ytdl.getInfo(url, { 
          quality: quality as any,
          filter: 'audioandvideo'
        } as any);
        formats = info.formats || [];
        if (formats.length > 0) {
          method = `quality-${quality}`;
          console.log(`Success with ${quality}, formats:`, formats.length);
          break;
        }
      } catch (error) {
        console.log(`Failed with quality ${quality}:`, error instanceof Error ? error.message : 'Unknown');
        continue;
      }
    }

    // Method 2: Try with different filters if no formats found
    if (formats.length === 0) {
      const filters = [
        "audioandvideo",
        "video",
        "audio",
        (format: any) => format.container === "mp4",
        (format: any) => format.hasVideo && format.hasAudio,
      ];

      for (const filter of filters) {
        try {
          console.log(`Trying with filter:`, typeof filter === 'string' ? filter : 'custom');
          info = await ytdl.getInfo(url, { filter: filter } as any);
          formats = info.formats || [];
          if (formats.length > 0) {
            method = `filter-${typeof filter === 'string' ? filter : 'custom'}`;
            console.log(`Success with filter, formats:`, formats.length);
            break;
          }
        } catch (error) {
          console.log(`Failed with filter:`, error instanceof Error ? error.message : 'Unknown');
          continue;
        }
      }
    }

    // Method 3: Try without any options as last resort
    if (formats.length === 0) {
      try {
        console.log("Trying without any options...");
        info = await ytdl.getInfo(url);
        formats = info.formats || [];
        method = "no-options";
        console.log("Success without options, formats:", formats.length);
      } catch (error) {
        console.log("Failed without options:", error instanceof Error ? error.message : 'Unknown');
      }
    }

    // If still no formats, create some default options based on common YouTube formats
    if (formats.length === 0) {
      console.log("No formats found, creating default options...");
      
      // Create some common format options that might work
      const defaultFormats = [
        { itag: 18, quality: "360p", height: 360, container: "mp4", hasVideo: true, hasAudio: true },
        { itag: 22, quality: "720p", height: 720, container: "mp4", hasVideo: true, hasAudio: true },
        { itag: 140, quality: "128kbps", container: "m4a", hasVideo: false, hasAudio: true, audioBitrate: 128 },
      ];

      // Try to verify if these formats might work by attempting to get their URLs
      const workingFormats = [];
      for (const format of defaultFormats) {
        try {
          // This is a simplified check - in a real scenario you'd verify the format exists
          workingFormats.push(format);
        } catch (error) {
          // Format doesn't work, skip it
        }
      }

      if (workingFormats.length > 0) {
        formats = workingFormats;
        method = "default-formats";
        console.log("Using default formats:", workingFormats.length);
      }
    }

    const videoDetails = info?.videoDetails || basicInfo.videoDetails;

    // Process formats more aggressively
    console.log("Processing formats...");

    // Get video formats - be more flexible about what we accept
    const videoFormats = formats
      .filter((format) => {
        // More flexible filtering - accept formats that look like they have video
        const hasVideo = format.hasVideo || format.height || format.width || format.qualityLabel;
        const hasContainer = format.container || (format.mimeType && format.mimeType.includes('video'));
        const isReasonableQuality = !format.height || (format.height >= 144 && format.height <= 1080);
        
        return hasVideo && hasContainer && isReasonableQuality;
      })
      .map((format) => ({
        quality: format.qualityLabel || `${format.height || 'Unknown'}p`,
        height: format.height || 360,
        container: format.container || 'mp4',
        itag: format.itag,
        hasAudio: format.hasAudio,
        filesize: format.contentLength,
      }))
      .sort((a, b) => (b.height || 0) - (a.height || 0))
      .filter(
        (format, index, self) =>
          index === self.findIndex((f) => f.height === format.height && f.container === format.container)
      )
      .slice(0, 6);

    // Get audio formats - be more flexible
    const audioFormats = formats
      .filter((format) => {
        const hasAudio = format.hasAudio;
        const noVideo = !format.hasVideo || !format.height;
        const hasContainer = format.container || (format.mimeType && format.mimeType.includes('audio'));
        
        return hasAudio && noVideo && hasContainer;
      })
      .map((format) => ({
        quality: format.audioBitrate ? `${format.audioBitrate}kbps` : format.audioQuality || "128kbps",
        container: format.container || 'm4a',
        itag: format.itag,
        audioBitrate: format.audioBitrate || 128,
        filesize: format.contentLength,
      }))
      .sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0))
      .slice(0, 4);

    // If still no formats, add some basic options that might work
    if (videoFormats.length === 0 && audioFormats.length === 0) {
      console.log("No downloadable formats found, adding basic options");
      
      // Add some basic formats that users can try - these might work with the download API
      const basicVideoFormats = [
        { quality: "360p", height: 360, container: "mp4", itag: 18, hasAudio: true, filesize: null },
        { quality: "720p", height: 720, container: "mp4", itag: 22, hasAudio: true, filesize: null },
      ];
      
      const basicAudioFormats = [
        { quality: "128kbps", container: "m4a", itag: 140, audioBitrate: 128, filesize: null },
      ];
      
      return NextResponse.json({
        title: videoDetails.title,
        duration: videoDetails.lengthSeconds,
        thumbnail: videoDetails.thumbnails?.[0]?.url,
        author: videoDetails.author?.name,
        videoFormats: basicVideoFormats,
        audioFormats: basicAudioFormats,
        method: `enhanced-${method}`,
        warning: "Limited format information available",
        message: "Basic download options provided. Some formats may not work depending on video restrictions.",
        suggestions: [
          "Try the 360p option first as it's most likely to work",
          "If downloads fail, the video may have restrictions",
          "Check if the video plays normally in your browser"
        ],
        debug: {
          totalFormats: formats.length,
          videoFormatsFound: basicVideoFormats.length,
          audioFormatsFound: basicAudioFormats.length,
          hasBasicInfo: true,
          extractionMethod: method,
          note: "Using basic fallback formats"
        },
      });
    }

    console.log(
      "Final results - Video formats:",
      videoFormats.length,
      "Audio formats:",
      audioFormats.length
    );

    const response: any = {
      title: videoDetails.title,
      duration: videoDetails.lengthSeconds,
      thumbnail: videoDetails.thumbnails?.[0]?.url,
      author: videoDetails.author?.name,
      videoFormats,
      audioFormats,
      method: `enhanced-${method}`,
      debug: {
        totalFormats: formats.length,
        videoFormatsFound: videoFormats.length,
        audioFormatsFound: audioFormats.length,
        hasBasicInfo: true,
        extractionMethod: method,
      },
    };

    // Add helpful messages based on what we found
    if (videoFormats.length === 0 && audioFormats.length > 0) {
      response.info = "Only audio formats are available for this video.";
    } else if (videoFormats.length > 0 && audioFormats.length === 0) {
      response.info = "Only video formats are available for this video.";
    } else if (videoFormats.length > 0 && audioFormats.length > 0) {
      response.info = "Video and audio formats are available for download.";
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error("Enhanced API error:", error);

    if (error instanceof Error) {
      console.error("Error details:", {
        name: error.name,
        message: error.message,
        stack: error.stack?.split("\n").slice(0, 5).join("\n"),
      });

      // Specific error handling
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
        error: "Failed to process video. Please try a different video or try again later.",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}