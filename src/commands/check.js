import fs from "node:fs";
import path from "node:path";
import { scanText } from "../lib/secrets.js";
import { git } from "../lib/git.js";
import { red, green, yellow, cyan, bold, dim } from "../lib/colors.js";

function changedFiles(cwd, staged) {
  const out = staged ? git("diff --cached --name-only", cwd) : git("diff --name-only", cwd);
  let files = out.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if (files.length===0 && !staged) {
    const o = git("diff --name-only HEAD~1", cwd);
    files = o.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  }
  return files;
}

export function runCheck(opts={}) {
  const cwd = opts.cwd || process.cwd();
  const staged = !!opts.staged;
  const files = changedFiles(cwd, staged);
  const issues = [];

  if (files.length === 0) {
    console.log(green("✔ No changed files to check."));
    return { ok:true, issues:[] };
  }

  console.log(bold("vibekit check"));
  console.log(dim(`${files.length} changed file(s)${staged?" (staged)":""}`));
  console.log("");

  for (const rel of files) {
    const full = path.join(cwd, rel);
    if (!fs.existsSync(full)) continue;
    if (rel.includes("node_modules")) continue;
    let text; try { text = fs.readFileSync(full,"utf8"); } catch { continue; }
    if (text.includes("\u0000")) continue;

    const secrets = scanText(text);
    for (const s of secrets) issues.push({ file:rel, severity:"high", title:`Possible secret: ${s.name}`, detail:s.match });

    const debugPatterns = [
      {name:"console.log", re:/console\.log\(/g},
      {name:"debugger statement", re:/\bdebugger\b/g},
      {name:"TODO/FIXME", re:/\b(TODO|FIXME|HACK)\b/g},
    ];
    for (const dp of debugPatterns) {
      if (dp.re.test(text)) issues.push({ file:rel, severity:"low", title:`Leftover ${dp.name}`, detail:"remove before shipping" });
      dp.re.lastIndex=0;
    }
  }

  if (files.some(f=>/package\.json/.test(f))) issues.push({ file:"package.json", severity:"medium", title:"Dependencies or scripts changed", detail:"review package.json changes carefully" });
  if (files.some(f=>/\.env/.test(f))) issues.push({ file:".env*", severity:"high", title:"Environment file changed", detail:"make sure no secrets are committed" });
  if (files.some(f=>/\.gitignore/.test(f))) issues.push({ file:".gitignore", severity:"medium", title:".gitignore changed", detail:"verify important files are still ignored" });

  for (const rel of files) {
    if (!/\.(js|ts|mjs|jsx|tsx)$/.test(rel)) continue;
    const full = path.join(cwd, rel);
    let text; try { text = fs.readFileSync(full,"utf8"); } catch { continue; }
    const importRe = /from\s+["']([^"']+)["']|require\(["']([^"']+)["']\)/g;
    let m;
    while ((m = importRe.exec(text)) !== null) {
      const imp = m[1] || m[2];
      if (!imp || !imp.startsWith(".")) continue;
      const base = path.dirname(full);
      const candidates = [imp, imp+".js", imp+".ts", imp+"/index.js", imp+"/index.ts"];
      const ok = candidates.some(c => fs.existsSync(path.resolve(base, c)));
      if (!ok) issues.push({ file:rel, severity:"high", title:`Broken import: ${imp}`, detail:"target file does not exist" });
    }
  }

  if (issues.length === 0) {
    console.log(green("✔ Looks safe to push."));
    return { ok:true, issues:[] };
  }

  const high = issues.filter(i=>i.severity==="high");
  for (const i of issues) {
    const color = i.severity==="high"?red:i.severity==="medium"?yellow:cyan;
    console.log(color(`[${i.severity.toUpperCase()}] ${i.file}: ${i.title}`));
    if (i.detail) console.log(dim("  " + i.detail));
  }
  console.log("");
  console.log(`Summary: ${red(high.length+" high")}, ${yellow(issues.length-high.length+" other")}`);
  if (high.length>0) process.exitCode = 1;
  return { ok: high.length===0, issues };
}
