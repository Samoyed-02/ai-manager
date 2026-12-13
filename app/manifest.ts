import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: "수피",
        short_name: "수피",
        description: "Gemini + Claude 개인 AI 매니저",
        start_url: "/",
        display: "standalone",
        background_color: "#f5f4f0",
        theme_color: "#f5f4f0",
        icons: [
            { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
            { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
        ],
    };
}