import { NextRequest, NextResponse } from "next/server";
import ytdl from "@distube/ytdl-core";

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    if (!ytdl.validateURL(url)) {
      return NextResponse.json({ error: "Invalid YouTube URL" }, { status: 400 });
    }

    console.log("Minimal API: Processing URL:", url);

    // Just get basic info first
    const basicInfo = await ytdl.getBasicInfo(url);
    const videoDetails = basicInfo.videoDetails;
    
    console.log("Basic info retrieved:", videoDetails.title);

    // Try to get full info with minimal options
    let formats: any[] = [];
    let fullInfo = null;
    
    try {
      fullInfo = await ytdl.getInfo(url);
      formats = fullInfo.formats || [];
      console.log("Full info retrieved, formats:", formats.length);
    } catch (error) {
      console.log("Could not get full info:", error instanceof Error ? error.message : 'Unknown');
    }

    // Create basic format options regardless of what we found
    const videoFormats = [
      { quality: "360p", height: 360, container: "mp4", itag: 18, hasAudio: true },
      { quality: "720p", height: 720, container: "mp4", itag: 22, hasAudio: true },
    ];

    const audioFormats = [
      { quality: "128kbps", container: "m4a", itag: 140, audioBitrate: 128 },
    ];

    // If we got actual formats, try to extract some real ones
    if (formats.length > 0) {
      console.log("Processing actual formats...");
      
      // Get some real video formats
      const realVideoFormats = formats
        .filter(f => f.hasVideo && f.container)
        .slice(0, 3)
        .map(f => ({
          quality: f.qualityLabel || `${f.height}p`,
          height: f.height || 360,
          container: f.container,
          itag: f.itag,
          hasAudio: f.hasAudio,
          real: true
        }));

      // Get some real audio formats  
      const realAudioFormats = formats
        .filter(f => f.hasAudio && !f.hasVideo && f.container)
        .slice(0, 2)
        .map(f => ({
          quality: f.audioBitrate ? `${f.audioBitrate}kbps` : "128kbps",
          container: f.container,
          itag: f.itag,
          audioBitrate: f.audioBitrate || 128,
          real: true
        }));

      if (realVideoFormats.length > 0) {
        videoFormats.splice(0, 0, ...realVideoFormats);
      }
      
      if (realAudioFormats.length > 0) {
        audioFormats.splice(0, 0, ...realAudioFormats);
      }
    }

    return NextResponse.json({
      title: videoDetails.title,
      duration: videoDetails.lengthSeconds,
      thumbnail: videoDetails.thumbnails?.[0]?.url,
      author: videoDetails.author?.name,
      videoFormats: videoFormats.slice(0, 4), // Limit to 4
      audioFormats: audioFormats.slice(0, 3), // Limit to 3
      method: "minimal",
      debug: {
        hasBasicInfo: true,
        hasFullInfo: fullInfo !== null,
        totalFormats: formats.length,
        message: "Minimal API with basic + fallback formats"
      }
    });

  } catch (error) {
    console.error("Minimal API error:", error);
    
    return NextResponse.json({
      error: "Failed to get video info",
      details: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 });
  }
}