let player = null;
const API_HOST = "https://mware.ulka.tv";
const CHANNELS_ENDPOINT = "/apiv2/channels/list";
const PALLYCON_TOKEN_URL = API_HOST + "/apiv2/pallycon/TokenIssue";

// Initialize player on page load
async function initPlayer() {
    shaka.polyfill.installAll();

    if (!shaka.Player.isBrowserSupported()) {
        alert("Browser not supported");
        return;
    }

    const video = document.getElementById('video');
    
    player = new shaka.Player();
    await player.attach(video);
    
    player.addEventListener('error', (event) => {
        const error = event.detail;
        console.error('Shaka Error:', {
            severity: error.severity,
            category: error.category,
            code: error.code,
            data: error.data,
            message: error.message || getErrorMessage(error.code)
        });
        
        if (error.code === 6001) {
            console.error('This appears to be a CORS error!');
            updateStatus('CORS Error: Server misconfiguration');
            
            console.error('CORS Troubleshooting:');
            console.error('1. The server is sending multiple Access-Control-Allow-Origin headers');
            console.error('2. Server needs to send ONLY ONE header: Access-Control-Allow-Origin: *');
            console.error('3. Current server response has: Access-Control-Allow-Origin: *, *');
            console.error('4. Ask server admin to fix this configuration');
        } else {
            updateStatus(`Error: ${getErrorMessage(error.code)}`);
        }
    });

    player.addEventListener('loading', () => {
        console.log('Loading started');
        updateStatus('Loading stream...');
    });

    player.addEventListener('loaded', () => {
        console.log('Stream loaded successfully');
        updateStatus('Stream loaded');
    });

    player.addEventListener('buffering', (event) => {
        console.log('Buffering:', event.buffering);
        updateStatus(event.buffering ? 'Buffering...' : 'Playing');
    });

    console.log("Player Ready");
    updateStatus('Player ready');
    return player;
}

function getErrorMessage(code) {
    const errors = {
        1001: 'Load interrupted',
        1002: 'Load failed',
        2001: 'Bad HTTP status',
        2002: 'HTTP error',
        2003: 'Timeout',
        2004: 'Malformed data',
        3001: 'Invalid license',
        3002: 'License request failed',
        3003: 'License response rejected',
        4001: 'Invalid manifest',
        4002: 'Manifest format unsupported',
        4003: 'Manifest not found',
        5001: 'No streams available',
        5002: 'Streaming failed',
        5003: 'Decoding failed',
        6001: 'Manifest load failed',
        6002: 'Segment load failed',
        6003: 'Stream load failed',
        6004: 'Manifest parse failed'
    };
    return errors[code] || `Unknown error (${code})`;
}

function updateStatus(message) {
    const statusEl = document.getElementById('status');
    if (statusEl) {
        statusEl.textContent = message;
    }
    console.log('Status:', message);
}

async function fetchChannels() {
    const token = localStorage.getItem("ulka_token");

    if (!token) {
        console.error("No token found in localStorage");
        updateStatus('Error: No auth token');
        return [];
    }

    try {
        const res = await fetch(API_HOST + CHANNELS_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ auth: token })
        });

        if (!res.ok) {
            throw new Error(`HTTP error! status: ${res.status}`);
        }

        const data = await res.json();
        console.log("Channels:", data.response_object);
        
        if (data.response_object && data.response_object.length > 0) {
            const firstChannel = data.response_object[0];
            console.log('First channel details:', {
                id: firstChannel.id,
                title: firstChannel.title,
                stream_url: firstChannel.stream_url,
                encryption_url: firstChannel.encryption_url
            });
        }
        
        return data.response_object;
    } catch (error) {
        console.error("Error fetching channels:", error);
        updateStatus('Error fetching channels');
        return [];
    }
}

// Fetch DRM token from PallyCon
async function fetchDrmToken(contentId) {
    const token = localStorage.getItem("ulka_token");

    if (!token) {
        console.error("No auth token found");
        return null;
    }

    try {
        const url = PALLYCON_TOKEN_URL + '?contentId=' + encodeURIComponent(contentId);
        console.log('Fetching DRM token from:', url);
        
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'auth': 'auth=' + token,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        console.log("DRM Token Response:", data);
        
        if (data.error_code !== 1) {
            throw new Error(`DRM error: ${data.error_description}`);
        }
        
        // Extract base64 token from response
        const base64Token = data?.response_object?.[0]?.base64Token;
        if (!base64Token) {
            console.error('No base64Token in response:', data);
            return null;
        }
        
        return base64Token;
    } catch (error) {
        console.error("Error fetching DRM token:", error);
        updateStatus('Error fetching DRM token');
        return null;
    }
}

// Test if a URL is accessible with CORS
async function testUrlAccessibility(url) {
    try {
        const response = await fetch(url, { 
            method: 'HEAD',
            mode: 'no-cors'
        });
        console.log(`URL test ${url}: Server reachable (but CORS may block full access)`);
        
        // Now try to actually check CORS by requesting headers
        try {
            const corsTest = await fetch(url, { 
                method: 'HEAD',
                mode: 'cors'
            });
            console.log('CORS headers present:', corsTest.headers.get('access-control-allow-origin'));
        } catch (corsError) {
            console.log('CORS error detected - server has misconfigured CORS headers');
            console.log('Error details:', corsError.message);
        }
        
        return true;
    } catch (error) {
        console.error(`URL test failed ${url}:`, error.message);
        return false;
    }
}

// Try to play using a proxy approach (if available)
async function tryProxyPlayback(channel) {
    updateStatus('Attempting proxy playback...');
    console.log('Trying to use a CORS proxy (if available)...');
    
    // List of possible CORS proxies (for testing only - not for production!)
    const proxies = [
        'https://cors-anywhere.herokuapp.com/',
        'https://api.allorigins.win/raw?url='
    ];
    
    for (const proxy of proxies) {
        try {
            const proxyUrl = proxy + encodeURIComponent(channel.stream_url);
            console.log('Trying proxy:', proxy);
            
            player.resetConfiguration();
            await player.load(proxyUrl);
            
            console.log('Proxy playback successful with:', proxy);
            updateStatus(`Playing via proxy`);
            return true;
        } catch (error) {
            console.log('Proxy failed:', proxy, error.message);
        }
    }
    
    return false;
}

// Play a channel
async function playChannel(channel) {
    if (!player) {
        console.error("Player not initialized");
        await initPlayer();
    }

    if (!channel) {
        console.error("No channel provided");
        return;
    }

    updateStatus(`Loading channel: ${channel.title || 'Unknown'}`);

    try {
        // Test stream URL first
        console.log('Testing stream URL:', channel.stream_url);
        const urlAccessible = await testUrlAccessibility(channel.stream_url);
        console.log('Stream URL accessible:', urlAccessible);

        // Reset player configuration
        player.resetConfiguration();

        // Configure player with longer timeouts and retry parameters
        player.configure({
            manifest: {
                retryParameters: {
                    maxAttempts: 5,
                    baseDelay: 2000,
                    backoffFactor: 2,
                    timeout: 60000
                }
            },
            streaming: {
                retryParameters: {
                    maxAttempts: 5,
                    baseDelay: 2000,
                    backoffFactor: 2,
                    timeout: 60000
                },
                bufferingGoal: 30
            }
        });

        // If channel is encrypted, configure DRM
        if (channel.encryption_url) {
            console.log('Channel is encrypted, fetching DRM token...');
            updateStatus('Fetching DRM token...');
            
            const drmToken = await fetchDrmToken(channel.encryption_url);
            
            if (!drmToken) {
                console.error("Failed to get DRM token");
                updateStatus('Failed to get DRM token');
                return;
            }

            console.log("Configuring DRM with token (first 50 chars):", drmToken.substring(0, 50) + '...');

            // Configure DRM with PallyCon
            player.configure({
                drm: {
                    servers: {
                        'com.widevine.alpha': 'https://license-global.pallycon.com/ri/licenseManager.do',
                        'com.microsoft.playready': 'https://license-global.pallycon.com/ri/licenseManager.do'
                    },
                    advanced: {
                        'com.widevine.alpha': {
                            videoRobustness: 'SW_SECURE_CRYPTO',
                            audioRobustness: 'SW_SECURE_CRYPTO'
                        }
                    }
                }
            });

            // Clear any existing request filters
            if (player.getNetworkingEngine()) {
                player.getNetworkingEngine().clearAllRequestFilters();
                
                // Register request filter for license requests
                player.getNetworkingEngine().registerRequestFilter((type, request) => {
                    if (type === shaka.net.NetworkingEngine.RequestType.LICENSE) {
                        request.headers['pallycon-customdata-v2'] = drmToken;
                        console.log("License request filter applied");
                    }
                });
            }
        }

        // Load and play the stream
        console.log("Loading stream:", channel.stream_url);
        updateStatus('Loading stream...');
        
        // Try to load with a timeout
        const loadPromise = player.load(channel.stream_url);
        const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Load timeout')), 60000)
        );
        
        await Promise.race([loadPromise, timeoutPromise]);
        
        console.log("🎬 Now Playing:", channel.title || "Channel");
        updateStatus(`Playing: ${channel.title || 'Channel'}`);
        
        // Unmute after successful load
        const video = document.getElementById('video');
        if (video) {
            setTimeout(() => {
                video.muted = false;
            }, 1000);
        }

    } catch (error) {
        console.error("Play error:", error);
        
        // Check if it's a CORS error with multiple headers
        if (error.code === 6001) {
            updateStatus('CORS Error: Server sending multiple headers');
            console.error('CORS Fix Required:');
            console.error('The streaming server at 10.10.148.25:8081 is sending multiple Access-Control-Allow-Origin headers');
            console.error('Server admin needs to fix this configuration to send ONLY ONE header:');
            console.error('Access-Control-Allow-Origin: *');
            console.error('Current headers: Access-Control-Allow-Origin: *, * (INVALID)');
            
            // Try proxy as last resort
            const proxySuccess = await tryProxyPlayback(channel);
            if (!proxySuccess) {
                updateStatus('Playback failed - CORS issue');
            }
        } else {
            updateStatus(`Error: ${error.message || 'Playback failed'}`);
        }
        
        // Try to play without DRM as fallback
        try {
            console.log("Attempting to play without DRM...");
            updateStatus('Trying without DRM...');
            player.resetConfiguration();
            await player.load(channel.stream_url);
            console.log("Playing without DRM");
            updateStatus(`Playing (no DRM): ${channel.title || 'Channel'}`);
        } catch (fallbackError) {
            console.error("Fallback play error:", fallbackError);
            
            // Try proxy as last resort
            const proxySuccess = await tryProxyPlayback(channel);
            if (!proxySuccess) {
                updateStatus('Playback failed - CORS issue');
            }
        }
    }
}

// Initialize and auto-play first channel
async function startApp() {
    updateStatus('Initializing...');
    await initPlayer();
    
    const channels = await fetchChannels();
    
    if (channels && channels.length > 0) {
        console.log("Auto-playing first channel:", channels[0]);
        
        const streamUrl = channels[0].stream_url;
        if (streamUrl.includes('10.10.148.25')) {
            updateStatus('Warning: CORS misconfiguration detected');
            console.warn('The stream URL uses a local IP (10.10.148.25).');
            console.warn('The server has MISCONFIGURED CORS headers (multiple Access-Control-Allow-Origin headers)');
            console.warn('Ask the server admin to fix this by sending only ONE Access-Control-Allow-Origin header');
        }
        
        await playChannel(channels[0]);
    } else {
        console.log("No channels available");
        updateStatus('No channels available');
    }
}

// Manual play function (called from button)
async function manualPlay() {
    const channels = await fetchChannels();
    if (channels && channels.length > 0) {
        await playChannel(channels[0]);
    }
}

// Start the app when page loads
document.addEventListener('DOMContentLoaded', startApp);
