import type { NextConfig } from "next";

// Tên miền được phép gọi Server Actions khi web chạy sau proxy (Codespaces, ...)
const allowedOrigins = (process.env.SERVER_ACTIONS_ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
if (process.env.CODESPACE_NAME) {
  const domain = process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN ?? "app.github.dev";
  // Proxy của Codespaces đổi header Origin thành localhost:3000 nên cũng phải cho phép
  allowedOrigins.push(`${process.env.CODESPACE_NAME}-3000.${domain}`, `*.${domain}`, "localhost:3000");
}

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  serverExternalPackages: ["pg", "exceljs", "bcryptjs"],
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
      // Cho phép khi chạy sau proxy có tên miền khác (ví dụ GitHub Codespaces: "*.app.github.dev")
      allowedOrigins,
    },
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
