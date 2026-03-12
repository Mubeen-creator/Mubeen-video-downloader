import { NextRequest, NextResponse } from "next/server";
import ytdl from "@distube/ytdl-core";

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    if (!ytdl.validateURL(url)) {
      return NextResponse.json(
        { error: "Invalid YouTube URL" },
        { status: 400 }
      );
    }

    console.log("Fetching info for URL:", url);

    const info = await ytdl.getInfo(url);
    const videoDetails = info.videoDetails;

    // Get available video formats (up to 1080p)
    const videoFormats = info.formats
      .filter(
        (format) =>
          format.hasVideo &&
          format.hasAudio &&
          format.height &&
          format.height <= 1080 &&
          format.container === "mp4" // Prefer mp4 for better compatibility
      )
      .map((format) => ({
        quality: format.qualityLabel || `${format.height}p`,
        height: format.height,
        container: format.container,
        itag: format.itag,
      }))
      .sort((a, b) => (b.height || 0) - (a.height || 0))
      .filter(
        (format, index, self) =>
          index === self.findIndex((f) => f.height === format.height)
      );

    // Get available audio formats
    const audioFormats = info.formats
      .filter(
        (format) =>
          format.hasAudio && !format.hasVideo && format.audioBitrate
      )
      .map((format) => ({
        quality: format.audioBitrate ? `${format.audioBitrate}kbps` : "Unknown",
        container: format.container,
        itag: format.itag,
        audioBitrate: format.audioBitrate,
      }))
      .sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0))
      .slice(0, 3); // Limit to top 3 audio qualities

    console.log("Video formats found:", videoFormats.length);
    console.log("Audio formats found:", audioFormats.length);

    return NextResponse.json({
      title: videoDetails.title,
      duration: videoDetails.lengthSeconds,
      thumbnail: videoDetails.thumbnails[0]?.url,
      author: videoDetails.author.name,
      videoFormats,
      audioFormats,
    });
  } catch (error) {
    console.error("Error fetching video info:", error);

    // More specific error messages
    if (error instanceof Error) {
      if (error.message.includes("Video unavailable")) {
        return NextResponse.json(
          { error: "Video is unavailable or private" },
          { status: 404 }
        );
      }
      if (error.message.includes("age-restricted")) {
        return NextResponse.json(
          { error: "Age-restricted videos are not supported" },
          { status: 403 }
        );
      }
      if (error.message.includes("extract")) {
        return NextResponse.json(
          {
            error:
              "Unable to extract video information. YouTube may have updated their system.",
          },
          { status: 503 }
        );
      }
    }

    return NextResponse.json(
      {
        error: "Failed to fetch video information. Please try again later.",
      },
      { status: 500 }
    );
  }
}
