import type { NextConfig } from "next";

const derivedBasePath = process.env.NEXT_PUBLIC_BASE_PATH;

const nextConfig: NextConfig = {
  reactStrictMode: false,
  output: "export",
  // 当仓库为 <username>.github.io 时 basePath 为空；否则在 CI 中注入为 "/<repo>"
  ...(derivedBasePath ? { basePath: derivedBasePath } : {}),
  assetPrefix: derivedBasePath || undefined,
  trailingSlash: true,
  images: { unoptimized: true },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
    ];
  },
};

export default nextConfig;


