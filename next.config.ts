import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      { source: "/chat", destination: "/api/chat" },
      { source: "/leads/inbound", destination: "/api/leads/inbound" },
    ];
  },
};

export default nextConfig;
