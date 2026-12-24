/** 바깥으로 나가는 글에서 개인을 특정하는 번호와 메일 주소의 모양을 지운다. 긴 숫자부터 본다. */
const SHAPES = [
  /(?<!\d)\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}(?!\d)/g,
  /(?<!\d)\d{6}[- ]?[1-8]\d{6}(?!\d)/g,
  /(?<!\d)01[016789][- .]?\d{3,4}[- .]?\d{4}(?!\d)/g,
  /[A-Za-z0-9._%+-]+(?:@|%40)[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
];

export function maskText(text: string): string {
  return SHAPES.reduce((masked, shape) => masked.replace(shape, "***"), text);
}

/**
 * 값 안의 모든 글을 가린 새 값. 식별자처럼 우리가 만든 칸은 숫자 모양이 우연히 겹쳐도 바꾸지 않는다.
 */
const IDENTIFIERS = /^(token|distinct_id|\$device_id|\$session_id|\$window_id|\$insert_id|\$user_id|\$anon_distinct_id|opportunity_id|trace_id)$/;

export function maskValues<T>(value: T, depth = 0): T {
  if (typeof value === "string") return maskText(value) as T;
  if (depth > 8 || value === null || typeof value !== "object" || value instanceof Date) return value;
  if (Array.isArray(value)) return value.map((one) => maskValues(one, depth + 1)) as T;
  return Object.fromEntries(
    Object.entries(value).map(([name, one]) => [name, IDENTIFIERS.test(name) ? one : maskValues(one, depth + 1)]),
  ) as T;
}
