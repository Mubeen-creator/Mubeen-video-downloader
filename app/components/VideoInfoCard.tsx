'use client';

import { VideoInfo } from '../lib/youtube-utils';

interface VideoInfoCardProps {
  videoInfo: VideoInfo & { warning?: string; info?: string; debug?: any };
}

export default function VideoInfoCard({ videoInfo }: VideoInfoCardProps) {
  const formatDuration = (seconds: string) => {
    const duration = parseInt(seconds);
    const hours = Math.floor(duration / 3600);
    const minutes = Math.floor((duration % 3600) / 60);
    const secs = duration % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
      <div className="flex flex-col md:flex-row gap-6">
        <div className="md:w-1/3">
          <img
            src={videoInfo.thumbnail}
            alt={videoInfo.title}
            className="w-full rounded-lg shadow-md"
          />
        </div>
        <div className="md:w-2/3">
          <h2 className="text-xl font-bold text-gray-800 mb-2">
            {videoInfo.title}
          </h2>
          <div className="space-y-2 text-gray-600">
            <p>
              <span className="font-medium">Channel:</span> {videoInfo.author}
            </p>
            <p>
              <span className="font-medium">Duration:</span> {formatDuration(videoInfo.duration)}
            </p>
            <p>
              <span className="font-medium">Available Formats:</span> {videoInfo.videoFormats.length} video, {videoInfo.audioFormats.length} audio
            </p>
            {(videoInfo as any).qualityNote && (
              <p>
                <span className="font-medium">Quality Info:</span> 
                <span className={`${(videoInfo as any).qualityNote?.includes('1080p') ? 'text-green-600 font-semibold' : 'text-gray-600'}`}>
                  {' '}{(videoInfo as any).qualityNote}
                </span>
              </p>
            )}
          </div>
          {videoInfo.warning && (
            <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
              <p className="text-yellow-800 text-sm">
                <span className="font-medium">⚠️ Warning:</span> {videoInfo.warning}
              </p>
            </div>
          )}
          {videoInfo.info && (
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
              <p className="text-blue-800 text-sm">
                <span className="font-medium">ℹ️ Info:</span> {videoInfo.info}
              </p>
            </div>
          )}
          {(videoInfo as any).suggestions && (videoInfo as any).suggestions.length > 0 && (
            <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-md">
              <p className="text-green-800 text-sm font-medium mb-2">
                💡 Quality Tips:
              </p>
              <ul className="list-disc list-inside space-y-1 text-green-700">
                {(videoInfo as any).suggestions.map((suggestion: string, index: number) => (
                  <li key={index}>{suggestion}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}