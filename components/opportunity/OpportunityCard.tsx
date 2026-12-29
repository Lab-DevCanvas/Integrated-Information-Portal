"use client";
import {useEffect,useRef} from "react";
import {scoreBand} from "@/lib/account/fitStats";
import {count,attribute} from "@/lib/account/recommendationMetrics";
import type { ContestFit } from "@/lib/scoring/contestFit";
import { discoveryLabel } from "@/lib/discovery";
import Link from "next/link";
import { getSubCategoryLabel } from "@/lib/categories";
import type { JudgeStatus, Opportunity, ScoreResult } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { ScoreBadge } from "./ScoreBadge";
import { DdayBadge } from "./DdayBadge";
import { EligibilityBadgeRow } from "./EligibilityBadgeRow";
import { SaveButton } from "./SaveButton";
import { CompareButton } from "./CompareButton";

interface OpportunityCardProps {
  opportunity: Opportunity;
  hideOrganizer?: boolean;
  score?: ScoreResult;
  eligibilityStatus?: JudgeStatus;
  fit?: ContestFit;
  matchReason?: string;
}

export function OpportunityCard({ opportunity, hideOrganizer, score, matchReason, eligibilityStatus, fit }: OpportunityCardProps) {
  const status = eligibilityStatus ?? score?.eligibilityJudgement.overall;
  const node = useRef<HTMLDivElement>(null);
  const seen = useRef(new Set<string>());
  const eligible = status !== "fail" && fit !== undefined;
  const id = opportunity.id;
  const band=scoreBand(fit?.percent??0);
  const group=opportunity.experiment;
  const exposure=id+"-"+band+"-"+group;
  function interact(click:boolean) {
    if (!eligible) return;
    if (!seen.current.has(exposure)) {
      seen.current.add(exposure);
      count("viewed",band,group);
    }
    attribute(id,click,band,group);
  }
  useEffect(() => {
    if (!node.current || !eligible || seen.current.has(exposure) || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => {
      if (!document.hidden && !seen.current.has(exposure) && entries.some(entry => entry.intersectionRatio >= .5)) {
        seen.current.add(exposure);
        count("viewed",band,group);
        observer.disconnect();
      }
    }, {threshold:.5});
    const target = node.current;
    const watch = () => {
      observer.disconnect();
      if (!document.hidden && !seen.current.has(exposure)) observer.observe(target);
    };
    watch();
    document.addEventListener("visibilitychange",watch);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange",watch); };
  },[eligible,exposure,band,group]);
  return (
    <Card className="group p-4 transition-shadow hover:shadow-md sm:p-5">
      <div ref={node} className="flex items-start gap-3 sm:gap-4">
        {status === "fail" && opportunity.dataOrigin === "crawling" ? <span className="shrink-0 rounded-xl bg-rose-50 p-2 text-xs font-semibold text-rose-700">지원 대상 아님</span> : <ScoreBadge score={fit?.percent ?? score?.totalScore} />}

        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>{discoveryLabel(opportunity) ?? getSubCategoryLabel(opportunity.subCategoryId)}</span>
            {!hideOrganizer && (
              <>
                <span>·</span>
                <span className="truncate">{opportunity.organizer}</span>
              </>
            )}
          </div>
          <Link onClick={() => interact(true)} href={`/opportunities/${opportunity.id}`}>
            <h3 className="mb-1.5 line-clamp-1 text-base font-bold text-slate-900 group-hover:text-indigo-700 sm:text-lg dark:text-slate-50 dark:group-hover:text-indigo-400">
              {opportunity.title}
            </h3>
          </Link>
          <p className="line-clamp-2 text-sm text-slate-500 dark:text-slate-400">{opportunity.summary}</p>
        </div>

        <div className="flex shrink-0 flex-col gap-2">
          <SaveButton onSave={() => interact(false)} id={opportunity.id} />
          <CompareButton id={opportunity.id} />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <DdayBadge applyEndDate={opportunity.applyEndDate} isAlwaysOpen={opportunity.isAlwaysOpen} />
        {status && <EligibilityBadgeRow status={status} />}
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {opportunity.benefitDescription}
        </span>
      </div>

      {fit && <p className="mt-3 text-xs text-slate-500">{fit.label} · {fit.explanation}</p>}
      {matchReason && (
        <p className="mt-3 rounded-xl bg-indigo-50 px-3 py-2 text-xs leading-relaxed text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
          {matchReason}
        </p>
      )}
    </Card>
  );
}
