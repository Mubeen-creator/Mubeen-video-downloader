'use client';

import { useState } from 'react';
import VideoDownloader from './components/VideoDownloader';
import ErrorBoundary from './components/ErrorBoundary';
import Footer from './components/Footer';

export default function Home() {
  return (
    <ErrorBoundary>
      <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="container mx-auto px-4 py-8">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-800 mb-2">
              YouTube Video Downloader
            </h1>
            <p className="text-gray-600">
              Download YouTube videos in 1080p quality or higher with enhanced format selection
            </p>
            <p className="text-sm text-blue-600 mt-3 font-medium">
              Powered by Mubeen
            </p>
          </div>
          <VideoDownloader />
        </div>
        <Footer />
      </main>
    </ErrorBoundary>
  );
}