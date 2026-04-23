import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.openai.com",
      },
    ],
  },
  outputFileTracingRoot: "d:\\ai-project\\my-gpt_img2 - backup",
};

export default nextConfig;
