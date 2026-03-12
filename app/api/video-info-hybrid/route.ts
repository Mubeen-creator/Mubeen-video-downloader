import { NextRequest, NextResponse } from "next/server";
import ytdl from "@distube/ytdl-core";
import youtubedl from "youtube-dl-exec";

interface YtDlpInfo {
  title: string;
  duration: number;
  thumbnail: string;
  uploader?: string;
  channel?: string;
  formats?: any[];
}

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    console.log("Hybrid API: Processing URL:", url);

    // First try ytdl-core (faster when it works)
    console.log("Trying ytdl-core first...");
    try {
      if (ytdl.validateURL(url)) {
        const basicInfo = await ytdl.getBasicInfo(url);
        console.log(
          "ytdl-core basic info success:",
          basicInfo.videoDetails.title
        );

        // Try to get formats
        try {
          const info = await ytdl.getInfo(url);
          const formats = info.formats || [];

          if (formats.length > 0) {
            console.log("ytdl-core formats found:", formats.length);

            // Process formats using ytdl-core
            const videoFormats = formats
              .filter((f) => f.hasVideo && f.container && f.height)
              .map((f) => ({
                quality: f.qualityLabel || `${f.height}p`,
                height: f.height,
                container: f.container,
                itag: f.itag,
                hasAudio: f.hasAudio,
                filesize: f.contentLength,
              }))
              .sort((a, b) => {
                const aHeight = a.height || 0;
                const bHeight = b.height || 0;
                return bHeight - aHeight;
              })
              .filter(
                (format, index, self) =>
                  index === self.findIndex((f) => f.height === format.height)
              )
              .slice(0, 6);

            const audioFormats = formats
              .filter((f) => f.hasAudio && !f.hasVideo && f.container)
              .map((f) => ({
                quality: f.audioBitrate ? `${f.audioBitrate}kbps` : "128kbps",
                container: f.container,
                itag: f.itag,
                audioBitrate: f.audioBitrate || 128,
                filesize: f.contentLength,
              }))
              .sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0))
              .slice(0, 4);

            if (videoFormats.length > 0 || audioFormats.length > 0) {
              console.log("✅ ytdl-core success - returning results");
              return NextResponse.json({
                title: basicInfo.videoDetails.title,
                duration: basicInfo.videoDetails.lengthSeconds,
                thumbnail: basicInfo.videoDetails.thumbnails?.[0]?.url,
                author: basicInfo.videoDetails.author?.name,
                videoFormats,
                audioFormats,
                method: "ytdl-core",
                debug: {
                  totalFormats: formats.length,
                  videoFormatsFound: videoFormats.length,
                  audioFormatsFound: audioFormats.length,
                  extractionMethod: "ytdl-core-success",
                },
              });
            }
          }
        } catch (formatError) {
          console.log(
            "ytdl-core format extraction failed:",
            formatError instanceof Error ? formatError.message : "Unknown"
          );
        }
      }
    } catch (ytdlError) {
      console.log(
        "ytdl-core failed:",
        ytdlError instanceof Error ? ytdlError.message : "Unknown"
      );
    }

    // Fallback to yt-dlp
    console.log("Falling back to yt-dlp...");
    try {
      const info = await youtubedl(url, {
        dumpSingleJson: true,
        noCheckCertificates: true,
        noWarnings: true,
        preferFreeFormats: true,
        addHeader: [
          "referer:youtube.com",
          "user-agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        ],
      }) as YtDlpInfo;

      console.log("yt-dlp info retrieved:", {
        title: info.title,
        duration: info.duration,
        formatCount: info.formats?.length || 0,
      });

      const formats = info.formats || [];

      // Process yt-dlp formats
      const videoFormats = formats
        .filter(
          (format: any) =>
            format.vcodec && format.vcodec !== "none" && format.height
        )
        .map((format: any) => ({
          quality: `${format.height}p`,
          height: format.height,
          container: format.ext || "mp4",
          itag: format.format_id,
          hasAudio: format.acodec && format.acodec !== "none",
          filesize: format.filesize,
          source: "yt-dlp",
        }))
        .sort((a: any, b: any) => {
          const aHeight = a.height || 0;
          const bHeight = b.height || 0;
          return bHeight - aHeight;
        })
        .filter(
          (format: any, index: number, self: any[]) =>
            index === self.findIndex((f) => f.height === format.height)
        )
        .slice(0, 6);

      const audioFormats = formats
        .filter(
          (format: any) =>
            format.acodec &&
            format.acodec !== "none" &&
            (!format.vcodec || format.vcodec === "none")
        )
        .map((format: any) => ({
          quality: format.abr ? `${format.abr}kbps` : "128kbps",
          container: format.ext || "m4a",
          itag: format.format_id,
          audioBitrate: format.abr || 128,
          filesize: format.filesize,
          source: "yt-dlp",
        }))
        .sort((a: any, b: any) => (b.audioBitrate || 0) - (a.audioBitrate || 0))
        .slice(0, 4);

      console.log("✅ yt-dlp success - returning results");
      return NextResponse.json({
        title: info.title,
        duration: info.duration,
        thumbnail: info.thumbnail,
        author: info.uploader || info.channel,
        videoFormats,
        audioFormats,
        method: "yt-dlp-fallback",
        debug: {
          totalFormats: formats.length,
          videoFormatsFound: videoFormats.length,
          audioFormatsFound: audioFormats.length,
          extractionMethod: "yt-dlp-fallback",
        },
      });
    } catch (ytdlpError) {
      console.log(
        "yt-dlp also failed:",
        ytdlpError instanceof Error ? ytdlpError.message : "Unknown"
      );

      return NextResponse.json(
        {
          error: "Both extraction methods failed",
          details: {
            ytdlCore: "Failed to find playable formats",
            ytdlp:
              ytdlpError instanceof Error
                ? ytdlpError.message
                : "Unknown error",
          },
          suggestions: [
            "This video may have strong download restrictions",
            "Try a different video",
            "Check if the video is public and accessible",
          ],
        },
        { status: 422 }
      );
    }
  } catch (error) {
    console.error("Hybrid API error:", error);

    return NextResponse.json(
      {
        error: "Failed to process video",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}