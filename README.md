# YouTube Video Downloader

A modern, full-stack YouTube video downloader built with Next.js, React, and TypeScript. Download YouTube videos up to 1080p quality or extract high-quality audio.

## Features

- 🎥 **Video Downloads**: Support for video qualities up to 1080p (1080p, 720p, 480p, 360p, 240p, 144p)
- 🎵 **Audio Downloads**: High-quality audio extraction with MP3 conversion
- 🚀 **Fast Performance**: Streaming downloads to handle large files efficiently
- 📱 **Responsive Design**: Works on desktop and mobile devices
- 🎨 **Modern UI**: Clean, intuitive interface built with Tailwind CSS
- ⚡ **Real-time Processing**: Get video information and download options instantly

## Tech Stack

### Frontend
- **Next.js 16** - React framework with App Router
- **React 19** - UI library
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling

### Backend
- **Next.js API Routes** - Server-side API endpoints
- **ytdl-core** - YouTube video information and streaming
- **fluent-ffmpeg** - Audio format conversion

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd youtube-video-downloader
```

2. Install dependencies:
```bash
npm install
```

3. Run the development server:
```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

1. **Enter YouTube URL**: Paste any valid YouTube video URL into the input field
2. **Get Video Info**: Click "Get Info" to fetch video details and available formats
3. **Choose Format**: Select from available video qualities (up to 1080p) or audio options
4. **Download**: Click the download button for your preferred format

### Supported URL Formats
- `https://www.youtube.com/watch?v=VIDEO_ID`
- `https://youtu.be/VIDEO_ID`
- `https://youtube.com/embed/VIDEO_ID`

## API Endpoints

### POST `/api/video-info`
Get video metadata and available formats.

### POST `/api/download`
Download video or audio in specified format.

### POST `/api/download-audio`
Download audio and convert to MP3 format.

### POST `/api/qualities`
Get available video and audio qualities.

## Build for Production

```bash
npm run build
npm start
```

## Development

```bash
npm run dev    # Start development server
npm run build  # Build for production
npm run lint   # Run ESLint
```

## File Structure

```
├── app/
│   ├── api/                 # API routes
│   │   ├── video-info/      # Get video information
│   │   ├── download/        # Download video/audio
│   │   ├── download-audio/  # Download MP3 audio
│   │   └── qualities/       # Get available qualities
│   ├── components/          # React components
│   │   ├── VideoDownloader.tsx
│   │   ├── VideoInfoCard.tsx
│   │   ├── DownloadOptions.tsx
│   │   └── ...
│   ├── lib/                 # Utility functions
│   └── globals.css          # Global styles
├── public/                  # Static assets
└── package.json
```

## Features in Detail

### Video Downloads
- Supports all YouTube video qualities up to 1080p
- Maintains original video and audio quality
- Multiple format options (MP4, WebM)
- Efficient streaming for large files

### Audio Downloads
- High-quality audio extraction
- MP3 conversion with 128kbps bitrate
- Original audio format preservation
- Fast processing with FFmpeg

### User Interface
- Clean, modern design
- Responsive layout for all devices
- Real-time download progress
- Error handling and user feedback
- Tabbed interface for video/audio options

## Troubleshooting

### Common Issues

#### "Could not extract functions" Error
This error occurs when YouTube updates their player code. Solutions:
1. The app uses `@distube/ytdl-core` which is more frequently updated than the original `ytdl-core`
2. Try a different video to test if the issue is video-specific
3. Check the debug page at `/debug` for more information
4. Wait a few hours and try again, as this is often temporary

#### "Video unavailable" Error
- Make sure the video is public and not deleted
- Check if the video is age-restricted (not supported)
- Verify the URL is correct and complete
- Try the video in a regular browser first

#### Downloads Not Starting
- Check your browser's download settings
- Ensure pop-ups are not blocked
- Try a different browser
- Check the browser's developer console for errors

### Debug Tools
Visit `/debug` in your browser to run API tests and get detailed error information.

## Legal Notice

This tool is for educational purposes only. Please respect:
- YouTube's Terms of Service
- Copyright laws and intellectual property rights
- Content creators' rights

Only download content you have permission to download or content that is in the public domain.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is for educational purposes. Please use responsibly and in accordance with applicable laws and terms of service.