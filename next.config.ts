import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PostHog의 전송 주소는 끝에 빗금이 붙는다. 기본 동작을 두면 전송이 매번 이동 응답을 거치므로 끄고,
  // 나머지 경로는 아래에서 예전처럼 빗금을 뗀다.
  skipTrailingSlashRedirect: true,
  async redirects() {
    return [{ source: "/:path((?!opf-flow/).+)/", destination: "/:path", permanent: true }];
  },
};

export default nextConfig;
