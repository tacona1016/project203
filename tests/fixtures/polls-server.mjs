import { pollImageFixture } from "./poll-images.mjs";
import http from "node:http";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
// Optional ignored, aggregate-only read-only review artifact. Never loaded by app code.
const charterReview = process.env.CHARTER_REVIEW_SNAPSHOT ? JSON.parse(await readFile(process.env.CHARTER_REVIEW_SNAPSHOT, "utf8")) : null;
let people, polls, options, votes, comments, sequence, choiceSelections;
let choiceLimitSchema = true;
let voteFailure = null, voteRequestCount = 0;
let participantFailure = null;
let participantFailureAfter = 0;
let participantRequestCount = 0;
let participationFailure = false, participationRequests = [];
let surveyFailure = false;
let charterRace = null;
const now = () => new Date().toISOString();
function reset() {
  people = Array.from({ length: 10 }, (_, i) => ({ id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, display_name: `친구${i + 1}`, is_active: true, display_order: i + 1, created_at: now() }));
  choiceLimitSchema = true; polls = []; options = []; votes = []; comments = []; choiceSelections = []; sequence = 100; voteFailure = null; voteRequestCount = 0; participationFailure = false; participationRequests = [];
  const slugs = ["land-priority", "changeable", "repeat", "upcoming", "closed", "hidden", "current-poll", "text-live", "text-private", "text-fixed", "choice-private", "multi-edit", "multi-private", "ui-multi", "ui-uncertain", "ui-failure", "ui-double"];
  slugs.forEach((slug, i) => {
    const id = i + 1, text = slug.startsWith("text-");
    polls.push({ max_choices_per_participant: null, id, slug, quarter: i === 6 ? "2027-q1" : "2026-q4", title: ["우선순위", "변경 가능 투표", "중복 투표", "예정 투표", "종료 투표", "숨긴 투표", "Current poll", "공개 의견", "종료 후 공개 의견", "수정 불가 의견", "비공개 집계"][i], description: "함께 검토할 기준입니다.", poll_type: text ? "text" : "choice", results_visibility: i >= 8 ? "after_close" : "live", text_max_length: 1000, vote_mode: i === 2 ? "multiple" : "single", allow_repeat_vote: i === 2, allow_vote_change: i === 1 || i === 8, is_closed: false, is_hidden: i === 5, created_at: now(), updated_at: now(), voting_starts_at: i === 3 ? new Date(Date.now() + 86400000).toISOString() : i === 4 ? new Date(Date.now() - 172800000).toISOString() : null, voting_ends_at: i === 3 ? new Date(Date.now() + 172800000).toISOString() : i === 4 ? new Date(Date.now() - 86400000).toISOString() : null });
    const p = polls.at(-1);
    if (i >= 11) Object.assign(p, { title: slug, vote_mode: "multiple", allow_repeat_vote: true, allow_vote_change: ["multi-edit", "multi-private", "ui-multi"].includes(slug), results_visibility: slug === "multi-private" ? "after_close" : "live" });
    if (!text) (p.vote_mode === "multiple" ? ["접근성", "환경", "토지 상태"] : ["접근성", "환경"]).forEach((label, j) => options.push({ id: id * 100 + j + 1, poll_id: id, label, display_order: j + 1 }));
  });
  votes.push({ id: 1, poll_id: 1, option_id: 101, text_response: null, participant_id: people[0].id, created_at: now(), updated_at: now() });
  choiceSelections = votes.filter(v => v.option_id !== null).map(v => ({ poll_id: v.poll_id, option_id: v.option_id, participant_id: v.participant_id, is_selected: true, created_at: v.created_at, updated_at: v.updated_at }));
}
reset();
function seedSurvey() {
  reset(); surveyFailure = false;
  for (const id of [1,9,10,11,12,13,14]) {
    const p = polls.find(p => p.id === id);
    Object.assign(p, { slug: `survey-${id}`, title: `Synthetic survey ${id}`, poll_type: id === 11 ? "text" : "choice", vote_mode: "single", is_hidden: false, is_closed: true, results_visibility: "after_close", quarter: "2026-q4" });
    options = options.filter(o => o.poll_id !== id); votes = votes.filter(v => v.poll_id !== id); choiceSelections = choiceSelections.filter(v => v.poll_id !== id);
    if (id === 11) {
      for (let i=0;i<2;i++) votes.push({ id: 9000+i, poll_id:id, option_id:null, text_response:i ? "1. 1\n2. 2\n3. 3\n4. 4" : "4/3/2/1", participant_id:people[i].id, created_at:now(), updated_at:now() });
    } else {
      const count = id===14 ? 9 : id===12 ? 6 : id===10 ? 4 : 3;
      if([12,14].includes(id))p.vote_mode="multiple";
      for (let i=0;i<count;i++) {
        options.push({id:id*100+i+1,poll_id:id,label:id===14?`합성 지역 · 북동부 교통권 ${i+1}`:`Synthetic option ${i+1}`,display_order:i+1});
        if(i < ([12,14].includes(id) ? 5 : Math.min(count,4)))choiceSelections.push({poll_id:id,option_id:id*100+i+1,participant_id:people[i%4].id,is_selected:true});
      }
    }
  }
}
function seedCharter() {
  seedSurvey();
  for (let index = 0; index < 13; index++) {
    const id = index + 15, original = charterReview?.polls.find(p => p.id === id);
    const base = { ...polls[0], id, slug: `charter-${id}`, title: `4Q-${index + 1}) 합성 설문 ${index + 1}의 전체 질문입니다.`, is_closed: false, results_visibility: "after_close", voting_starts_at: null, voting_ends_at: null };
    const { options: reviewOptions, ...metadata } = original ?? {};
    delete metadata.respondents;
    polls = polls.filter(p => p.id !== id); polls.push({ ...base, ...metadata });
    options = options.filter(o => o.poll_id !== id); choiceSelections = choiceSelections.filter(s => s.poll_id !== id);
    const rows = reviewOptions ?? Array.from({ length: [4,3,3,3,3,2,3,3,4,4,3,4,3][index] }, (_, i) => ({ id: id * 100 + i, poll_id: id, label: `합성 보기 ${i + 1}`, display_order: i + 1, count: i < 2 ? 2 : 0 }));
    let person = 0;
    for (const { count, ...option } of rows) {
      options.push(option);
      // Only synthetic identities are used, including in private layout reviews.
      for (let j = 0; j < count; j++) choiceSelections.push({ poll_id: id, option_id: option.id, participant_id: people[person++].id, is_selected: true });
    }
  }
}
const status = p => p.is_hidden ? "HIDDEN" : p.is_closed || (p.voting_ends_at && new Date(p.voting_ends_at) <= new Date()) ? "CLOSED" : p.voting_starts_at && new Date(p.voting_starts_at) > new Date() ? "UPCOMING" : "ACTIVE";
function results(id) { const p = polls.find(p => p.id === Number(id)); const rows = p.poll_type === "choice" ? choiceSelections.filter(v => v.poll_id === p.id && v.is_selected) : votes.filter(v => v.poll_id === p.id); const counts = {}; rows.filter(v => v.option_id != null).forEach(v => counts[v.option_id] = (counts[v.option_id] || 0) + 1); return { counts, total_votes: rows.length, participant_count: new Set(rows.map(v => v.participant_id)).size }; }
const canSee = (p, admin) => admin || p.results_visibility === "live" || status(p) === "CLOSED";
const summary = (p, admin) => ({ poll: p, status: status(p), results: canSee(p, admin) ? results(p.id) : null, server_time: now() });
const detail = (p, admin) => !p || p.is_hidden && !admin ? null : ({ ...summary(p, admin), ...(admin ? {has_responses: votes.some(v=>v.poll_id===p.id)||choiceSelections.some(v=>v.poll_id===p.id)} : {}), options: p.poll_type === "choice" ? options.filter(o => o.poll_id === p.id) : [], responses: p.poll_type === "text" && canSee(p, admin) ? votes.filter(v => v.poll_id === p.id).map(v => ({ ...v, participant_name: people.find(person => person.id === v.participant_id).display_name })) : null });
const imageFixture=pollImageFixture({polls:()=>polls,options:()=>options,active:id=>people.some(p=>p.id===id&&p.is_active)});
function validLimit(data, optionCount) {
  const limit=data.max_choices_per_participant;
  return limit==null || typeof limit==="number" && Number.isInteger(limit) && limit>=2 && limit<=5 && limit<=optionCount && data.poll_type==="choice" && data.vote_mode==="multiple";
}
http.createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  const json = (value, code = 200) => res.writeHead(code).end(JSON.stringify(value));
  const fail = code => json({ code, message: "fixture validation rejected" }, 400);
  const url = new URL(req.url, "http://127.0.0.1:3102"); const chunks=[]; for await(const chunk of req)chunks.push(chunk); const raw=Buffer.concat(chunks); const body=raw.length&&(!url.pathname.startsWith("/storage/v1/")||req.method==="DELETE")?JSON.parse(raw.toString()):{};
  if(url.pathname==="/_test"){if(body.reset)imageFixture.reset();if(body.seedSurvey)seedSurvey();if(body.seedCharter){seedCharter();charterRace=null;}if(Object.hasOwn(body,"charterRace"))charterRace=body.charterRace;if(Object.hasOwn(body,"surveyFailure"))surveyFailure=body.surveyFailure;imageFixture.configure(body);}
  if(imageFixture.handle({req,res,url,raw,body,json}))return;
  if (url.pathname === "/_test") { if(Object.hasOwn(body,"choiceLimitSchema"))choiceLimitSchema=body.choiceLimitSchema; if(Object.hasOwn(body,"participationFailure")) participationFailure=body.participationFailure; if (body.reset) { reset(); participantFailure = null; participantFailureAfter = 0; } if (Object.hasOwn(body, "participantFailure")) { participantFailure = body.participantFailure; participantFailureAfter = body.participantFailureAfter ?? 0; participantRequestCount = 0; } if (Object.hasOwn(body, "voteFailure")) { voteFailure = body.voteFailure; voteRequestCount = 0; } if(body.changeParticipant) Object.assign(people.find(p=>p.id===body.changeParticipant.id),body.changeParticipant); if (body.changePoll) Object.assign(polls.find(p => p.slug === body.changePoll.slug), body.changePoll); return json({ participants: people, polls, options, votes, choiceSelections, comments, participantRequestCount, voteRequestCount, participationRequests, ...imageFixture.stats() }); }
  if (req.headers.apikey !== "fixture-only-backend-key") return json({ message: "server only" }, 403);
  const table = url.pathname.replace("/rest/v1/", "");
  const match = row => [...url.searchParams].every(([key, value]) => value.startsWith("eq.") ? String(row[key]) === value.slice(3) : value.startsWith("in.(") ? value.slice(4, -1).split(",").includes(String(row[key])) : true);
  const single = rows => req.headers.accept?.includes("vnd.pgrst.object") ? rows[0] : rows;
  if (req.method === "HEAD" && table === "participants") {
    res.setHeader("Content-Range", `*/${people.filter(match).length}`); return res.writeHead(200).end();
  }
  const joined = c => ({ ...c, participant: { id: c.participant_id, display_name: people.find(p => p.id === c.participant_id)?.display_name } });
  if (req.method === "GET") {
    if (["poll_choice_selections", "votes"].includes(table) && url.searchParams.get("select") === "poll_id") {
      participationRequests.push({ table, participant: url.searchParams.get("participant_id"), fields: url.searchParams.get("select") });
      if (participationFailure) return json({ code: "57014", message: "fixture-private-lookup-outage" }, 503);
      const rows = (table === "votes" ? votes : choiceSelections).filter(match).map(row => ({ poll_id: row.poll_id }));
      return json(rows);
    }
    if (table === "participants") participantRequestCount++;
    if (table === "participants" && participantFailure && participantFailureAfter-- <= 0) {
      if (participantFailure === "connection") { req.socket.destroy(); return; }
      if (participantFailure === "delayed") {
        // Eventually succeed: only the app's 10s deadline should turn this into 503.
        const rows = people.filter(match).map(({ id, display_name }) => ({ id, display_name }));
        setTimeout(() => { if (!res.destroyed) json(single(rows)); }, 15000);
        return;
      }
      if (participantFailure === "internal") return res.writeHead(200).end("invalid-json-fixture-upstream-detail");
      return json({ code: participantFailure === "timeout" ? "57014" : "XX000", message: "fixture-upstream-sensitive-detail-must-not-be-returned" }, 503);
    }
    if (table === "participants") { const fields=url.searchParams.get("select"); const rows=people.filter(match).map(p=>fields&&fields!=="*"?Object.fromEntries(fields.split(",").map(k=>[k,p[k]])):p); return json(single(rows)); }
    if (table === "polls") {
      if (url.searchParams.get("select") === "max_choices_per_participant" && !choiceLimitSchema) return fail("42703");
      return json(single(polls.filter(match)));
    }
    if (table === "poll_options") {
      if (charterRace && /\b15\b/.test(url.searchParams.get("poll_id") ?? "")) { Object.assign(polls.find(p => p.id === 15), charterRace); charterRace = null; }
      return surveyFailure ? json({message:"synthetic outage"},503) : json(options.filter(match));
    }
    if (table === "votes") { const rows = votes.filter(match); res.setHeader("Content-Range", `0-${Math.max(rows.length - 1, 0)}/${rows.length}`); return json(rows.slice(0, Number(url.searchParams.get("limit") || rows.length))); }
    if (table === "comments") return json(comments.filter(match).map(joined));
  }
  if (table === "rpc/get_poll_catalog") { const serverTime=now(); return json(polls.filter(p => (!body.p_slug || p.slug === body.p_slug) && (body.p_include_hidden || !p.is_hidden)).map(p => ({...summary(p, body.p_include_hidden),server_time:charterReview && p.id>=15 && p.id<=27 ? charterReview.snapshot_at : serverTime})).reverse()); }
  if (table === "rpc/get_poll_detail") return json(detail(polls.find(p => p.slug === body.p_slug), body.p_admin));
  if (table === "rpc/get_poll_results") return json(results(body.p_poll_id));
  if (table === "rpc/get_poll_participation") {
    const p = polls.find(p => p.id === Number(body.p_poll_id));
    if (!p || p.is_hidden) return fail("P0002");
    if (!people.some(person => person.id === body.p_participant_id && person.is_active)) return fail("42501");
    const rows = p.poll_type === "choice" ? choiceSelections.filter(v => v.poll_id === p.id && v.participant_id === body.p_participant_id && v.is_selected) : votes.filter(v => v.poll_id === p.id && v.participant_id === body.p_participant_id);
    const ids = rows.filter(v => v.option_id != null).map(v => v.option_id).sort((a,b) => a-b);
    return json({ option_id: ids[0] ?? null, option_ids: ids, has_participated: rows.length > 0, selection_count: ids.length, vote_count: rows.length, text_response: p.poll_type === "text" ? rows[0]?.text_response ?? null : null });
  }
  if (table === "rpc/submit_choice_ballot" || table === "rpc/submit_vote") {
    voteRequestCount++;
    const p = polls.find(p => p.id === Number(body.p_poll_id));
    const ids = [...new Set((body.p_option_ids ?? [body.p_option_id]).map(Number))].sort((a,b)=>a-b);
    if (!p || p.is_hidden) return json({ status: "poll_not_found" });
    if (p.poll_type !== "choice") return json({ status: "invalid_poll_type" });
    if (!people.some(person => person.id === body.p_participant_id && person.is_active)) return json({ status: "inactive_participant" });
    if (status(p) === "CLOSED") return json({ status: "poll_closed" });
    if (status(p) === "UPCOMING") return json({ status: "poll_upcoming" });
    if (!ids.length || ids.length > 20 || p.vote_mode === "single" && ids.length !== 1 || table.endsWith("submit_vote") && p.vote_mode !== "single") return json({ status: "invalid_selection" });
    if (p.vote_mode === "multiple" && p.max_choices_per_participant != null && ids.length > p.max_choices_per_participant) return json({status:"selection_limit_exceeded"});
    if (ids.some(id => !options.some(o => o.poll_id === p.id && o.id === id))) return json({ status: "invalid_option" });
    const previous = choiceSelections.filter(v => v.poll_id === p.id && v.participant_id === body.p_participant_id);
    const before = previous.filter(v => v.is_selected).map(v=>v.option_id).sort((a,b)=>a-b);
    if (previous.length && !p.allow_vote_change) return json({ status: "already_voted" });
    if (voteFailure === "before") return json({ code: "XX000", message: "fixture write refused" }, 503);
    const unchanged = JSON.stringify(ids) === JSON.stringify(before);
    const staged = structuredClone(choiceSelections);
    for (const row of staged.filter(v => v.poll_id === p.id && v.participant_id === body.p_participant_id)) { row.is_selected = ids.includes(row.option_id); row.updated_at = now(); }
    for (const id of ids) if (!staged.some(v=>v.poll_id===p.id&&v.participant_id===body.p_participant_id&&v.option_id===id)) staged.push({poll_id:p.id,participant_id:body.p_participant_id,option_id:id,is_selected:true,created_at:now(),updated_at:now()});
    if (voteFailure === "constraint") return fail("23514"); // Failure before commit leaves the previous set intact.
    choiceSelections = staged;
    if (voteFailure === "after") { req.socket.destroy(); return; }
    if (voteFailure === "malformed") return res.writeHead(200).end("unreadable-fixture-acknowledgement");
    return json({ status: unchanged ? "unchanged" : previous.length ? "vote_changed" : "success" });
  }
  if (table === "rpc/submit_text_response") {
    const p = polls.find(p => p.id === Number(body.p_poll_id)), text = table.endsWith("submit_text_response"); let s = "success";
    const response = body.p_text_response?.trim();
    if (!p || p.is_hidden) s = "poll_not_found";
    else if ((p.poll_type === "text") !== text) s = "invalid_poll_type";
    else if (!people.some(person => person.id === body.p_participant_id && person.is_active)) s = "inactive_participant";
    else if (status(p) === "CLOSED") s = "poll_closed";
    else if (status(p) === "UPCOMING") s = "poll_upcoming";
    else if (text && !response) s = "invalid_response";
    else if (text && Array.from(response).length > p.text_max_length) s = "response_too_long";
    else if (!text && !options.some(o => o.poll_id === p.id && o.id === Number(body.p_option_id))) s = "invalid_option";
    else {
      const previous = votes.filter(v => v.poll_id === p.id && v.participant_id === body.p_participant_id);
      if ((text || p.vote_mode === "single") && previous.length) {
        if (!p.allow_vote_change) s = "already_voted";
        else if (previous.length > 1) s = "legacy_votes_conflict";
        else if (text ? previous[0].text_response === response : previous[0].option_id === Number(body.p_option_id)) s = "unchanged";
        else { Object.assign(previous[0], text ? { text_response: response } : { option_id: Number(body.p_option_id) }, { updated_at: now() }); s = "vote_changed"; }
      } else { const stamp = now(); votes.push({ id: ++sequence, poll_id: p.id, participant_id: body.p_participant_id, option_id: text ? null : Number(body.p_option_id), text_response: text ? response : null, created_at: stamp, updated_at: stamp }); }
    }
    return json({ status: s });
  }
  if (table === "rpc/admin_create_poll") {
    const d = body.p_data, id = ++sequence, slug = "poll-" + randomUUID();
    if (d.poll_type === "choice" && d.options.length < 2) return fail("22023");
    if (!validLimit(d, d.options.length)) return fail("22023");
    polls.push({ max_choices_per_participant: null, id, slug, ...d, allow_repeat_vote: d.vote_mode === "multiple", is_closed: false, created_at: now(), updated_at: now() });
    if (d.poll_type === "choice") d.options.forEach((label, i) => options.push({ id: ++sequence, poll_id: id, label, display_order: i + 1 }));
    return json({ slug });
  }
  if (table === "rpc/admin_update_poll") {
    const p = polls.find(p => p.id === Number(body.p_poll_id)), d = body.p_data, previous = [...votes.filter(v => v.poll_id === p.id), ...choiceSelections.filter(v => v.poll_id === p.id)], voted = previous.length > 0;
    const nextLimit = Object.hasOwn(d,"max_choices_per_participant") ? d.max_choices_per_participant : p.max_choices_per_participant ?? null;
    if (voted && nextLimit !== (p.max_choices_per_participant ?? null)) return fail("P2035");
    if (!validLimit({...d,max_choices_per_participant:nextLimit},d.options.length || options.filter(o=>o.poll_id===p.id).length)) return fail("22023");
    if (voted && p.quarter !== d.quarter) return fail("P2031");
    if (voted && (p.poll_type !== d.poll_type || p.vote_mode !== d.vote_mode)) return fail("P2032");
    if (previous.some(v => v.text_response && Array.from(v.text_response).length > d.text_max_length)) return fail("P2033");
    const labels = options.filter(o => o.poll_id === p.id).map(o => o.label);
    if (voted && d.options.length && JSON.stringify(labels) !== JSON.stringify(d.options)) return fail("P2032");
    if (!voted && d.poll_type === "choice" && d.options.length < 2) return fail("22023");
    if (!voted && (p.poll_type !== d.poll_type || d.poll_type === "choice" && JSON.stringify(labels) !== JSON.stringify(d.options))) {
      options = options.filter(o => o.poll_id !== p.id);
      if (d.poll_type === "choice") d.options.forEach((label, i) => options.push({ id: ++sequence, poll_id: p.id, label, display_order: i + 1 }));
    }
    const values = Object.fromEntries(Object.entries(d).filter(([key]) => key !== "options")); Object.assign(p, values, { updated_at: now() }); return json({ slug: p.slug });
  }
  if (table === "rpc/admin_set_poll_state") {
    const p = polls.find(p => p.id === Number(body.p_poll_id));
    if (body.p_action === "close") p.is_closed = true; if (body.p_action === "reopen") p.is_closed = false;
    if (body.p_action === "hide") p.is_hidden = true; if (body.p_action === "unhide") p.is_hidden = false;
    return json({ slug: p.slug });
  }
  if (table === "comments") { const row = { id: ++sequence, ...body, created_at: now() }; comments.unshift(row); return json(joined(row), 201); }
  return json({ message: "unsupported fixture call", table }, 404);
}).listen(3102, "127.0.0.1", () => console.log("Poll types protocol fixture ready; production is not used."));
