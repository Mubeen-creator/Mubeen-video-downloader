import { NextRequest, NextResponse } from "next/server";
import youtubedl from "youtube-dl-exec";

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    console.log("Format Checker: Processing URL:", url);

    try {
      // Get available formats using yt-dlp
      const formatsOutput = await youtubedl(url, {
        listFormats: true,
        noCheckCertificates: true,
        noWarnings: true
      });

      console.log("Available formats:", formatsOutput);

      // Also get detailed info
      const info = await youtubedl(url, {
        dumpSingleJson: true,
        noCheckCertificates: true,
        noWarnings: true
      });

      if (typeof info === 'string') {
        throw new Error('Unexpected string response from yt-dlp');
      }

      const formats = info.formats || [];
      
      // Analyze available formats
      const videoFormats = formats
        .filter((format: any) => format.vcodec && format.vcodec !== 'none' && format.height)
        .map((format: any) => ({
          format_id: format.format_id,
          quality: `${format.height}p`,
          height: format.height,
          ext: format.ext,
          vcodec: format.vcodec,
          acodec: format.acodec,
          filesize: format.filesize,
          hasAudio: format.acodec && format.acodec !== 'none'
        }))
        .sort((a: any, b: any) => (b.height || 0) - (a.height || 0));

      const audioFormats = formats
        .filter((format: any) => format.acodec && format.acodec !== 'none' && (!format.vcodec || format.vcodec === 'none'))
        .map((format: any) => ({
          format_id: format.format_id,
          quality: format.abr ? `${format.abr}kbps` : 'unknown',
          ext: format.ext,
          acodec: format.acodec,
          abr: format.abr,
          filesize: format.filesize
        }))
        .sort((a: any, b: any) => (b.abr || 0) - (a.abr || 0));

      return NextResponse.json({
        title: info.title,
        duration: info.duration,
        totalFormats: formats.length,
        videoFormats,
        audioFormats,
        rawFormatsOutput: formatsOutput,
        recommendedDownloadCommands: {
          bestVideo: `yt-dlp -f "best[height<=720]" "${url}"`,
          bestAudio: `yt-dlp -f "bestaudio" "${url}"`,
          specificVideo720: videoFormats.find((f: any) => f.height <= 720)?.format_id 
            ? `yt-dlp -f "${videoFormats.find((f: any) => f.height <= 720)?.format_id}" "${url}"`
            : 'No 720p format available',
          specificVideo480: videoFormats.find((f: any) => f.height <= 480)?.format_id 
            ? `yt-dlp -f "${videoFormats.find((f: any) => f.height <= 480)?.format_id}" "${url}"`
            : 'No 480p format available'
        }
      });

    } catch (error) {
      console.error("Format check error:", error);
      return NextResponse.json({
        error: "Failed to check formats",
        details: error instanceof Error ? error.message : "Unknown error",
        suggestion: "Make sure yt-dlp is installed and the video is accessible"
      }, { status: 500 });
    }

  } catch (error) {
    console.error("Format checker API error:", error);
    return NextResponse.json({
      error: "Failed to process request",
      details: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 });
  }
}