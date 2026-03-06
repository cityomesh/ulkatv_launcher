const API_HOST = "https://mware.ulka.tv";

// 🔐 Get Channel List
async function fetchChannels() {

    const token = localStorage.getItem("ulka_token");

    const res = await fetch(API_HOST + "/apiv2/channels/list", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ auth: token })
    });

    const data = await res.json();

    console.log("Channels:", data.response_object);

    return data.response_object;
}

async function fetchDrmToken(contentId){

    const token = localStorage.getItem("ulka_token");

    const url =
    "https://mware.ulka.tv/apiv2/pallycon/TokenIssue?contentId=" + contentId;

    console.log("Calling Token API:", url);

    const res = await fetch(url, {
        method: "GET",
        headers: {
            auth: "auth=" + token
        }
    });

    const data = await res.json();

    console.log("DRM TOKEN RESPONSE:", data);

    return data.response_object[0].base64Token;
}
