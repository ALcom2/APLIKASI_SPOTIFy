import express from "express";
import dotenv from "dotenv";
import fetch from "node-fetch"; 
import querystring from "querystring";

dotenv.config();
const app = express();
app.use(express.json());

const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID;
const CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET;
const REDIRECT_URI = process.env.SPOTIFY_REDIRECT_URI || "http://localhost:5000/callback";

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error("❌ CLIENT_ID atau CLIENT_SECRET tidak ditemukan di .env");
  process.exit(1);
}

// ============================================================
// 1. /login → redirect user ke Spotify
// ============================================================
app.get("/login", (req, res) => {
  const scope = [
    "playlist-read-private",
    "playlist-read-collaborative"
  ].join(" ");
  const params = querystring.stringify({
    response_type: "code",
    client_id: CLIENT_ID,
    scope: scope,
    redirect_uri: REDIRECT_URI
  });
  res.redirect(`https://accounts.spotify.com/authorize?${params}`);
});

// ============================================================
// 2. /callback → tukar code → access_token
// ============================================================
let userAccessToken = null;
let userRefreshToken = null;

app.get("/callback", async (req, res) => {
  const code = req.query.code || null;
  if (!code) return res.status(400).send("Missing code");

  const body = querystring.stringify({
    grant_type: "authorization_code",
    code,
    redirect_uri: REDIRECT_URI
  });

  const headers = {
    "Authorization": "Basic " + Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64"),
    "Content-Type": "application/x-www-form-urlencoded"
  };

  try {
    const tokenRes = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers,
      body
    });
    const data = await tokenRes.json();
    if (data.error) throw new Error(data.error);

    userAccessToken = data.access_token;
    userRefreshToken = data.refresh_token;

    res.send("Login sukses! Sekarang kamu bisa panggil /analyze");
  } catch (err) {
    console.error("❌ Error exchanging code:", err);
    res.status(500).send("Server error");
  }
});

// ============================================================
// 3. /analyze → fetch playlist user
// ============================================================
function extractPlaylistId(url) {
  const match = url.match(/playlist\/([a-zA-Z0-9_-]{22})/);
  return match ? match[1] : null;
}

app.post("/analyze", async (req, res) => {
  try {
    if (!userAccessToken) return res.status(400).json({ error: "User not logged in" });

    const { playlistUrl } = req.body;
    const playlistId = extractPlaylistId(playlistUrl);
    if (!playlistId) return res.status(400).json({ error: "Invalid playlist URL" });

    // fetch playlist tracks
    let tracks = [];
    let url = `https://api.spotify.com/v1/playlists/${playlistId}/tracks?limit=100`;

    while (url) {
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${userAccessToken}` }
      });
      if (!response.ok) throw new Error(`Spotify API error: ${response.status}`);

      const data = await response.json();
      if (!data.items) break;

      tracks.push(...data.items.filter(item => item.track).map(item => ({
        id: item.track.id,
        name: item.track.name,
        artists: item.track.artists?.map(a => ({ id: a.id, name: a.name })) || []
      })));

      url = data.next; // pagination
    }

    res.json({ playlistId, totalTracks: tracks.length, data: tracks });
  } catch (err) {
    console.error("❌ /analyze error:", err);
    res.status(500).json({ error: "Server error", message: err.message });
  }
});

// ============================================================
// START SERVER
// ============================================================
app.listen(5000, () => console.log("Server running on http://localhost:5000"));
