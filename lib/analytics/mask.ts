/** 숫자 사이에 올 수 있는 것. 주소 안에서는 빈칸이 `+`나 `%20`으로 적힌다. */
const GAP = "(?:[-. +]|%20)?";
/**
 * 앞뒤가 글자거나 붙임표로 이어진 16진수면 식별자의 일부다. 우연히 번호와 모양이 겹친 식별자를 지우면
 * 기록이 끊긴다. 다만 주소에서 `%94`처럼 적힌 글자의 끝은 식별자가 아니다.
 */
const shape = (body: string) => new RegExp(
  `(?:(?<![0-9A-Za-z]|[0-9A-Fa-f]{4}-)|(?<=%[0-9A-Fa-f]{2}))${body}(?![0-9A-Za-z]|-[0-9A-Fa-f]{4})`, "g");

/** 바깥으로 나가는 글에서 개인을 특정하는 번호와 메일 주소의 모양을 지운다. 긴 숫자부터 본다. */
const SHAPES = [
  shape(`\\d{4}${GAP}\\d{4}${GAP}\\d{4}${GAP}\\d{4}`),
  shape(`\\d{6}${GAP}[1-8]\\d{6}`),
  shape(`(?:(?:\\+|%2B)?82${GAP}0?|0)1[016789]${GAP}\\d{3,4}${GAP}\\d{4}`),
  // 길이를 묶는다. 묶지 않으면 `@` 없는 긴 글에서 화면이 멈춘다.
  /[A-Za-z0-9._%+-]{1,64}(?:@|%40)[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63}){1,8}/g,
];

export function maskText(text: string): string {
  return SHAPES.reduce((masked, one) => masked.replace(one, "***"), text);
}

/** 값 안의 모든 글을 가린 새 값. 이름도 가린다 — 히트맵은 화면 주소를 이름으로 쓴다. */
export function maskValues<T>(value: T, depth = 0): T {
  if (typeof value === "string") return maskText(value) as T;
  if (depth > 8 || value === null || typeof value !== "object" || value instanceof Date) return value;
  if (Array.isArray(value)) return value.map((one) => maskValues(one, depth + 1)) as T;
  return Object.fromEntries(Object.entries(value).map(([name, one]) => [maskText(name), maskValues(one, depth + 1)])) as T;
}
