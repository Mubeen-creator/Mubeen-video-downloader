# YouTube Video Downloader

A robust, modern YouTube video downloader built with Next.js that uses multiple extraction methods to handle YouTube's anti-bot measures. Features intelligent fallbacks and comprehensive error handling.

## 🚀 Key Features

- 🎥 **Enhanced Quality Downloads**: Prioritizes 1080p and higher quality formats with intelligent selection
- 🎵 **High-Quality Audio**: MP3 conversion with various bitrate options
- 🛡️ **Anti-Bot Resilience**: Uses both yt-dlp and ytdl-core with intelligent switching
- 📱 **Responsive Design**: Works seamlessly on all devices
- 🔧 **Comprehensive Diagnostics**: Built-in troubleshooting and testing tools
- ⚡ **Real-time Processing**: Live feedback during extraction and download
- 🎯 **Smart Format Selection**: Automatic recommendation of best available quality

## 🛠️ Tech Stack

### Frontend
- **Next.js 16** - React framework with App Router
- **React 19** - Modern UI library
- **TypeScript** - Full type safety
- **Tailwind CSS** - Utility-first styling

### Backend & Extraction
- **@distube/ytdl-core** - Enhanced YouTube downloader
- **youtube-dl-exec** - yt-dlp wrapper for Node.js
- **Multiple Fallback APIs** - Robust extraction pipeline

## 📦 Installation

1. **Clone the repository:**
```bash
git clone <repository-url>
cd youtube-video-downloader
```

2. **Install dependencies:**
```bash
npm install
```

3. **Install yt-dlp (recommended for best compatibility):**
```bash
# Windows (using chocolatey)
choco install yt-dlp

# macOS (using homebrew)
brew install yt-dlp

# Linux (using pip)
pip install yt-dlp
```

4. **Run the development server:**
```bash
npm run dev
```

5. **Open [http://localhost:3000](http://localhost:3000)**

## 🎯 Usage

### Basic Usage
1. **Enter YouTube URL** - Paste any valid YouTube video URL
2. **Get Video Info** - Click "Get Info" to fetch video details using robust extraction
3. **Choose Format** - Select from available video qualities or audio options
4. **Download** - Click download to start the process with automatic fallbacks

### Advanced Features
- **Alternative Downloads** - If standard methods fail, try YT-DLP alternatives
- **Debug Tools** - Use `/debug` and `/test-robust` for diagnostics
- **Multiple APIs** - Automatic switching between extraction methods

## 🔧 API Endpoints

### Robust APIs (Recommended)
- **`/api/video-info-robust`** - Multi-method video information extraction
- **`/api/download-robust`** - Multi-method download with fallbacks

### Enhanced APIs
- **`/api/video-info-enhanced`** - Enhanced ytdl-core with better error handling
- **`/api/download-enhanced`** - Enhanced download with multiple strategies

### Specialized APIs
- **`/api/video-info-ytdlp`** - Direct yt-dlp extraction
- **`/api/download-ytdlp`** - Direct yt-dlp download
- **`/api/video-info-minimal`** - Minimal fallback extraction

### Testing & Diagnostics
- **`/api/test`** - Basic API health check
- **`/api/ytdl-diagnostic`** - Detailed diagnostic information
- **`/debug`** - Interactive debug page
- **`/test-robust`** - Robust API testing interface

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
- Supports YouTube video qualities up to 4K (2160p)
- **1080p Priority**: Automatically prioritizes 1080p when available
- Intelligent quality fallback when preferred quality is unavailable
- Maintains original video and audio quality
- Multiple format options (MP4, WebM)
- Efficient streaming for large files
- **Enhanced Badges**: Visual indicators for 1080p, 720p, HD, and recommended formats
- **Quality Labels**: Shows resolution, dimensions, and audio availability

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