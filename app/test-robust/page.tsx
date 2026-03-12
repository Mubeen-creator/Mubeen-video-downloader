"use client";

import { useState } from "react";

export default function TestRobustPage() {
  const [testResult, setTestResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const testRobustAPI = async () => {
    setLoading(true);
    try {
      const testUrl = "https://youtu.be/XTc4IV2razU?si=phKB8zMDZePCMG4I"; // The failing video
      const response = await fetch("/api/video-info-robust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: testUrl }),
      });
      const data = await response.json();
      setTestResult(data);
    } catch (error) {
      setTestResult({
        status: "error",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setLoading(false);
    }
  };

  const testFormatChecker = async () => {
    setLoading(true);
    try {
      const testUrl = "https://youtu.be/XTc4IV2razU?si=phKB8zMDZePCMG4I"; // The failing video
      const response = await fetch("/api/check-formats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: testUrl }),
      });
      const data = await response.json();
      setTestResult(data);
    } catch (error) {
      setTestResult({
        status: "error",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setLoading(false);
    }
  };

  const testRobustDownload = async (type: 'video' | 'audio') => {
    setLoading(true);
    try {
      const testUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
      const format = type === 'video' 
        ? { quality: "360p", height: 360, container: "mp4", itag: 18, hasAudio: true }
        : { quality: "128kbps", container: "m4a", itag: 140, audioBitrate: 128 };
        
      const response = await fetch("/api/download-robust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: testUrl, format, type }),
      });
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `test_${type}.${type === 'video' ? 'mp4' : 'm4a'}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        
        setTestResult({
          status: "success",
          message: `${type} download started successfully!`
        });
      } else {
        const errorData = await response.json();
        setTestResult({
          status: "error",
          message: errorData.error || "Download failed"
        });
      }
    } catch (error) {
      setTestResult({
        status: "error",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">Robust API Test Page</h1>

        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Test Robust APIs</h2>

          <div className="space-y-4">
            <button
              onClick={testRobustAPI}
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "Testing..." : "Test Robust Video Info API"}
            </button>

            <button
              onClick={() => testRobustDownload('video')}
              disabled={loading}
              className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 ml-4"
            >
              {loading ? "Testing..." : "Test Robust Video Download"}
            </button>

            <button
              onClick={() => testRobustDownload('audio')}
              disabled={loading}
              className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700 disabled:opacity-50 ml-4"
            >
              {loading ? "Testing..." : "Test Robust Audio Download"}
            </button>
          </div>
        </div>

        {testResult !== null && (
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold mb-4">Test Result</h3>
            <pre className="bg-gray-100 p-4 rounded overflow-auto text-sm">
              {JSON.stringify(testResult, null, 2)}
            </pre>
          </div>
        )}

        <div className="bg-white rounded-lg shadow p-6 mt-6">
          <h3 className="text-lg font-semibold mb-4">
            Robust API Features
          </h3>
          <div className="space-y-4 text-sm">
            <div>
              <h4 className="font-medium text-green-600">
                Multiple Extraction Methods
              </h4>
              <p className="text-gray-600">
                The robust APIs try yt-dlp first, then fall back to enhanced ytdl-core methods with custom headers and user agents.
              </p>
            </div>

            <div>
              <h4 className="font-medium text-blue-600">
                Better Error Handling
              </h4>
              <p className="text-gray-600">
                Provides detailed error messages and suggestions for troubleshooting.
              </p>
            </div>

            <div>
              <h4 className="font-medium text-purple-600">
                Fallback Support
              </h4>
              <p className="text-gray-600">
                If one method fails, automatically tries alternative approaches.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}