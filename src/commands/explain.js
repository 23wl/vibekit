import { git } from "../lib/git.js";
import { red, green, yellow, cyan, bold, dim } from "../lib/colors.js";

export function runExplain(opts={}) {
  const cwd = opts.cwd || process.cwd();
  let diffCmd = "diff";
  if (opts.staged) diffCmd = "diff --cached";
  else if (opts.last) diffCmd = "diff HEAD~1";
  else if (opts.commit) diffCmd = `show ${opts.commit} --format= --stat`;
  const stat = git(diffCmd + " --stat", cwd);
  const nameStatus = git(diffCmd + " --name-status", cwd);
  if (!stat.trim() && !nameStatus.trim()) {
    console.log(dim("No changes found."));
    return { ok:true };
  }

  const added=[], modified=[], deleted=[], renamed=[];
  for (const line of nameStatus.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const parts = line.split(/\t/);
    const status = parts[0];
    if (status.startsWith("A")) added.push(parts[1]);
    else if (status.startsWith("M")) modified.push(parts[1]);
    else if (status.startsWith("D")) deleted.push(parts[1]);
    else if (status.startsWith("R")) renamed.push(parts[1]+" -> "+parts[2]);
  }

  console.log(bold("vibekit explain"));
  console.log(dim("Plain-English summary of your changes"));
  console.log("");

  if (added.length) { console.log(green(`Added ${added.length} file(s):`)); added.forEach(f=>console.log(green("  + "+f))); }
  if (modified.length) { console.log(yellow(`Modified ${modified.length} file(s):`)); modified.forEach(f=>console.log(yellow("  ~ "+f))); }
  if (deleted.length) { console.log(red(`Deleted ${deleted.length} file(s):`)); deleted.forEach(f=>console.log(red("  - "+f))); }
  if (renamed.length) { console.log(cyan(`Renamed ${renamed.length} file(s):`)); renamed.forEach(f=>console.log(cyan("  * "+f))); }

  console.log("");
  let risk = "low";
  const risky = [];
  const all = [...added,...modified,...deleted];
  if (all.some(f=>/package\.json/.test(f))) { risk="medium"; risky.push("package.json changed (deps/scripts)"); }
  if (all.some(f=>/\.env/.test(f))) { risk="high"; risky.push(".env file changed (possible secrets)"); }
  if (deleted.length>0) { if(risk!=="high") risk="medium"; risky.push(`${deleted.length} file(s) deleted`); }
  if (all.some(f=>/config|webpack|vite|tsconfig/.test(f))) { if(risk==="low") risk="medium"; risky.push("config files changed"); }
  if (added.length>5) { if(risk==="low") risk="medium"; risky.push("many new files added"); }

  const riskColor = risk==="high"?red:risk==="medium"?yellow:green;
  console.log(bold("Risk level: ") + riskColor(risk.toUpperCase()));
  if (risky.length) {
    console.log(dim("Reasons:"));
    risky.forEach(r=>console.log(dim("  - "+r)));
  } else {
    console.log(green("  No obvious risks detected."));
  }

  if (all.includes("package.json")) {
    const diff = git(diffCmd + " -- package.json", cwd);
    const addedDeps = [...diff.matchAll(/\+\s*"([^"]+)":\s*"[^"]+"/g)].map(m=>m[1]);
    if (addedDeps.length) console.log(dim("\nNew/changed dependencies: " + addedDeps.slice(0,10).join(", ")));
  }

  console.log("");
  console.log(dim("Tip: run `vibekit check` to scan these changes for secrets and broken imports."));
  return { ok:true, risk, added, modified, deleted };
}
