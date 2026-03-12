# YouTube Downloader API Documentation

## Overview
This backend provides REST API endpoints for downloading YouTube videos and audio with quality options up to 1080p.

## Dependencies
- `ytdl-core`: YouTube video information and streaming
- `fluent-ffmpeg`: Audio format conversion
- Next.js API routes for server-side handling

## API Endpoints

### 1. Get Video Information
**Endpoint:** `POST /api/video-info`

**Description:** Retrieves video metadata and available formats

**Request Body:**
```json
{
  "url": "https://www.youtube.com/watch?v=VIDEO_ID"
}
```

**Response:**
```json
{
  "title": "Video Title",
  "duration": "300",
  "thumbnail": "https://thumbnail-url.jpg",
  "author": "Channel Name",
  "videoFormats": [
    {
      "quality": "1080p",
      "height": 1080,
      "container": "mp4",
      "itag": 137
    }
  ],
  "audioFormats": [
    {
      "quality": "128kbps",
      "container": "mp4",
      "itag": 140,
      "audioBitrate": 128
    }
  ]
}
```

### 2. Download Video/Audio
**Endpoint:** `POST /api/download`

**Description:** Downloads video or audio in specified format

**Request Body:**
```json
{
  "url": "https://www.youtube.com/watch?v=VIDEO_ID",
  "format": {
    "quality": "720p",
    "container": "mp4",
    "itag": 136
  },
  "type": "video" // or "audio"
}
```

**Response:** File stream with appropriate headers

### 3. Download Audio (MP3)
**Endpoint:** `POST /api/download-audio`

**Description:** Downloads audio and converts to MP3 format

**Request Body:**
```json
{
  "url": "https://www.youtube.com/watch?v=VIDEO_ID",
  "quality": "highestaudio" // optional, defaults to "highestaudio"
}
```

**Response:** MP3 file stream

### 4. Get Available Qualities
**Endpoint:** `POST /api/qualities`

**Description:** Gets available video and audio qualities without downloading

**Request Body:**
```json
{
  "url": "https://www.youtube.com/watch?v=VIDEO_ID"
}
```

**Response:**
```json
{
  "videoQualities": [
    {
      "quality": "1080p",
      "height": 1080,
      "fps": 30,
      "container": "mp4",
      "itag": 137,
      "filesize": "50000000"
    }
  ],
  "audioQualities": [
    {
      "quality": "128kbps",
      "container": "mp4",
      "itag": 140,
      "audioBitrate": 128,
      "filesize": "5000000"
    }
  ]
}
```

## Supported Video Qualities
- 1080p (Full HD)
- 720p (HD)
- 480p (SD)
- 360p
- 240p
- 144p

## Audio Options
- High quality audio extraction
- MP3 conversion with 128kbps bitrate
- Original audio formats (m4a, webm)

## Error Handling
All endpoints return appropriate HTTP status codes:
- 200: Success
- 400: Bad request (invalid URL, missing parameters)
- 500: Server error

## Installation
```bash
npm install ytdl-core fluent-ffmpeg
npm install --save-dev @types/fluent-ffmpeg
```

## Usage Example
```javascript
// Get video info
const response = await fetch('/api/video-info', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ url: 'https://youtube.com/watch?v=...' })
});

// Download video
const downloadResponse = await fetch('/api/download', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url: 'https://youtube.com/watch?v=...',
    format: { quality: '720p', container: 'mp4', itag: 136 },
    type: 'video'
  })
});
```