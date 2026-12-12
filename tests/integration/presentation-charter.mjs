import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

export async function runCharterChecks({ a, anonymous, base, adminPassword, browser }) {
  assert.equal(base, "http://127.0.0.1:3100", "Only the isolated local fixture is allowed");
  const out = path.resolve(".verification/charter-review"); await mkdir(out, { recursive: true });
  const review = process.env.CHARTER_REVIEW_SNAPSHOT ? JSON.parse(await readFile(process.env.CHARTER_REVIEW_SNAPSHOT, "utf8")) : null;
  const configure = async body => assert.equal((await fetch("http://127.0.0.1:3102/_test", { method: "POST", body: JSON.stringify(body) })).status, 200);
  const route = "/quarter/2026-q4", checks = [];
  const check = (name, value) => { assert.ok(value, name); checks.push(name); };
  await configure({ seedCharter: true });
  check("Anonymous presentation remains protected", (await anonymous.call(route)).status === 307);
  let html = await (await a.call(route + "?preview=true&admin=true")).text();
  check("Member and forged preview flags withhold all charter aggregates", html.includes("마감 후 공개") && !html.includes("data-charter-poll="));
  check("Original summary remains available independently", html.includes('data-poll-id="14"'));
  check("Sixteen sections preserve original numbering", (html.match(/data-presentation-section="true"/g) || []).length === 16);
  assert.equal((await a.call("/api/admin/access", "POST", { password: adminPassword })).status, 200);
  html = await (await a.call(route)).text();
  check("Existing admin session permits explicitly labeled preview", html.includes("관리자 미리보기") && (html.match(/data-charter-poll=/g) || []).length === 13);
  if (browser) await verifyBrowser({ base, cookies: [...a.cookies], out, check, review });
  await configure({ changePoll: { slug: review?.polls[0].slug ?? "charter-15", is_hidden: true } });
  html = await (await a.call(route)).text();
  check("Hidden target withholds even administrator preview", !html.includes("data-charter-poll="));
  await configure({ seedCharter: true, surveyFailure: true });
  html = await (await a.call(route)).text();
  check("Upstream option outage never fabricates zero results", !html.includes("data-charter-poll=") && html.includes("설문 결과를 불러오지 못했습니다."));
  await configure({ surveyFailure: false });
  assert.equal((await a.call("/api/admin/access/lock", "POST")).status, 200);
  html = await (await a.call(route)).text();
  check("Removing admin session restores member gate", html.includes("마감 후 공개") && !html.includes("data-charter-poll="));
  for (let id = 15; id <= 27; id++) await configure({ changePoll: { slug: review?.polls.find(p => p.id === id).slug ?? `charter-${id}`, is_closed: true } });
  html = await (await a.call(route)).text();
  check("All closed after-close targets become visible to members", (html.match(/data-charter-poll=/g) || []).length === 13 && !html.includes("관리자 미리보기"));
  await configure({ charterRace: { is_closed: false, results_visibility: "after_close" } });
  html = await (await a.call(route)).text();
  check("Reopening during aggregate loading withholds every charter result", !html.includes("data-charter-poll="));
  await configure({ seedCharter: true });
  assert.equal((await a.call("/api/admin/access", "POST", { password: adminPassword })).status, 200);
  await configure({ charterRace: { title: "Synthetic concurrent edit", updated_at: "2026-02-02T00:00:00Z" } });
  html = await (await a.call(route)).text();
  check("Concurrent metadata edit fails closed in admin preview", !html.includes("data-charter-poll=") && html.includes("설문 결과를 불러오지 못했습니다."));
  const report = { status: "passed", scope: review ? "Read-only Production aggregate snapshot, isolated local synthetic member/admin sessions" : `Synthetic HTTP fixtures${browser ? " and authenticated Chrome" : ""}`, checks };
  await writeFile(path.join(out, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
}

async function verifyBrowser({ base, cookies, out, check, review }) {
  const { chromium } = await import(pathToFileURL(path.resolve(process.env.PLAYWRIGHT_MODULE ?? "../board-feature-branch/.verification/tools/playwright-core/package/index.mjs")).href);
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_BIN ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
  const context = await browser.newContext({ reducedMotion: "reduce" });
  await context.addCookies(cookies.map(([name, value]) => ({ name, value, url: base, httpOnly: true, sameSite: "Lax" })));
  const page = await context.newPage(), errors = [], measurements = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (/hydration failed|did not match/i.test(message.text())) errors.push(message.text()); });
  const route = base + "/quarter/2026-q4", ids = ["charter-contributions", "charter-withdrawal", "charter-financing"];
  const toc = async id => {
    await page.locator(".presentation-toc-toggle").click();
    await page.locator(`.presentation-toc a[href="#${id}"]`).click();
    await page.waitForFunction(id => document.querySelector(`.presentation-toc a[href="#${id}"]`)?.getAttribute("aria-current") === "location", id);
  };
  try {
    await page.goto(route, { waitUntil: "networkidle" });
    await page.waitForFunction(() => document.querySelectorAll("[data-presentation-section]").length === 16 && !document.querySelector(".presentation-toc-toggle").disabled);
    check("TOC contains sixteen unique slide IDs/numbers", await page.locator("[data-presentation-section]").evaluateAll(slides => new Set(slides.map(s => s.id)).size === 16 && new Set(slides.map(s => s.dataset.sectionNumber)).size === 16));
    check("All thirteen questions and forty-two options are rendered", await page.locator("[data-charter-poll]").count() === 13 && await page.locator(".charter-options li").count() === 42);
    const cards = await page.locator("[data-charter-poll]").evaluateAll(cards => cards.map(card => ({ id: Number(card.dataset.charterPoll), question: card.querySelector("h3").textContent, meta: card.querySelector(".charter-card-meta").textContent, analysis: card.querySelector(".charter-analysis").textContent, options: [...card.querySelectorAll(".charter-options li")].map(li => ({ label: li.querySelector(".charter-option-label span").textContent, count: Number(li.querySelector("strong").textContent.replace("명", "")), leading: li.dataset.leading === "true", width: parseFloat(li.querySelector(".charter-option-track span").style.width) })) })));
    for (const card of cards) {
      const expected = review?.polls.find(p => p.id === card.id);
      const respondents = expected?.respondents ?? 4;
      check(`Q${card.id - 14} single-choice sum and respondent denominator`, card.options.reduce((s, o) => s + o.count, 0) === respondents && card.meta.includes(`응답 ${respondents}명 / 전체 대상 ${review?.active_members ?? 10}명`));
      const max = Math.max(...card.options.map(o => o.count));
      check(`Q${card.id - 14} zeros, all ties, and respondent-scaled bars`, card.options.every(o => o.leading === (max > 0 && o.count === max) && Math.abs(o.width - o.count / respondents * 100) < .001));
      if (expected) {
        assert.equal(card.question, expected.title.replace(/^4Q-\d+\)\s*/, ""));
        assert.deepEqual(card.options.map(o => [o.label, o.count]), expected.options.map(o => [o.label, o.count]));
      }
    }
    check("One KST snapshot is shared by all three slides", new Set(await page.locator(".presentation-charter-results .presentation-source > span:first-child").allTextContents()).size === 1);
    check("Each source distinguishes consultation and formal resolutions", (await page.locator(".presentation-charter-results .presentation-source").allTextContents()).every(text => text.includes("2026 Q4 정관 관련 설문") && text.includes("중간 집계") && text.includes("의견 수렴 결과이며 정식 의결과 구분") && text.includes("KST")));
    // Compare the original summary with/without only the added stylesheet rules.
    await page.setViewportSize({ width: 1920, height: 1080 }); await toc("results-overview");
    const summary = page.locator("#results-overview");
    const before = await summary.screenshot({ animations: "disabled" });
    await page.evaluate(() => {
      // Rules may be inside @media; delete through their actual container.
      const clean = container => { for (let i = container.cssRules.length - 1; i >= 0; i--) { const rule = container.cssRules[i]; if (rule.cssRules) clean(rule); else if (rule.selectorText?.includes("charter-")) container.deleteRule(i); } };
      for (const sheet of document.styleSheets) { try { clean(sheet); } catch {} }
    });
    check("Existing seven-poll summary pixels unchanged by new CSS", before.equals(await summary.screenshot({ animations: "disabled" })));
    await writeFile(path.join(out, "existing-summary.png"), before);
    for (const width of [390, 768, 1440, 1920]) {
      await page.setViewportSize({ width, height: 1080 });
      await page.goto(route, { waitUntil: "networkidle" });
      for (const id of ids) {
        await toc(id);
        check(`Reading mode has no horizontal overflow ${id} ${width}`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        check(`Reading source remains visible ${id} ${width}`, await page.locator(`#${id} .presentation-source`).evaluate(source => getComputedStyle(source).display !== "none" && source.getBoundingClientRect().height > 0));
        await page.locator(`#${id}`).screenshot({ path: path.join(out, `reading-${id}-${width}.png`), animations: "disabled" });
      }
      await toc(ids[0]);
      await page.getByRole("button", { name: "이전 섹션", exact: true }).click();
      await page.waitForFunction(() => location.hash === "#results-overview");
      await page.getByRole("button", { name: "다음 섹션", exact: true }).click();
      await page.waitForFunction(() => location.hash === "#charter-contributions");
      await page.locator(".presentation-mode-toggle").click();
      await page.waitForFunction(() => document.querySelector(".presentation-theme").dataset.mode === "presentation");
      await page.keyboard.press("ArrowLeft"); await page.waitForFunction(() => document.getElementById("results-overview").dataset.deckActive === "true");
      await page.keyboard.press("ArrowRight"); await page.waitForFunction(id => document.getElementById(id).dataset.deckActive === "true", ids[0]);
      for (let i = 0; i < ids.length; i++) {
        if (i) { await page.keyboard.press("ArrowRight"); await page.waitForFunction(id => document.getElementById(id).dataset.deckActive === "true", ids[i]); }
        const measure = await page.locator(`#${ids[i]}`).evaluate(slide => {
          const main = document.querySelector("main.presentation"), content = slide.querySelector(".site-container"), bounds = content.getBoundingClientRect();
          const bad = [...slide.querySelectorAll("h3,.charter-option-label,.charter-analysis")].some(el => getComputedStyle(el).webkitLineClamp !== "none" || el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
          return { width: innerWidth, slide: slide.id, contentBottom: bounds.bottom, height: innerHeight, scrollHeight: main.scrollHeight, clientHeight: main.clientHeight, clipped: bad, overflow: main.scrollWidth > main.clientWidth + 1 };
        }); measurements.push(measure);
        check(`No text clipping/overflow ${ids[i]} ${width}`, !measure.clipped && !measure.overflow);
        if (width === 1920) check(`One-screen presentation at 1920x1080 ${ids[i]}`, measure.contentBottom <= 1080 && measure.scrollHeight <= measure.clientHeight + 1);
        await page.screenshot({ path: path.join(out, `presentation-${ids[i]}-${width}.png`), animations: "disabled" });
      }
      await page.keyboard.press("PageUp"); await page.waitForFunction(() => document.getElementById("charter-withdrawal").dataset.deckActive === "true");
      await page.keyboard.press("PageDown"); await page.waitForFunction(() => document.getElementById("charter-financing").dataset.deckActive === "true");
      if (await page.evaluate(() => !!document.fullscreenElement)) { check("Native fullscreen entered", true); await page.evaluate(() => document.exitFullscreen()); }
      else await page.locator(".presentation-mode-toggle").click();
      await page.waitForFunction(() => document.querySelector(".presentation-theme").dataset.mode === "reading");
    }
    await page.setViewportSize({ width: 1440, height: 480 }); await toc(ids[1]); await page.locator(".presentation-mode-toggle").click();
    check("Low-height presentation preserves vertical scrolling", await page.locator("main.presentation").evaluate(el => el.scrollHeight > el.clientHeight && getComputedStyle(el).overflowY === "auto"));
    await page.locator("main.presentation").evaluate(el => { el.scrollTop = el.scrollHeight; });
    await page.screenshot({ path: path.join(out, "low-height-scroll.png") });
    const memberContext = await browser.newContext({ viewport: { width: 390, height: 900 } });
    await memberContext.addCookies(cookies.filter(([name]) => name !== "project203_admin").map(([name, value]) => ({ name, value, url: base, httpOnly: true, sameSite: "Lax" })));
    const memberPage = await memberContext.newPage();
    await memberPage.goto(route + "?preview=true", { waitUntil: "networkidle" });
    check("Member browser receives three withheld slides and zero charter aggregates", await memberPage.locator(".presentation-charter-results [role=status]").count() === 3 && await memberPage.locator("[data-charter-poll]").count() === 0);
    await memberPage.locator("#charter-contributions").screenshot({ path: path.join(out, "member-withheld-390.png") });
    await memberContext.close();
    check("No browser runtime/hydration errors", errors.length === 0);
    await writeFile(path.join(out, "measurements.json"), JSON.stringify({ measurements, errors, totalSelections: cards.flatMap(c => c.options).reduce((sum, o) => sum + o.count, 0) }, null, 2));
  } finally { await browser.close(); }
}
