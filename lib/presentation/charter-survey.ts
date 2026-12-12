import type { PollOption, PollSummary } from "../supabase/types.ts";

// Independent of the seven earlier surveys. Never select the latest N polls.
export const CHARTER_GROUPS = [
  { id: "charter-contributions", number: "14", title: "미납과 지분 처리", ids: [15, 16, 17, 18] },
  { id: "charter-withdrawal", number: "15", title: "탈퇴와 정산 기준", ids: [19, 20, 21, 22, 23] },
  { id: "charter-financing", number: "16", title: "토지 구입 후 자금조달", ids: [24, 25, 26, 27] },
] as const;
export const CHARTER_POLL_IDS = CHARTER_GROUPS.flatMap(group => [...group.ids]);
const optionCounts = [4, 3, 3, 3, 3, 2, 3, 3, 4, 4, 3, 4, 3];

/** Admin permission is established by the server session, never a URL flag. */
export function charterTargets(catalog: PollSummary[], admin: boolean): PollSummary[] | null {
  const targets = CHARTER_POLL_IDS.map(id => catalog.find(row => String(row.poll.id) === String(id)));
  if (targets.some(row => !row || row.poll.quarter !== "2026-q4" || row.poll.is_hidden || row.status === "HIDDEN" || !row.results ||
    !(admin || row.poll.results_visibility === "live" || row.poll.results_visibility === "after_close" && row.status === "CLOSED"))) return null;
  return targets as PollSummary[];
}

type AnalysisOption = { label: string; count: number };
/** Every numerical statement and comparison follows the same current snapshot. */
export function charterAnalysis(id: number, options: AnalysisOption[], respondents: number): string {
  if (!respondents) return "아직 응답이 없어 선호를 해석할 수 없습니다.";
  const n = options.map(row => row.count);
  const maximum = Math.max(...n);
  const leaders = options.filter(row => row.count === maximum);
  const top = options.findIndex(row => row.count === maximum);
  const tied = leaders.length > 1;
  if (id === 16) {
    const same = n[0] + n[2];
    return `두 동일 출자 방식의 합계는 ${same}명, 차등 출자는 ${n[1]}명으로 ${same === n[1] ? "동률입니다" : same > n[1] ? "동일 출자 유지가 더 선호됩니다" : "차등 출자가 더 선호됩니다"}.`;
  }
  if (id === 23) return `${tied ? "최다 선택은 동률이며" : `${options[top].label}이 ${maximum}명으로 최다이며`}, 6개월과 1년을 합한 1년 이하 응답은 ${n[0] + n[1]}명입니다.`;
  if (tied) {
    if (id === 15 && n[1] === maximum && n[3] === maximum && leaders.length === 2) return `최대 6개월과 사유별 결정이 각각 ${maximum}명으로 동률이며, 유예 범위는 추가 논의가 필요합니다.`;
    if (id === 21 && n[1] === maximum && n[2] === maximum && leaders.length === 2) return `사전 기준에 따른 전액 지급과 총회의 개별 결정이 각각 ${maximum}명으로 동률이며, 예외 처리 방식은 미합의입니다.`;
    if (id === 27 && leaders.length === 3) return `세 방식이 각각 ${maximum}명으로 동률이어서, 차입 승인 규칙을 추가로 논의해야 합니다.`;
    return `최다 선택 ${leaders.length}개 보기가 각각 ${maximum}명으로 동률이며, 추가 논의가 필요합니다.`;
  }
  if (id === 17 && top === 0) return `모든 안건의 1인 1표가 ${maximum}명으로 최다이며, 재산 관련 안건의 예외 여부는 추가 논의가 필요합니다.`;
  if (id === 18 && top === 0) return `회원 자격과 납입 의무를 유지하며 협의하자는 방향이 ${maximum}명으로 가장 많이 선택됐습니다.`;
  if (id === 19 && top === 0) return `원칙적 무환급이 ${maximum}명으로 최다이며, 환급을 허용하는 두 대안의 합계는 ${n[1] + n[2]}명입니다.`;
  if (id === 20 && top === 1) return `실제 출자금액의 차이를 퇴사 정산에 반영하자는 의견이 ${maximum}명으로 최다입니다.`;
  if (id === 22 && top === 0) return `양도 금지가 ${maximum}명으로 최다이며, 일정 범위에서 양도를 허용하는 두 대안의 합계는 ${n[1] + n[2]}명입니다.`;
  if (id === 24) return `우선 검토 방법의 최다 선택: ${options[top].label.replace(/[.。]$/, "")} (${maximum}명). 다른 조달 방법의 허용·금지를 정한 결과는 아닙니다.`;
  if (id === 25 && top < 2) return `단계마다 전원 동의는 ${n[0]}명, 사전 부담 상한 내 집행은 ${n[1]}명으로, 동의를 받는 방식에 추가 논의가 필요합니다.`;
  if (id === 26 && top === 3) return `사업별 심사가 ${maximum}명으로 최다${maximum * 2 <= respondents ? "이지만 응답자 과반을 넘지 않아" : "이며 응답자 과반을 넘지만"}, 차입 한도는 별도 합의가 필요합니다.`;
  return `최다 선택: ${options[top].label.replace(/[.。]$/, "")} (${maximum}명). 정식 의결과는 구분해야 합니다.`;
}

function requireValue(value: unknown): asserts value { if (!value) throw new Error("CHARTER_SURVEY_UNAVAILABLE"); }

/** Existing RPC counts are distinct per option through the canonical selection PK
 * (poll_id, participant_id, option_id); participant_count is count(distinct participant_id).
 * No identities, raw ballots or historical vote events enter this aggregate model. */
export function buildCharterSurvey(catalog: PollSummary[], options: PollOption[], activeMembers: number, admin: boolean) {
  const targets = charterTargets(catalog, admin);
  requireValue(targets && Number.isInteger(activeMembers) && activeMembers > 0);
  const time = targets[0].server_time;
  requireValue(Number.isFinite(Date.parse(time)) && targets.every(row => row.server_time === time));
  const polls = targets.map(({ poll, results, status }, index) => {
    requireValue(poll.poll_type === "choice" && poll.vote_mode === "single" && poll.title.trim());
    const respondents = results!.participant_count;
    requireValue(Number.isInteger(respondents) && respondents >= 0 && respondents <= activeMembers);
    const rows = options.filter(row => String(row.poll_id) === String(poll.id)).sort((a, b) => a.display_order - b.display_order);
    requireValue(rows.length === optionCounts[index] && new Set(rows.map(row => String(row.id))).size === rows.length && new Set(rows.map(row => row.display_order)).size === rows.length);
    requireValue(Object.entries(results!.counts).every(([id, count]) => rows.some(row => String(row.id) === id) && Number.isInteger(count) && count >= 0 && count <= respondents));
    const mapped = rows.map(row => ({ id: String(row.id), label: row.label, count: results!.counts[String(row.id)] ?? 0 }));
    requireValue(mapped.every(row => row.label.trim()) && mapped.reduce((sum, row) => sum + row.count, 0) === respondents && results!.total_votes === respondents);
    const maximum = Math.max(...mapped.map(row => row.count));
    return { id: Number(poll.id), question: poll.title.replace(/^4Q-\d+\)\s*/, ""), respondents,
      ongoing: status !== "CLOSED", options: mapped.map(row => ({ ...row, leading: maximum > 0 && row.count === maximum,
        percentage: respondents ? row.count / respondents * 100 : 0 })),
      analysis: charterAnalysis(Number(poll.id), mapped, respondents) };
  });
  return { polls, activeMembers, adminPreview: admin && targets.some(row => row.poll.results_visibility === "after_close" && row.status !== "CLOSED"),
    snapshotAt: time, snapshotKst: new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", dateStyle: "short", timeStyle: "medium" }).format(new Date(time)) + " KST" };
}

export type CharterSurvey = ReturnType<typeof buildCharterSurvey>;
