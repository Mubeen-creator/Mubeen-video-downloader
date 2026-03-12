export interface VideoFormat {
  quality: string;
  height?: number;
  width?: number;
  container: string;
  itag: number;
  hasAudio?: boolean;
}

export interface AudioFormat {
  quality: string;
  container: string;
  itag: number;
  audioBitrate?: number;
}

export interface VideoInfo {
  title: string;
  duration: string;
  thumbnail: string;
  author: string;
  videoFormats: VideoFormat[];
  audioFormats: AudioFormat[];
}

export const SUPPORTED_VIDEO_QUALITIES = [
  { label: '2160p (4K)', height: 2160 },
  { label: '1440p (2K)', height: 1440 },
  { label: '1080p', height: 1080 },
  { label: '720p', height: 720 },
  { label: '480p', height: 480 },
  { label: '360p', height: 360 },
  { label: '240p', height: 240 },
  { label: '144p', height: 144 }
];

export const AUDIO_QUALITIES = [
  { label: 'High Quality', value: 'highestaudio' },
  { label: 'Medium Quality', value: 'lowestaudio' }
];

export function formatDuration(seconds: string): string {
  const duration = parseInt(seconds);
  const hours = Math.floor(duration / 3600);
  const minutes = Math.floor((duration % 3600) / 60);
  const secs = duration % 60;

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

export function sanitizeFilename(filename: string): string {
  return filename.replace(/[^\w\s.-]/gi, '').trim();
}