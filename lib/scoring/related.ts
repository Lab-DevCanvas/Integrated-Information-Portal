export function variant(owner: string): "A" | "B" {
  let hash = 2166136261;
  for (const char of "saved-v1/" + owner)
    hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0 < 2147483648 ? "A" : "B";
}

export function bonus(similarity: number) {
  return similarity >= 0.92
    ? 6
    : similarity >= 0.90
      ? 4
      : similarity >= 0.88
        ? 2
        : 0;
}

export function diversify<
  T extends {
    opportunity: { organizer: string; title: string };
    fit?: { percent: number };
    age?: { failed?: boolean };
  },
>(rows: T[]) {
  const out = rows.slice();
  const keys = (r: T) => [
    r.opportunity.organizer.trim(),
    r.opportunity.title
      .toLowerCase()
      .replace(/[\s\d\W_]+/gu, (m) => m.replace(/[^가-힣]/g, ""))
      .slice(0, 12),
  ];
  for (let i = 1; i < Math.min(20, out.length); i++) {
    const head = out[i];
    if (!head.fit || head.age?.failed) break;
    const previous = out.slice(Math.max(0, i - 3), i).map(keys);
    const repeats = (r: T) => {
      const [org, title] = keys(r);
      return (
        (org && previous.filter((x) => x[0] === org).length >= 2) ||
        (title.length >= 6 && previous.some((x) => x[1] === title))
      );
    };
    if (!repeats(head)) continue;
    for (let j = i + 1; j < Math.min(i + 12, out.length); j++) {
      const next = out[j];
      if (
        !next.fit ||
        next.age?.failed ||
        head.fit.percent - next.fit.percent > 5
      )
        break;
      if (!repeats(next)) {
        out.splice(i, 0, ...out.splice(j, 1));
        break;
      }
    }
  }
  return out;
}
