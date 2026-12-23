import { getCrawlingApiBaseUrl, type HomeFeed } from "./crawlingClient";

export const LATEST_COUNT = 8;
export const TODAY_COUNT = 3;

// Only public cards cross the server/client boundary. No browser headers or cookies.
export async function homePreview() {
  const initial = await readPreview();
  return { initial, generatedAt: Date.now() };
}

async function readPreview(): Promise<HomeFeed | null> {
  try {
    const response = await fetch(new URL("/activities/home", getCrawlingApiBaseUrl()), {
      next: { revalidate: 60 }, credentials: "omit", signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const { latest, today }: HomeFeed = await response.json();
    return {
      latest: { total: latest.total, items: latest.items.slice(0, LATEST_COUNT) },
      today: { total: today.total, items: today.items.slice(0, TODAY_COUNT) },
    };
  } catch {
    return null;
  }
}
