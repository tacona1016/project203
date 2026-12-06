import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import ts from "typescript";

const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean).sort();
const sources = files.filter(f => /\.(ts|tsx|mjs|cjs|js|jsx|mdx|css)$/.test(f) && !f.startsWith("docs/"));
const product = f => /^(app|components|lib|data)\//.test(f) || ["proxy.ts", "mdx-components.tsx", "next.config.mjs", "postcss.config.mjs"].includes(f);
const inventory = files.map(file => {
  const bytes = readFileSync(file), text = bytes.toString("utf8");
  return { file, bytes: bytes.length, lines: text.replace(/\r\n/g, "\n").split("\n").length - (text.endsWith("\n") ? 1 : 0), sha256: createHash("sha256").update(bytes).digest("hex") };
});
const graph = new Map(), runtime = new Map(), exports = [], incoming = new Map(), duplicateWindows = new Map();
const fileSet = new Set(files);
function resolve(file, specifier) {
  if (!specifier.startsWith(".") && !specifier.startsWith("@/")) return null;
  const base = specifier.startsWith("@/") ? specifier.slice(2) : path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier));
  return [base, ...[".ts", ".tsx", ".mjs", ".js", ".mdx", "/index.ts", "/index.tsx"].map(ext => base + ext)].find(f => fileSet.has(f)) ?? null;
}
for (const file of sources) {
  const text = readFileSync(file, "utf8"), lines = text.replace(/\r\n/g, "\n").split("\n");
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  graph.set(file, []); runtime.set(file, []);
  function edge(specifier, typeOnly = false, names = []) {
    const target = resolve(file, specifier);
    if (!target) return;
    graph.get(file).push(target);
    if (!typeOnly) runtime.get(file).push(target);
    const refs = incoming.get(target) ?? [];
    refs.push({ file, names }); incoming.set(target, refs);
  }
  function visit(node) {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      const clause = ts.isImportDeclaration(node) ? node.importClause : null;
      const bindings = clause?.namedBindings;
      const elements = bindings && ts.isNamedImports(bindings) ? bindings.elements : node.exportClause && ts.isNamedExports(node.exportClause) ? node.exportClause.elements : [];
      const names = [...elements.map(e => (e.propertyName ?? e.name).text), ...(clause?.name ? ["default"] : [])];
      const typeOnly = !!(clause?.isTypeOnly || node.isTypeOnly || (elements.length && elements.every(e => e.isTypeOnly) && !clause?.name));
      edge(node.moduleSpecifier.text, typeOnly, names.length ? names : ["*"]);
    }
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) edge(node.arguments[0].text, false, ["*"]);
    if (node.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)) {
      const names = ts.isVariableStatement(node) ? node.declarationList.declarations.map(d => d.name.getText(sf)) : node.name ? [node.name.getText(sf)] : [];
      for (const name of names) exports.push({ file, name, typeOnly: ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node) });
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
  for (let i = 0; i <= lines.length - 6; i++) {
    const window = lines.slice(i, i + 6).map(l => l.trim()).join("\n");
    if (window.length < 220 || window.split("\n").every(l => !l || /^(import|export|[{}]);?/.test(l))) continue;
    const rows = duplicateWindows.get(window) ?? [];
    rows.push({ file, line: i + 1 }); duplicateWindows.set(window, rows);
  }
}
function cycles(g) {
  let index = 0; const ids = new Map(), low = new Map(), stack = [], active = new Set(), groups = [];
  function visit(v) {
    ids.set(v, index); low.set(v, index++); stack.push(v); active.add(v);
    for (const w of g.get(v) ?? []) {
      if (!ids.has(w)) { visit(w); low.set(v, Math.min(low.get(v), low.get(w))); }
      else if (active.has(w)) low.set(v, Math.min(low.get(v), ids.get(w)));
    }
    if (low.get(v) === ids.get(v)) {
      const group = []; let w;
      do { w = stack.pop(); active.delete(w); group.push(w); } while (w !== v);
      if (group.length > 1) groups.push(group.sort());
    }
  }
  for (const v of g.keys()) if (!ids.has(v)) visit(v);
  return groups;
}
const sourceRows = inventory.filter(x => sources.includes(x.file));
const totals = rows => ({ files: rows.length, loc: rows.reduce((n, r) => n + r.lines, 0), average: Number((rows.reduce((n, r) => n + r.lines, 0) / rows.length).toFixed(2)) });
const clientEntries = sources.filter(file => /^\s*["']use client["']/.test(readFileSync(file, "utf8")));
const clientBoundaryViolations = [];
for (const entry of clientEntries) {
  const visited = new Set();
  function visit(file, chain) {
    if (visited.has(file)) return;
    visited.add(file);
    if (/import\s*["']server-only["']/.test(readFileSync(file, "utf8"))) clientBoundaryViolations.push([...chain, file]);
    for (const next of runtime.get(file) ?? []) visit(next, [...chain, file]);
  }
  visit(entry, []);
}
const report = {
  sha: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(), node: process.version,
  trackedAndUnignoredFiles: files.length, source: totals(sourceRows), product: totals(sourceRows.filter(x => product(x.file))),
  largest: [...sourceRows].sort((a, b) => b.lines - a.lines).slice(0, 10).map(({ file, lines }) => ({ file, lines })),
  cycles: cycles(graph), runtimeCycles: cycles(runtime),
  clientEntries, clientBoundaryViolations,
  duplicateSixLineWindows: [...duplicateWindows.values()].filter(rows => new Set(rows.map(x => x.file)).size > 1),
  staticUnreferencedExportCandidates: exports.filter(e => !(incoming.get(e.file) ?? []).some(r => r.names.includes("*") || r.names.includes(e.name))),
  modules: [...graph].map(([file, dependencies]) => ({ file, dependencies: [...new Set(dependencies)], runtimeDependencies: [...new Set(runtime.get(file))], exports: exports.filter(e => e.file === file).map(e => e.name) })),
  inventory,
  dependencies: JSON.parse(readFileSync("package.json", "utf8")),
};
const destination = process.argv[2] ?? ".verification/refactoring/metrics.json";
mkdirSync(path.dirname(destination), { recursive: true });
writeFileSync(destination, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ ...report, inventory: undefined, modules: undefined, dependencies: undefined, staticUnreferencedExportCandidates: report.staticUnreferencedExportCandidates.length, duplicateSixLineWindows: report.duplicateSixLineWindows.length }, null, 2));
