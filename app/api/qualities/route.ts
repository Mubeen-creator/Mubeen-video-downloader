import { NextRequest, NextResponse } from 'next/server';
import ytdl from '@distube/ytdl-core';

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    if (!ytdl.validateURL(url)) {
      return NextResponse.json({ error: 'Invalid YouTube URL' }, { status: 400 });
    }

    const info = await ytdl.getInfo(url);

    // Get video qualities (up to 1080p)
    const videoQualities = info.formats
      .filter(format => 
        format.hasVideo && 
        format.hasAudio && 
        format.height && 
        format.height <= 1080
      )
      .map(format => ({
        quality: format.qualityLabel || `${format.height}p`,
        height: format.height,
        fps: format.fps,
        container: format.container,
        itag: format.itag,
        filesize: format.contentLength
      }))
      .sort((a, b) => (b.height || 0) - (a.height || 0))
      .filter((format, index, self) => 
        index === self.findIndex(f => f.height === format.height)
      );

    // Get audio qualities
    const audioQualities = info.formats
      .filter(format => 
        format.hasAudio && 
        !format.hasVideo &&
        format.audioBitrate
      )
      .map(format => ({
        quality: `${format.audioBitrate}kbps`,
        container: format.container,
        itag: format.itag,
        audioBitrate: format.audioBitrate,
        filesize: format.contentLength
      }))
      .sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0))
      .slice(0, 3); // Limit to top 3 audio qualities

    return NextResponse.json({
      videoQualities,
      audioQualities
    });

  } catch (error) {
    console.error('Error fetching qualities:', error);
    return NextResponse.json(
      { error: 'Failed to fetch available qualities' }, 
      { status: 500 }
    );
  }
}