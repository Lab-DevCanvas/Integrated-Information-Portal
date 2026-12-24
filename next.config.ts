import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 제품 분석(PostHog)을 우리 주소로 받아 넘긴다. 경로는 lib/analytics/client.ts의 ANALYTICS_PATH와 같다.
  async rewrites() {
    return [
      { source: "/opf-flow/static/:path*", destination: "https://us-assets.i.posthog.com/static/:path*" },
      { source: "/opf-flow/array/:path*", destination: "https://us-assets.i.posthog.com/array/:path*" },
      { source: "/opf-flow/:path*", destination: "https://us.i.posthog.com/:path*" },
    ];
  },
  // PostHog의 주소는 끝에 빗금이 붙는다. 이 값이 없으면 전송이 매번 이동 응답을 거친다.
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
