import { NextRequest, NextResponse } from 'next/server';
import ytdl from '@distube/ytdl-core';

export async function POST(request: NextRequest) {
  const diagnostics = {
    timestamp: new Date().toISOString(),
    ytdlVersion: 'unknown',
    tests: [] as any[]
  };

  try {
    const { url } = await request.json();
    
    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    console.log('🔍 Starting ytdl-core diagnostics for:', url);

    // Test 1: URL Validation
    console.log('Test 1: URL Validation');
    const isValid = ytdl.validateURL(url);
    diagnostics.tests.push({
      name: 'URL Validation',
      status: isValid ? 'PASS' : 'FAIL',
      result: isValid,
      error: isValid ? null : 'Invalid YouTube URL'
    });

    if (!isValid) {
      return NextResponse.json(diagnostics);
    }

    // Test 2: Basic Info
    console.log('Test 2: Basic Info');
    let basicInfo = null;
    try {
      basicInfo = await ytdl.getBasicInfo(url);
      diagnostics.tests.push({
        name: 'Basic Info',
        status: 'PASS',
        result: {
          title: basicInfo.videoDetails.title,
          duration: basicInfo.videoDetails.lengthSeconds,
          author: basicInfo.videoDetails.author?.name,
          isLive: basicInfo.videoDetails.isLiveContent,
          isPrivate: basicInfo.videoDetails.isPrivate,
          viewCount: basicInfo.videoDetails.viewCount
        },
        error: null
      });
    } catch (error) {
      diagnostics.tests.push({
        name: 'Basic Info',
        status: 'FAIL',
        result: null,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Test 3: Full Info
    console.log('Test 3: Full Info');
    let fullInfo = null;
    try {
      fullInfo = await ytdl.getInfo(url);
      const formats = fullInfo.formats || [];
      diagnostics.tests.push({
        name: 'Full Info',
        status: 'PASS',
        result: {
          totalFormats: formats.length,
          videoFormats: formats.filter(f => f.hasVideo).length,
          audioFormats: formats.filter(f => f.hasAudio && !f.hasVideo).length,
          combinedFormats: formats.filter(f => f.hasVideo && f.hasAudio).length,
          containers: [...new Set(formats.map(f => f.container).filter(Boolean))],
          qualities: [...new Set(formats.map(f => f.qualityLabel).filter(Boolean))]
        },
        error: null
      });
    } catch (error) {
      diagnostics.tests.push({
        name: 'Full Info',
        status: 'FAIL',
        result: null,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Test 4: Stream Creation (Quick Test)
    console.log('Test 4: Stream Creation');
    try {
      const stream = ytdl(url, { quality: 'lowest' });
      
      // Quick test - just see if we can create the stream
      const streamTest = await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          stream.destroy();
          reject(new Error('Stream timeout after 3 seconds'));
        }, 3000);
        
        stream.once('data', (chunk) => {
          clearTimeout(timeout);
          stream.destroy();
          resolve({ success: true, chunkSize: chunk.length });
        });
        
        stream.once('error', (error) => {
          clearTimeout(timeout);
          reject(error);
        });
      });

      diagnostics.tests.push({
        name: 'Stream Creation',
        status: 'PASS',
        result: streamTest,
        error: null
      });
    } catch (error) {
      diagnostics.tests.push({
        name: 'Stream Creation',
        status: 'FAIL',
        result: null,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }

    // Test 5: Different Quality Options
    console.log('Test 5: Quality Options');
    const qualityTests = ['highest', 'lowest', 'highestaudio', 'lowestaudio'];
    const qualityResults = [];

    for (const quality of qualityTests) {
      try {
        const stream = ytdl(url, { quality });
        
        const result = await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => {
            stream.destroy();
            reject(new Error('Timeout'));
          }, 2000);
          
          stream.once('data', () => {
            clearTimeout(timeout);
            stream.destroy();
            resolve(true);
          });
          
          stream.once('error', (error) => {
            clearTimeout(timeout);
            reject(error);
          });
        });

        qualityResults.push({ quality, status: 'PASS', error: null });
      } catch (error) {
        qualityResults.push({ 
          quality, 
          status: 'FAIL', 
          error: error instanceof Error ? error.message : 'Unknown' 
        });
      }
    }

    diagnostics.tests.push({
      name: 'Quality Options',
      status: qualityResults.some(r => r.status === 'PASS') ? 'PARTIAL' : 'FAIL',
      result: qualityResults,
      error: null
    });

    // Summary
    const passCount = diagnostics.tests.filter(t => t.status === 'PASS').length;
    const totalCount = diagnostics.tests.length;
    
    console.log(`🏁 Diagnostics complete: ${passCount}/${totalCount} tests passed`);

    return NextResponse.json({
      ...diagnostics,
      summary: {
        totalTests: totalCount,
        passed: passCount,
        failed: totalCount - passCount,
        overallStatus: passCount === totalCount ? 'ALL_PASS' : 
                      passCount > 0 ? 'PARTIAL' : 'ALL_FAIL'
      }
    });

  } catch (error) {
    console.error('Diagnostic error:', error);
    
    return NextResponse.json({
      ...diagnostics,
      error: error instanceof Error ? error.message : 'Unknown error',
      summary: {
        totalTests: diagnostics.tests.length,
        passed: 0,
        failed: diagnostics.tests.length,
        overallStatus: 'ERROR'
      }
    });
  }
}