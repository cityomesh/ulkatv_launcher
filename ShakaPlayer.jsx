let player = null;

// ⚠️ Replace these dynamically later
const STREAM_URL = "PUT_YOUR_STREAM_URL.mpd";
const DRM_TOKEN  = "PUT_BASE64_TOKEN_HERE";

async function startPlayback() {

    shaka.polyfill.installAll();

    if (!shaka.Player.isBrowserSupported()) {
        alert("Browser not supported!");
        return;
    }

    const video = document.getElementById('video');

    // Destroy old instance
    if (player) {
        await player.destroy();
    }

    player = new shaka.Player(video);

    // Listen Errors
    player.addEventListener('error', onErrorEvent);

    // ✅ DRM CONFIG (PALLYCON)
    player.configure({
        drm: {
            servers: {
                'com.widevine.alpha': 'https://license-global.pallycon.com/ri/licenseManager.do',
                'com.microsoft.playready': 'https://license-global.pallycon.com/ri/licenseManager.do'
            },
            advanced: {
                'com.widevine.alpha': {
                    videoRobustness: ['SW_SECURE_CRYPTO'],
                    audioRobustness: ['SW_SECURE_CRYPTO']
                }
            }
        }
    });

    // ✅ TOKEN HEADER INJECTION
    player.getNetworkingEngine().registerRequestFilter(function (type, request) {

        if (type === shaka.net.NetworkingEngine.RequestType.LICENSE) {

            request.headers['pallycon-customdata-v2'] = DRM_TOKEN;

            console.log("License Request Sent With Token");
        }
    });

    try {
        await player.load(STREAM_URL);
        console.log("🎉 Stream Playing...");
    } catch (e) {
        console.error("Load failed:", e);
    }
}

function onErrorEvent(event) {
    console.error('Error:', event.detail);
}


function startPlayback(streamUrl, drmToken) {
  player.configure({
    drm: {
      servers: {
        'com.widevine.alpha': 'https://license.pallycon.com/ri/licenseManager.do'
      },
      advanced: {
        'com.widevine.alpha': {
          serverCertificate: drmToken
        }
      }
    }
  });

  player.load(streamUrl);
}
