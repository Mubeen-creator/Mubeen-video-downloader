'use client';

import { useState } from 'react';
import { VideoInfo, VideoFormat, AudioFormat } from '../lib/youtube-utils';
import VideoInfoCard from './VideoInfoCard';
import DownloadOptions from './DownloadOptions';
import TroubleshootingTips from './TroubleshootingTips';

export default function VideoDownloader() {
  const [url, setUrl] = useState('');
  const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [alternativeDownloading, setAlternativeDownloading] = useState(false);

  const isValidYouTubeUrl = (url: string) => {
    const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com\/(watch\?v=|embed\/|v\/)|youtu\.be\/)[\w-]+/;
    return youtubeRegex.test(url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    if (!isValidYouTubeUrl(url.trim())) {
      setError('Please enter a valid YouTube URL');
      return;
    }

    setLoading(true);
    setError('');
    setVideoInfo(null);

    try {
      // Try robust API first
      console.log('Trying robust video info API...');
      let response = await fetch('/api/video-info-robust', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: url.trim() }),
      });

      let data = await response.json();

      // If robust API fails, try enhanced API as fallback
      if (!response.ok) {
        console.log('Robust API failed, trying enhanced API...');
        response = await fetch('/api/video-info-enhanced', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ url: url.trim() }),
        });

        data = await response.json();

        // If enhanced API also fails, try minimal API
        if (!response.ok) {
          console.log('Enhanced API failed, trying minimal API...');
          response = await fetch('/api/video-info-minimal', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ url: url.trim() }),
          });

          data = await response.json();
        }
      }

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch video information');
      }

      console.log('Video info retrieved successfully using:', data.method);
      setVideoInfo(data);
      
      // Show helpful message if using fallback method
      if (data.warning || data.message) {
        setError(`Info: ${data.message || data.warning}`);
      }
      
    } catch (err) {
      console.error('Video info error:', err);
      setError(err instanceof Error ? err.message : 'An error occurred while fetching video information');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (format: VideoFormat | AudioFormat, type: 'video' | 'audio') => {
    try {
      setError(''); // Clear any previous errors
      
      // Try robust download API first
      console.log('Trying robust download API...');
      let response = await fetch('/api/download-robust', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url, format, type }),
      });

      // If robust API fails, try enhanced API as fallback
      if (!response.ok) {
        console.log('Robust download failed, trying enhanced API...');
        
        const endpoint = type === 'audio' && 'audioBitrate' in format 
          ? '/api/download-audio' 
          : '/api/download-enhanced';

        const body = type === 'audio' && 'audioBitrate' in format
          ? { url, quality: 'highestaudio' }
          : { url, format, type };

        response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        });
      }

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Download failed');
      }

      // Create download link
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      
      // Get filename from response headers or create one
      const contentDisposition = response.headers.get('content-disposition');
      let filename = contentDisposition
        ? contentDisposition.split('filename=')[1]?.replace(/"/g, '')
        : null;
      
      if (!filename) {
        const sanitizedTitle = videoInfo?.title.replace(/[^\w\s.-]/gi, '').trim() || 'download';
        filename = type === 'audio' 
          ? `${sanitizedTitle}_audio.mp3`
          : `${sanitizedTitle}_${format.quality || 'video'}.mp4`;
      }
      
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
      
      console.log(`${type === 'audio' ? 'Audio' : 'Video'} download started successfully!`);
      
    } catch (err) {
      console.error('Download error:', err);
      if (err instanceof Error) {
        setError(`Download failed: ${err.message}. Try using the alternative download options below.`);
      } else {
        setError('Download failed. Please try a different quality or use the alternative download options.');
      }
    }
  };

  const handleAlternativeDownload = async (type: 'video' | 'audio', quality: string = 'default') => {
    setAlternativeDownloading(true);
    setError('');
    
    try {
      const response = await fetch('/api/download-simple', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, type, quality })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Alternative download failed');
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      
      const contentDisposition = response.headers.get('content-disposition');
      const filename = contentDisposition
        ? contentDisposition.split('filename=')[1]?.replace(/"/g, '')
        : `download_${quality}_${type}.${type === 'audio' ? 'mp3' : 'mp4'}`;
      
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
      
    } catch (err) {
      console.error('Alternative download error:', err);
      setError(err instanceof Error ? err.message : 'Alternative download failed');
    } finally {
      setAlternativeDownloading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="url" className="block text-sm font-medium text-gray-700 mb-2">
              YouTube URL
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                id="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black font-bold"
                required
              />
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Loading...' : 'Get Info'}
              </button>
            </div>
          </div>
        </form>

        {error && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-md">
            <p className="text-red-600">{error}</p>
            <TroubleshootingTips error={error} />
          </div>
        )}
      </div>

      {videoInfo && (
        <>
          <VideoInfoCard videoInfo={videoInfo} />
          <DownloadOptions 
            videoInfo={videoInfo} 
            onDownload={handleDownload}
          />
        </>
      )}
    </div>
  );
}