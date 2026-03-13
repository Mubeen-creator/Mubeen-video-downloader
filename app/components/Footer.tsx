'use client';

export default function Footer() {
  return (
    <footer className="bg-white border-t border-gray-200 mt-12">
      <div className="container mx-auto px-4 py-6">
        <div className="text-center text-gray-600">
          <p className="mb-2">
            YouTube Video Downloader - Download videos up to 1080p and audio in high quality
          </p>
          <p className="text-sm text-blue-600 font-semibold mb-3">
            Created by Mubeen
          </p>
          <div className="flex justify-center space-x-6 text-sm">
            <span>✓ Up to 1080p video quality</span>
            <span>✓ High-quality audio extraction</span>
            <span>✓ MP3 conversion</span>
            <span>✓ Fast downloads</span>
          </div>
          <p className="text-xs mt-4 text-gray-500">
            Please respect copyright laws and YouTube's terms of service when downloading content.
          </p>
        </div>
      </div>
    </footer>
  );
}