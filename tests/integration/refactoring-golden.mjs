// Runs only inside member-auth.mjs's synthetic HTTP fixture. Never use a deployment URL.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { pathToFileURL } from "node:url";

// These fixture timestamps are generated from wall time on every run. Preserve nulls,
// status, order, counts and IDs; only normalize non-null timestamp values and random
// notification IDs. Session/cookie values and browser storage are never serialized.
const timestamps = new Set(["created_at", "updated_at", "createdAt", "server_time", "voting_starts_at", "voting_ends_at", "readAt", "activated_at"]);
function stable(value, key = "") {
  if (value === null) return null;
  if (timestamps.has(key) && typeof value === "string") return "<fixture-time>";
  if (key === "notificationId" && typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value)) return "<fixture-notification-id>";
  if (Array.isArray(value)) return value.map(item => stable(item, key === "readIds" ? "notificationId" : ""));
  if (typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, stable(v, k === "id" && "sourceId" in value && "type" in value ? "notificationId" : k)]));
  return value;
}

export async function runRefactoringGolden({ base, id, aPassword, bPassword, memberPasswords, adminPassword }) {
  assert.equal(base, "http://127.0.0.1:3100", "Golden master must use the isolated fixture");
  const { chromium } = await import(pathToFileURL(path.resolve(process.env.PLAYWRIGHT_MODULE ?? ".verification/tools/playwright-core/package/index.mjs")).href);
  const browser = await chromium.launch({ headless: true, executablePath: process.env.BROWSER_BIN ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", args: ["--no-sandbox", "--disable-gpu"] });
  const mode = process.env.REFACTOR_GOLDEN_MODE ?? "compare";
  assert(["record", "compare"].includes(mode));
  const expected = mode === "compare" ? JSON.parse(await readFile(".verification/refactoring/golden-before/report.json", "utf8")) : null;
  const directory = path.resolve(".verification/refactoring", mode === "record" ? "golden-before" : "golden-after");
  await mkdir(directory, { recursive: true });
  const anonymous = await browser.newContext(), a = await browser.newContext(), b = await browser.newContext();
  const contracts = {}, screens = [], errors = [];
  const control = async body => {
    const response = await fetch("http://127.0.0.1:3103/_test", { method: "POST", body: JSON.stringify(body) });
    assert.equal(response.status, 200);
  };
  async function call(ctx, label, url, method = "GET", body) {
    const response = await ctx.request.fetch(base + url, { method, headers: { Origin: base }, ...(body === undefined ? {} : { data: body }) });
    const text = await response.text();
    let value; try { value = stable(JSON.parse(text)); } catch { value = { contentType: response.headers()["content-type"], hasHtml: text.includes("<!DOCTYPE html>") }; }
    contracts[label] = { status: response.status(), cache: response.headers()["cache-control"] ?? null, body: value };
    return value;
  }
  try {
    await control({ reset: true, notifications: { schema: true, enabled: true } });
    for (const route of ["/api/access/session", "/api/board/posts", "/api/polls", "/api/notifications", "/api/admin/project"]) {
      await call(anonymous, "anonymous " + route, route);
      assert.equal(contracts["anonymous " + route].status, 401);
    }
    await call(anonymous, "invalid login", "/api/access", "POST", { participantId: id(1), password: "wrong" });
    assert.equal(contracts["invalid login"].status, 401);
    await call(a, "member A login", "/api/access", "POST", { participantId: id(1), password: aPassword });
    await call(b, "member B login", "/api/access", "POST", { participantId: id(2), password: bPassword });
    assert.equal(contracts["member A login"].status, 200);
    assert.equal(contracts["member B login"].status, 200);
    for (let n = 1; n <= 10; n++) {
      const member = await browser.newContext();
      try {
        await call(member, `member ${n} login`, "/api/access", "POST", { participantId: id(n), password: memberPasswords[id(n)] });
        assert.equal(contracts[`member ${n} login`].status, 200);
        const session = await call(member, `member ${n} identity`, "/api/access/session");
        assert.equal(session.participant.id, id(n));
      } finally { await member.close(); }
    }
    // Record flags/lifetimes only; never persist even these synthetic cookie values.
    contracts.memberCookie = (await a.cookies()).map(({ name, httpOnly, secure, sameSite, path: cookiePath, expires }) => ({ name, httpOnly, secure, sameSite, path: cookiePath, days: Math.round((expires - Date.now() / 1000) / 86400) }));
    await call(a, "member session", "/api/access/session");
    await call(a, "member admin denied", "/api/admin/polls/land-priority");
    assert.equal(contracts["member admin denied"].status, 403);
    for (const route of ["/api/polls", "/api/polls/land-priority", "/api/polls/choice-private/results", "/api/polls/text-private/results", "/api/polls/land-priority/participation", "/api/polls/hidden", "/api/polls/missing", "/api/board/posts", "/api/comments?quarter=2026-q4", "/api/notifications"]) await call(a, route, route);
    await call(a, "forged notice denied", "/api/board/posts", "POST", { title: "Golden notice", content: "Synthetic", post_type: "notice", is_pinned: true });
    const post = await call(a, "create post", "/api/board/posts", "POST", { title: "Golden story", content: "Synthetic body\nhttps://example.invalid/path", post_type: "general", is_pinned: false });
    await call(a, "own post", `/api/board/posts/${post.id}`);
    await call(b, "other author edit denied", `/api/board/posts/${post.id}`, "PATCH", { title: "Forbidden", content: "Forbidden", post_type: "general", is_pinned: false });
    const comment = await call(a, "create board comment", `/api/board/posts/${post.id}/comments`, "POST", { content: "Synthetic reply" });
    await call(a, "board comments", `/api/board/posts/${post.id}/comments`);
    await call(b, "other comment edit denied", `/api/board/posts/${post.id}/comments/${comment.id}`, "PATCH", { content: "Forbidden" });
    await call(a, "self notifications excluded", "/api/notifications");
    const notifications = await call(b, "recipient notifications", "/api/notifications");
    assert(notifications.unreadCount > 0);
    await call(b, "read source", "/api/notifications/read-content", "POST", { type: "board_post", sourceIds: [String(post.id)] });
    await call(b, "read persists", "/api/notifications");
    await call(a, "admin login", "/api/admin/access", "POST", { password: adminPassword });
    assert.equal(contracts["admin login"].status, 200);
    contracts.adminCookie = (await a.cookies()).filter(cookie => cookie.name === "project203_admin").map(({ name, httpOnly, secure, sameSite, expires }) => ({ name, httpOnly, secure, sameSite, hours: Math.round((expires - Date.now() / 1000) / 3600) }));
    await call(a, "admin poll", "/api/admin/polls/land-priority");
    assert.equal(contracts["admin poll"].status, 200);
    await call(b, "logout", "/api/access/lock", "POST");
    await call(b, "logout session denied", "/api/access/session");
    // Stable, empty notification state for screen comparison. Event/read workflows
    // are covered above and in the independent notifications browser suite.
    await control({ reset: true, notifications: { schema: true, enabled: true } });
    const page = await a.newPage();
    await page.addInitScript(() => {
      // Native pageshow may arrive before or after hydration installs listeners.
      // Suppress native lifecycle signals in this static capture only, then send
      // one explicit pageshow after hydration. The separate browser suites test
      // real focus/visibility/logout/interval behavior without this control.
      for (const type of ["pageshow", "focus"]) window.addEventListener(type, event => { if (event.isTrusted) event.stopImmediatePropagation(); }, true);
    });
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (/hydration failed|did not match|hydrating/i.test(message.text())) errors.push(message.text()); });
    const routes = ["/", "/archive", "/board", "/board/1", "/board/new", "/polls", "/polls/land-priority", "/polls/text-live", "/admin", "/admin/polls", "/admin/polls/new", "/admin/project", "/quarter/2026-q4"];
    await writeFile(path.join(directory, "report.json"), JSON.stringify({ contracts, screens, errors }, null, 2) + "\n");
    if (expected) assert.deepEqual(contracts, expected.contracts, "API contracts must match baseline");
    for (const width of [320, 390, 768, 1440, 1920]) {
      await page.setViewportSize({ width, height: 1080 });
      for (const route of routes) {
        if (route === "/quarter/2026-q4") {
          const seeded = await fetch("http://127.0.0.1:3102/_test", { method: "POST", body: JSON.stringify({ seedSurvey: true }) });
          assert.equal(seeded.status, 200);
        }
        const requests = [];
        const observe = request => { if (new URL(request.url()).pathname.startsWith("/api/")) requests.push(request.method() + " " + new URL(request.url()).pathname + new URL(request.url()).search); };
        page.on("request", observe);
        await page.goto(base + route, { waitUntil: "networkidle" });
        await page.evaluate(() => document.fonts.ready);
        // ReadOnView batches after 500ms; include that request and its ACK in
        // each comparison instead of racing screenshot/network-idle at 500ms.
        await page.waitForTimeout(750);
        await page.waitForLoadState("networkidle");
        await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
        await page.waitForLoadState("networkidle");
        assert.equal(new URL(page.url()).pathname, route, "Protected route must remain accessible");
        assert.equal(await page.locator("header .name-current").first().innerText(), "친구1");
        const key = `${width}-${route.replace(/\W+/g, "_") || "home"}`;
        // Fix only wall-time labels generated by these fixtures. Masking a time
        // rectangle can leave fractional edge pixels that depend on its digits.
        // Static publication dates stay intact. Preserve every element/attribute.
        await page.evaluate(() => {
          for (const node of document.querySelectorAll("time[datetime]")) if (node.getAttribute("datetime").includes("T")) node.textContent = "2000. 01. 01. 00:00";
          for (const source of document.querySelectorAll(".presentation-source")) {
            const walker = document.createTreeWalker(source, NodeFilter.SHOW_TEXT);
            let node; while ((node = walker.nextNode())) node.textContent = node.textContent.replace(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} KST/g, "2000-01-01 00:00:00 KST");
          }
        });
        const screenshot = await page.screenshot({ path: path.join(directory, key + ".png"), fullPage: true, animations: "disabled", caret: "hide" });
        const dom = await page.locator("body").evaluate(body => {
          const clone = body.cloneNode(true);
          for (const node of clone.querySelectorAll("script, next-route-announcer")) node.remove();
          // Suspense transport comments depend on stream arrival order. They
          // carry no application element, attribute, text or comment anchor.
          const comments = document.createTreeWalker(clone, NodeFilter.SHOW_COMMENT), remove = [];
          let comment; while ((comment = comments.nextNode())) if (/^(?:\/?\$|\s*)$/.test(comment.textContent)) remove.push(comment);
          for (const node of remove) node.remove();
          for (const node of clone.querySelectorAll("time[datetime]")) if (node.getAttribute("datetime").includes("T")) node.setAttribute("datetime", "<fixture-time>");
          // Canonicalize React's generated IDs while preserving distinct IDs and
          // the correspondence of labels/ARIA references. App anchors stay exact.
          const generated = new Map();
          for (const node of clone.querySelectorAll("*")) for (const attribute of Array.from(node.attributes)) {
            if (["id", "for", "name", "aria-controls", "aria-describedby", "aria-labelledby"].includes(attribute.name)) node.setAttribute(attribute.name, attribute.value.replace(/_[Rr]_[a-zA-Z0-9:.-]+_/g, value => {
              if (!generated.has(value)) generated.set(value, `react-id-${generated.size + 1}`);
              return generated.get(value);
            }));
          }
          return clone.innerHTML;
        });
        await writeFile(path.join(directory, key + ".html"), dom);
        screens.push({ key, width, route, dom: createHash("sha256").update(dom).digest("hex"), png: createHash("sha256").update(screenshot).digest("hex"), requests: requests.sort(), scrollWidth: await page.evaluate(() => document.documentElement.scrollWidth) });
        await writeFile(path.join(directory, "report.json"), JSON.stringify({ contracts, screens, errors }, null, 2) + "\n");
        if (expected) assert.deepEqual(screens.at(-1), expected.screens[screens.length - 1], `Screen ${key} must match baseline`);
        page.off("request", observe);
        if (route === "/quarter/2026-q4") {
          const reset = await fetch("http://127.0.0.1:3102/_test", { method: "POST", body: JSON.stringify({ reset: true }) });
          assert.equal(reset.status, 200);
        }
      }
    }
    assert.deepEqual(errors, [], "No runtime or hydration errors");
    const actual = { contracts, screens, errors };
    await writeFile(path.join(directory, "report.json"), JSON.stringify(actual, null, 2) + "\n");
    if (mode === "compare") {
      assert.deepEqual(actual, expected, "API contracts, DOM, screenshot bytes, width and API request counts must match baseline");
    }
    console.log(JSON.stringify({ status: "passed", mode, contracts: Object.keys(contracts).length, screens: screens.length, errors }));
  } finally { await anonymous.close(); await a.close(); await b.close(); await browser.close(); }
}
