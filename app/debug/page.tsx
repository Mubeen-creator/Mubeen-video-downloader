"use client";

import { useState } from "react";

export default function DebugPage() {
  const [testResult, setTestResult] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);

  const runTest = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/test");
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

  const testMinimalAPI = async () => {
    setLoading(true);
    try {
      const testUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
      const response = await fetch("/api/video-info-minimal", {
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

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">Debug Page</h1>

        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">API Tests</h2>

          <div className="space-y-4">
            <button
              onClick={runTest}
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "Testing..." : "Test Basic API"}
            </button>

            <button
              onClick={testMinimalAPI}
              disabled={loading}
              className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700 disabled:opacity-50 ml-4"
            >
              {loading ? "Testing..." : "Test Minimal API"}
            </button>

            <button
              onClick={async () => {
                setLoading(true);
                try {
                  const testUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
                  const response = await fetch("/api/video-info-hybrid", {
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
              }}
              disabled={loading}
              className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 disabled:opacity-50 ml-4"
            >
              {loading ? "Testing..." : "Test Hybrid API"}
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
            Common Issues & Solutions
          </h3>
          <div className="space-y-4 text-sm">
            <div>
              <h4 className="font-medium text-red-600">
                Error: "Could not extract functions&quot;
              </h4>
              <p className="text-gray-600">
                This usually means YouTube has updated their player code. The
                @distube/ytdl-core package should handle this better than the
                original ytdl-core.
              </p>
            </div>

            <div>
              <h4 className="font-medium text-red-600">
                Error: &quot;Video unavailable&quot;
              </h4>
              <p className="text-gray-600">
                The video might be private, deleted, or region-restricted.
              </p>
            </div>

            <div>
              <h4 className="font-medium text-green-600">Working Solutions</h4>
              <ul className="text-gray-600 list-disc list-inside">
                <li>Use public, non-age-restricted videos</li>
                <li>Try shorter videos first</li>
                <li>Check if the video plays normally in a browser</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
