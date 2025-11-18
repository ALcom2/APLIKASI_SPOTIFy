import dotenv from "dotenv";

// Load .env
const result = dotenv.config();

if (result.error) {
    console.error("❌ Gagal membaca .env:", result.error);
    process.exit(1); // hentikan script jika .env tidak terbaca
}

// Tampilkan semua variabel environment yang terbaca
console.log("✅ .env berhasil dibaca!");
console.log("Environment variables:");
Object.keys(result.parsed).forEach(key => {
    console.log(`  ${key} = ${result.parsed[key]}`);
});

// Contoh akses variabel spesifik
console.log("\nCek variabel Spotify:");
console.log("SPOTIFY_CLIENT_ID =", process.env.SPOTIFY_CLIENT_ID || "Missing");
console.log("SPOTIFY_CLIENT_SECRET =", process.env.SPOTIFY_CLIENT_SECRET ? "Loaded" : "Missing");
