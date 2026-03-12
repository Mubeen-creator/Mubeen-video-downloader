'use client';

interface TroubleshootingTipsProps {
  error: string;
}

export default function TroubleshootingTips({ error }: TroubleshootingTipsProps) {
  const getTips = (error: string) => {
    if (error.includes('extract') || error.includes('decipher')) {
      return [
        'YouTube frequently updates their system to prevent downloading',
        'Try a different video to test if the service is working',
        'Check if the video is public and not age-restricted',
        'Try again in a few minutes as this is often temporary'
      ];
    }
    
    if (error.includes('unavailable') || error.includes('private')) {
      return [
        'Make sure the video is public and not deleted',
        'Check if the URL is correct and complete',
        'Try copying the URL directly from YouTube'
      ];
    }
    
    if (error.includes('age-restricted')) {
      return [
        'Age-restricted videos cannot be downloaded',
        'Try a different video that is not age-restricted'
      ];
    }
    
    return [
      'Check your internet connection',
      'Make sure the YouTube URL is valid and complete',
      'Try a different video to test the service',
      'Refresh the page and try again'
    ];
  };

  const tips = getTips(error);

  return (
    <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-md">
      <h4 className="text-sm font-medium text-yellow-800 mb-2">
        Troubleshooting Tips:
      </h4>
      <ul className="text-sm text-yellow-700 space-y-1">
        {tips.map((tip, index) => (
          <li key={index} className="flex items-start">
            <span className="mr-2">•</span>
            <span>{tip}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}