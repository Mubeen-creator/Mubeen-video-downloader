'use client';

import { useState } from 'react';
import { VideoInfo, VideoFormat, AudioFormat } from '../lib/youtube-utils';

interface DownloadOptionsProps {
  videoInfo: VideoInfo;
  onDownload: (format: VideoFormat | AudioFormat, type: 'video' | 'audio') => Promise<void>;
}

export default function DownloadOptions({ videoInfo, onDownload }: DownloadOptionsProps) {
  const [activeTab, setActiveTab] = useState<'video' | 'audio'>('video');
  const [downloading, setDownloading] = useState<string | null>(null);

  const getQualityBadgeColor = (quality: string, height?: number) => {
    // Enhanced badge colors with 1080p priority
    if (height === 1080 || quality.includes('1080')) return 'bg-green-100 text-green-800 border-2 border-green-600';
    if (height === 1440 || quality.includes('1440') || height === 2160 || quality.includes('2160')) return 'bg-purple-100 text-purple-800 border-2 border-purple-600';
    if (height === 720 || quality.includes('720')) return 'bg-blue-100 text-blue-800';
    if (height === 480 || quality.includes('480')) return 'bg-yellow-100 text-yellow-800';
    return 'bg-gray-100 text-gray-800';
  };

  const getRecommendedLabel = (format: VideoFormat) => {
    // Recommend highest quality first, then best with audio
    if (format.height === 2160) return 'Ultra HD 4K';
    if (format.height === 1440) return '2K Quality';
    if (format.height === 1080) return 'Best Full HD';
    if (format.height === 720 && format.hasAudio) return 'Recommended HD';
    if (format.height === 720) return 'HD Quality';
    if (format.hasAudio && format.height! >= 360) return 'Good';
    return null;
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex border-b border-gray-200 mb-6">
        <button
          onClick={() => setActiveTab('video')}
          className={`px-4 py-2 font-medium text-sm ${activeTab === 'video'
              ? 'text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-500 hover:text-gray-700'
            }`}
        >
          Video Downloads
        </button>
        <button
          onClick={() => setActiveTab('audio')}
          className={`px-4 py-2 font-medium text-sm ${activeTab === 'audio'
              ? 'text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-500 hover:text-gray-700'
            }`}
        >
          Audio Downloads
        </button>
      </div>

      {activeTab === 'video' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-800">
              Video Formats (up to 2160p/4K)
            </h3>
            {videoInfo.videoFormats.some(f => f.height === 2160) && (
              <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-full font-medium">
                ✓ 4K (2160p) Available
              </span>
            )}
            {videoInfo.videoFormats.some(f => f.height === 1080) && !videoInfo.videoFormats.some(f => f.height === 2160) && (
              <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full font-medium">
                ✓ 1080p Available
              </span>
            )}
          </div>
          {videoInfo.videoFormats.length === 0 ? (
            <div className="p-4 border border-gray-200 rounded-lg bg-gray-50">
              <p className="text-gray-500 text-center">
                No video formats available for this video. Try the audio download option below.
              </p>
            </div>
          ) : (
            videoInfo.videoFormats.map((format) => {
              const downloadId = `video-${format.itag}`;
              const isDownloading = downloading === downloadId;
              const recommendedLabel = getRecommendedLabel(format);

              return (
                <div
                  key={format.itag}
                  className={`flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 ${format.height === 1080 ? 'border-green-300 bg-green-50' : 'border-gray-200'
                    }`}
                >
                  <div className="flex items-center space-x-3">
                    <span className={`px-3 py-1.5 rounded-full text-sm font-bold ${getQualityBadgeColor(format.quality, format.height)}`}>
                      {format.quality}
                    </span>
                    <span className="text-gray-600">
                      {format.container.toUpperCase()}
                    </span>
                    {format.width && format.height && (
                      <span className="text-sm text-gray-500">
                        {format.width}×{format.height}
                      </span>
                    )}
                    {format.hasAudio && (
                      <span className="text-xs text-green-600 bg-green-100 px-2 py-1 rounded">
                        With Audio
                      </span>
                    )}
                    {!format.hasAudio && (
                      <span className="text-xs text-orange-600 bg-orange-100 px-2 py-1 rounded">
                        Video Only
                      </span>
                    )}
                    {recommendedLabel && (
                      <span className={`text-xs px-2 py-1 rounded font-medium ${recommendedLabel === 'Ultra HD 4K' ? 'bg-purple-200 text-purple-800' :
                          recommendedLabel === '2K Quality' ? 'bg-indigo-200 text-indigo-800' :
                            recommendedLabel === 'Best Full HD' ? 'bg-green-200 text-green-800' :
                              recommendedLabel === 'Recommended HD' ? 'bg-blue-200 text-blue-800' :
                                'bg-gray-200 text-gray-700'
                        }`}>
                        ★ {recommendedLabel}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={async () => {
                      setDownloading(downloadId);
                      await onDownload(format, 'video');
                      setDownloading(null);
                    }}
                    disabled={isDownloading}
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isDownloading ? (
                      <span className="flex items-center space-x-2">
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        <span>Downloading...</span>
                      </span>
                    ) : (
                      'Download'
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === 'audio' && (
        <div className="space-y-3">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">
            Audio Formats
          </h3>

          {/* High Quality MP3 Option */}
          <div className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 bg-blue-50">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                  High Quality MP3
                </span>
                <span className="text-gray-600">MP3</span>
                <span className="text-sm text-gray-500">128kbps</span>
                <span className="text-xs text-blue-600 font-medium">Recommended</span>
              </div>
              <button
                onClick={async () => {
                  setDownloading('audio-mp3');
                  await onDownload({ quality: 'High Quality', container: 'mp3', itag: 0, audioBitrate: 128 }, 'audio');
                  setDownloading(null);
                }}
                disabled={downloading === 'audio-mp3'}
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {downloading === 'audio-mp3' ? (
                  <span className="flex items-center space-x-2">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Converting...</span>
                  </span>
                ) : (
                  'Download MP3'
                )}
              </button>
            </div>
          </div>

          {/* Original Audio Formats */}
          {videoInfo.audioFormats.length === 0 ? (
            <div className="p-4 border border-gray-200 rounded-lg bg-gray-50">
              <p className="text-gray-500 text-center">
                No additional audio formats available. Use the MP3 option above.
              </p>
            </div>
          ) : (
            videoInfo.audioFormats.slice(0, 3).map((format) => {
              const downloadId = `audio-${format.itag}`;
              const isDownloading = downloading === downloadId;

              return (
                <div
                  key={format.itag}
                  className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50"
                >
                  <div className="flex items-center space-x-3">
                    <span className="px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                      {format.quality}
                    </span>
                    <span className="text-gray-600">
                      {format.container.toUpperCase()}
                    </span>
                    {format.audioBitrate && (
                      <span className="text-sm text-gray-500">
                        {format.audioBitrate}kbps
                      </span>
                    )}
                  </div>
                  <button
                    onClick={async () => {
                      setDownloading(downloadId);
                      await onDownload(format, 'audio');
                      setDownloading(null);
                    }}
                    disabled={isDownloading}
                    className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isDownloading ? (
                      <span className="flex items-center space-x-2">
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        <span>Downloading...</span>
                      </span>
                    ) : (
                      'Download'
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Alternative Download Methods */}
      <div className="mt-8 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
        <h3 className="text-lg font-semibold text-yellow-800 mb-3">
          Alternative Download Methods
        </h3>
        <p className="text-sm text-yellow-700 mb-4">
          If the above downloads fail, try these alternative methods that use different extraction techniques:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button
            onClick={() => window.open(`/api/download-ytdlp?url=${encodeURIComponent(window.location.href.includes('url=') ? new URLSearchParams(window.location.search).get('url') || '' : '')}&type=video&format=best`, '_blank')}
            className="px-4 py-2 bg-orange-600 text-white rounded-md hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2"
          >
            Download Video (YT-DLP)
          </button>

          <button
            onClick={() => window.open(`/api/download-ytdlp?url=${encodeURIComponent(window.location.href.includes('url=') ? new URLSearchParams(window.location.search).get('url') || '' : '')}&type=audio&format=bestaudio`, '_blank')}
            className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2"
          >
            Download Audio (YT-DLP)
          </button>
        </div>

        <div className="mt-3 text-xs text-yellow-600">
          <p>• YT-DLP method requires yt-dlp to be installed on the server</p>
          <p>• These methods may work when standard downloads fail</p>
          <p>• Downloads will start automatically if successful</p>
        </div>
      </div>
    </div>
  );
}