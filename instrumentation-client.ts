import { startAnalytics } from "@/lib/analytics/client";

// 화면이 그려지기 전에 켜야 첫 화면의 이동·오류·성능이 빠지지 않는다.
startAnalytics();
