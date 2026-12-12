import test from "node:test";
import assert from "node:assert/strict";
import { buildCharterSurvey, charterTargets, charterAnalysis, CHARTER_GROUPS, CHARTER_POLL_IDS } from "../lib/presentation/charter-survey.ts";
import { REVIEW_POLL_IDS } from "../lib/presentation/poll-analysis.ts";

function fixture() {
  const catalog = CHARTER_POLL_IDS.map(id => ({ poll: { id, title: `4Q-${id - 14}) Synthetic full question ${id}?`, quarter: "2026-q4", poll_type: "choice", vote_mode: "single", results_visibility: "after_close", is_hidden: false }, status: "ACTIVE", server_time: "2026-02-01T00:00:00Z", results: { participant_count: 4, total_votes: 4, counts: { [id * 10]: 2, [id * 10 + 1]: 2 } } }));
  const options = catalog.flatMap((row, index) => Array.from({ length: [4,3,3,3,3,2,3,3,4,4,3,4,3][index] }, (_, i) => ({ id: row.poll.id * 10 + i, poll_id: row.poll.id, label: `Synthetic choice ${i + 1}`, display_order: i + 1 })));
  return { catalog, options };
}
test("fixed separate group has exactly 3 slides, 13 questions and 42 options; no private fields", () => {
  const f = fixture(), data = buildCharterSurvey(f.catalog, f.options, 8, true);
  assert.equal(CHARTER_GROUPS.length, 3); assert.deepEqual(CHARTER_POLL_IDS, Array.from({ length: 13 }, (_, i) => i + 15));
  assert.deepEqual(REVIEW_POLL_IDS, [1,9,10,11,12,13,14]);
  assert.equal(data.polls.length, 13); assert.equal(data.polls.flatMap(p => p.options).length, 42);
  assert.equal(data.activeMembers, 8); assert.match(data.snapshotKst, /09:00:00 KST$/);
  assert(data.polls.every(p => p.question.startsWith("Synthetic full question") && p.respondents === 4 && p.options[0].percentage === 50));
  assert(data.polls.every(p => p.options.filter(o => o.leading).length === 2));
  assert.equal(data.polls[0].options[2].count, 0); assert.equal(data.polls[0].options[2].leading, false);
  for (const field of ["participant_id", "display_name", "text_response", "responses"]) assert(!JSON.stringify(data).includes(field));
});
test("member gate rejects ongoing after-close results even when passed unfiltered RPC data", () => {
  for (const mutate of [() => {}, f => f.catalog.pop(), f => f.catalog[0].poll.is_hidden = true, f => f.catalog[0].poll.quarter = "2027-q1", f => f.catalog[0].results = null]) {
    const f = fixture(); mutate(f); assert.equal(charterTargets(f.catalog, false), null); assert.throws(() => buildCharterSurvey(f.catalog, f.options, 8, false));
  }
  for (const mutate of [f => f.catalog[0].poll.is_hidden = true, f => f.catalog[0].status = "HIDDEN", f => f.catalog.pop()]) { const f = fixture(); mutate(f); assert.equal(charterTargets(f.catalog, true), null); }
  const f = fixture(); for (const row of f.catalog) row.status = "CLOSED";
  assert.equal(buildCharterSurvey(f.catalog, f.options, 8, false).adminPreview, false);
  for (const row of f.catalog) { row.status = "ACTIVE"; row.poll.results_visibility = "live"; }
  assert(charterTargets(f.catalog, false));
});
test("invalid totals, denominator, options, single-choice contract and snapshot fail closed", () => {
  for (const mutate of [f => f.catalog[0].results.total_votes++, f => f.catalog[0].results.participant_count++, f => f.catalog[0].results.counts[150] = -1, f => f.catalog[0].results.counts[99999] = 1, f => f.catalog[0].poll.vote_mode = "multiple", f => f.options.shift(), f => f.options.push(f.options[0]), f => f.options[0].display_order = 2, f => f.catalog[0].server_time = "bad", f => f.catalog[0].server_time = "2026-02-02T00:00:00Z"]) {
    const f = fixture(); mutate(f); assert.throws(() => buildCharterSurvey(f.catalog, f.options, 8, true));
  }
  const f = fixture(); assert.throws(() => buildCharterSurvey(f.catalog, f.options, 3, true));
  for (const row of f.catalog) row.results = { counts: {}, participant_count: 0, total_votes: 0 };
  assert(buildCharterSurvey(f.catalog, f.options, 8, true).polls.every(p => p.options.every(o => !o.leading) && p.analysis.includes("아직 응답")));
});
test("analysis updates sums, changed leaders, ties and majority using respondents only", () => {
  const rows = counts => counts.map((count, i) => ({ count, label: `Synthetic ${i + 1}` }));
  assert.match(charterAnalysis(16, rows([1,5,2]), 8), /합계는 3명, 차등 출자는 5명.*차등 출자/);
  assert.match(charterAnalysis(23, rows([1,2,5,0]), 8), /1년 이하 응답은 3명/);
  assert.match(charterAnalysis(26, rows([1,2,2,3]), 8), /과반을 넘지 않아/);
  assert.match(charterAnalysis(26, rows([0,1,1,6]), 8), /응답자 과반을 넘지만/);
  assert.match(charterAnalysis(27, rows([2,2,2]), 6), /각각 2명으로 동률/);
  assert.match(charterAnalysis(27, rows([1,2,3]), 6), /Synthetic 3/);
  assert.match(charterAnalysis(24, rows([0,0,8,0]), 8), /허용·금지를 정한 결과는 아닙니다/);
  for (const id of CHARTER_POLL_IDS) for (const counts of [[0,1,7,0],[3,3,1,1]]) {
    const text = charterAnalysis(id, rows(counts), 8);
    assert(!text.includes("가결") && !text.includes("확정"));
  }
});
