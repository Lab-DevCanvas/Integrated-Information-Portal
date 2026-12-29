"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth/AuthProvider";
import { accountRequest } from "@/lib/auth/client";
import { bandRows, totals, rate, type Day } from "@/lib/account/fitStats";

const format = (n: number) => n.toLocaleString("ko-KR");
const panel =
  "rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900";
const metrics = { viewed: "노출", clicked: "클릭", saved: "저장" };

export default function Recommendations() {
  const { account, loading, error, reload } = useAuth();
  if (loading) return <p role="status">권한 확인 중…</p>;
  if (error)
    return <button onClick={() => void reload()}>계정 다시 확인하기</button>;
  if (!account) return <Link href="/login">운영자 계정으로 로그인</Link>;
  if (account.role !== "OPERATOR")
    return <p role="alert">운영자만 조회할 수 있습니다.</p>;
  return <Dashboard key={account.account_id} />;
}

function Dashboard() {
  const [range, setRange] = useState(7);
  const [metric, setMetric] = useState<keyof typeof metrics>("viewed");
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Day[] | null>();
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    accountRequest("/accounts/fit-stats", { signal })
      .then((r) => r.json())
      .then((data) => {
        if (!signal.aborted)
          setResult(data.days?.length === 30 ? data.days : null);
      })
      .catch(() => {
        if (!signal.aborted) setResult(null);
      });
    return () => controller.abort();
  }, [version]);
  const days = result?.slice(-range) ?? [];
  const total = totals(days);
  const max = Math.max(1, ...days.map((d) => d[metric]));
  return (
    <section className="mx-auto max-w-5xl space-y-5 tabular-nums">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-sm font-semibold text-indigo-600 dark:text-indigo-300">
            운영 관리
          </p>
          <h1 className="text-3xl font-bold">추천 통계</h1>
        </div>
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1 text-sm dark:bg-slate-800">
          {[7, 30].map((n) => (
            <button
              key={n}
              aria-pressed={n === range}
              className="rounded-lg px-3 py-2 aria-pressed:bg-indigo-600 aria-pressed:text-white"
              onClick={() => setRange(n)}
            >
              최근 {n}일
            </button>
          ))}
          <button
            className="px-3"
            disabled={result === undefined}
            onClick={() => {
              setResult(undefined);
              setVersion((v) => v + 1);
            }}
          >
            새로고침
          </button>
        </div>
      </header>
      {result === undefined ? (
        <p role="status">통계를 불러오는 중…</p>
      ) : result === null ? (
        <p role="alert">
          조회하지 못했습니다. 운영자 권한과 연결 상태를 확인하고 새로고침해
          주세요.
        </p>
      ) : (
        <>
          <p className="text-sm text-slate-500">
            {days[0].day} ~ {days.at(-1)?.day} · 한국 시간 · 오늘 집계 중
          </p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {Object.entries({
              노출: format(total.viewed),
              클릭: format(total.clicked),
              저장: format(total.saved),
              클릭률: rate(total.clicked, total.viewed),
              저장률: rate(total.saved, total.viewed),
            }).map(([label, value]) => (
              <div key={label} className={panel}>
                <p className="text-sm text-slate-500">{label}</p>
                <strong className="mt-2 block text-2xl">{value}</strong>
              </div>
            ))}
          </div>
          <Experiment days={days} />
          <BandTable days={days} />
          <div className={panel}>
            <div className="flex items-center justify-between">
              <h2 className="font-bold">일별 추이</h2>
              <select
                className="rounded-lg border bg-transparent p-2 text-sm"
                aria-label="추이 지표"
                value={metric}
                onChange={(e) =>
                  setMetric(e.target.value as keyof typeof metrics)
                }
              >
                {Object.entries(metrics).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            {total[metric] === 0 ? (
              <p className="py-14 text-center text-slate-500">
                선택한 기간에 집계된 {metrics[metric]} 기록이 없습니다.
              </p>
            ) : (
              <div
                className="mt-6 flex h-44 items-end gap-1 border-b border-slate-200"
                aria-hidden
              >
                {days.map((d) => (
                  <div
                    className="mx-auto w-full max-w-14 rounded-t bg-indigo-500 hover:bg-indigo-400"
                    key={d.day}
                    title={d.day + " · " + format(d[metric]) + "건"}
                    style={{ height: (100 * d[metric]) / max + "%" }}
                  />
                ))}
              </div>
            )}
            <div className="mt-2 flex justify-between text-xs text-slate-500">
              {days.map((d, i) =>
                i % Math.ceil(range / 6) === 0 || i === range - 1 ? (
                  <span key={d.day}>{d.day.slice(5)}</span>
                ) : null,
              )}
            </div>
          </div>
          <div className={panel + " overflow-x-auto"}>
            <table className="w-full min-w-[480px] text-right text-sm">
              <caption className="pb-4 text-left text-base font-bold">
                일별 상세
              </caption>
              <thead>
                <tr>
                  {["날짜", "노출", "클릭", "저장", "클릭률", "저장률"].map(
                    (h) => (
                      <th key={h} className="py-2 first:text-left">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {[...days].reverse().map((d) => (
                  <tr
                    key={d.day}
                    className="border-t border-slate-100 dark:border-slate-800"
                  >
                    <th className="py-3 text-left font-normal">{d.day}</th>
                    <td>{format(d.viewed)}</td>
                    <td>{format(d.clicked)}</td>
                    <td>{format(d.saved)}</td>
                    <td>{rate(d.clicked, d.viewed)}</td>
                    <td>{rate(d.saved, d.viewed)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm leading-6 text-slate-500">
            로그인한 사용자의 추천 카드 기준입니다. 카드 주요 영역이 절반 이상
            보이거나 직접 누르면 노출로 집계합니다. 저장은 카드에서 저장하거나
            클릭 후 30분 안에 북마크 저장이 확인된 경우입니다. 비율은 기간
            합계를 노출 수로 나누며 노출이 없으면 —로 표시합니다. 수집 중단과
            실제 0건은 구별할 수 없습니다.
          </p>
        </>
      )}
    </section>
  );
}

function BandTable({ days }: { days: Day[] }) {
  const rows = bandRows(days);
  const known = totals(rows);
  const all = totals(days);
  const high = totals(rows.slice(0, 2));
  const mid = rows.find((r) => r.band === "50")!;
  const delta = (key: "clicked" | "saved") => {
    if (!high.viewed || !mid.viewed) return "비교 대기";
    const diff = 100 * (high[key] / high.viewed - mid[key] / mid.viewed);
    return (diff > 0 ? "+" : "") + diff.toFixed(1) + "%p";
  };
  return (
    <section className={panel}>
      <h2 className="text-lg font-bold">추천 점수별 반응</h2>
      <p className="mt-1 text-sm text-slate-500">
        점수가 확인된 노출 {format(known.viewed)}건 · 구간 미분류{" "}
        {format(all.viewed - known.viewed)}건
      </p>
      <div className="my-4 rounded-xl bg-indigo-50 p-4 dark:bg-indigo-950">
        <h3 className="font-semibold">80% 이상과 50%대 비교</h3>
        <p className="mt-1 text-sm">
          노출 {format(high.viewed)}건 대 {format(mid.viewed)}건
        </p>
        <div className="mt-3 flex flex-wrap gap-6 text-sm">
          <span>
            클릭률 차이 <strong>{delta("clicked")}</strong>
          </span>
          <span>
            저장률 차이 <strong>{delta("saved")}</strong>
          </span>
        </div>
      </div>
      {!known.viewed && (
        <p className="mb-3 text-sm">
          이 기간에 점수와 함께 집계된 노출이 없습니다.
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[500px] text-right text-sm">
          <caption className="sr-only">
            카드에 표시된 점수별 반응 건수와 비율
          </caption>
          <thead>
            <tr>
              {["점수", "노출", "클릭", "클릭률", "저장", "저장률"].map((h) => (
                <th key={h} className="py-2 first:text-left">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.band}
                className="border-t border-slate-100 dark:border-slate-800"
              >
                <th scope="row" className="py-3 text-left font-medium">
                  {r.label}
                </th>
                <td>{format(r.viewed)}</td>
                <td>{format(r.clicked)}</td>
                <td className="font-semibold text-indigo-600 dark:text-indigo-300">
                  {rate(r.clicked, r.viewed)}
                </td>
                <td>{format(r.saved)}</td>
                <td className="font-semibold text-teal-700 dark:text-teal-300">
                  {rate(r.saved, r.viewed)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-xs leading-5 text-slate-500">
        차이는 80% 이상 구간의 비율에서 50%대 비율을 뺀 값입니다. 점수 구간이
        바뀌면 같은 카드도 새 구간에서 한 번 더 집계합니다. 구간 미분류 기록은
        전체 합계에만 포함합니다. 노출이 적거나 카드 위치가 다르면 비율 차이가
        커질 수 있습니다.
      </p>
    </section>
  );
}

function Experiment({ days }: { days: Day[] }) {
  const rows = ["A", "B"].map((group) => ({
    group,
    ...totals(
      days.flatMap((d) => (d.variants?.[group] ? [d.variants[group]] : [])),
    ),
  }));
  const [a, b] = rows;
  function difference(key: "clicked" | "saved") {
    if (!a.viewed || !b.viewed) return "비교 대기";
    const value = 100 * (b[key] / b.viewed - a[key] / a.viewed);
    return (value > 0 ? "+" : "") + value.toFixed(2) + "%p";
  }
  return (
    <section className={panel}>
      <h2 className="font-bold text-lg">추천 방식 A/B 비교</h2>
      <p className="my-2 text-sm text-slate-500">
        A는 기존 추천, B는 저장 공고 유사도와 추천순 다양성 보정을 적용합니다.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {rows.map((row) => (
          <div
            key={row.group}
            className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800"
          >
            <strong>
              {row.group} · 노출 {format(row.viewed)}건
            </strong>
            <p className="mt-2">
              클릭 {format(row.clicked)}건 ({rate(row.clicked, row.viewed)})
            </p>
            <p>
              저장 {format(row.saved)}건 ({rate(row.saved, row.viewed)})
            </p>
          </div>
        ))}
      </div>
      <p className="mt-4 font-medium">
        B − A　클릭률 {difference("clicked")} · 저장률 {difference("saved")}
      </p>
      <p className="mt-2 text-xs text-slate-500">
        그룹이 기록된 노출만 집계합니다. 같은 계정의 반복 노출이 포함되며 이
        수치만으로 통계적 유의성을 판단할 수 없습니다.
      </p>
    </section>
  );
}
