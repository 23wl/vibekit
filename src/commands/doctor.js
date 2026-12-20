import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { red, green, yellow, cyan, bold, dim } from "../lib/colors.js";

function exists(p){try{return fs.existsSync(p);}catch{return false;}}
function readJSON(p){try{return JSON.parse(fs.readFileSync(p,"utf8"));}catch{return null;}}

export function runDoctor(opts={}) {
  const cwd = opts.cwd || process.cwd();
  const issues = [];
  const ok = [];

  const pkgPath = path.join(cwd, "package.json");
  const pkg = readJSON(pkgPath);
  if (!pkg) {
    issues.push({ severity:"high", title:"No package.json found", fix:"Run `npm init -y` to create one." });
  } else {
    ok.push("package.json present");
    if (!pkg.scripts || !pkg.scripts.start) issues.push({ severity:"medium", title:"No `start` script", fix:"Add \"start\": \"node index.js\" (or your entry) to package.json scripts." });
    else ok.push("start script present");
    if (!pkg.scripts || !pkg.scripts.test) issues.push({ severity:"low", title:"No `test` script", fix:"Add a test script, e.g. \"test\": \"node --test\"." });
    else ok.push("test script present");
    if (!pkg.description) issues.push({ severity:"low", title:"Missing description", fix:"Add a \"description\" to package.json." });
  }

  if (!exists(path.join(cwd,"README.md"))) issues.push({ severity:"medium", title:"No README.md", fix:"Create a README.md explaining what the project does and how to run it." });
  else ok.push("README.md present");

  if (!exists(path.join(cwd,".gitignore"))) issues.push({ severity:"medium", title:"No .gitignore", fix:"Create .gitignore with node_modules/, .env, etc." });
  else ok.push(".gitignore present");

  if (exists(path.join(cwd,".env")) && !exists(path.join(cwd,".env.example"))) issues.push({ severity:"high", title:".env exists but no .env.example", fix:"Create .env.example with the same keys but empty values." });
  if (exists(path.join(cwd,".env.example"))) ok.push(".env.example present");

  const hasLock = exists(path.join(cwd,"package-lock.json")) || exists(path.join(cwd,"yarn.lock")) || exists(path.join(cwd,"pnpm-lock.yaml"));
  if (pkg && !hasLock) issues.push({ severity:"medium", title:"No lockfile", fix:"Run `npm install` to generate package-lock.json." });
  else if (hasLock) ok.push("lockfile present");

  if (pkg && !exists(path.join(cwd,"node_modules"))) issues.push({ severity:"high", title:"node_modules missing", fix:"Run `npm install`." });
  else if (exists(path.join(cwd,"node_modules"))) ok.push("node_modules present");

  if (pkg && pkg.main && !exists(path.join(cwd, pkg.main))) issues.push({ severity:"high", title:`Entry file "${pkg.main}" missing`, fix:`Create ${pkg.main} or fix the "main" field.` });

  if (exists(path.join(cwd,".gitignore"))) {
    const gi = fs.readFileSync(path.join(cwd,".gitignore"),"utf8");
    if (!/^\.env$/m.test(gi) && !/\.env/m.test(gi)) issues.push({ severity:"high", title:".env not ignored by git", fix:"Add .env to .gitignore to avoid leaking secrets." });
  }

  const big = [];
  function walk(dir, base) {
    let items; try { items = fs.readdirSync(dir,{withFileTypes:true}); } catch { return; }
    for (const it of items) {
      if (it.name==="node_modules"||it.name===".git") continue;
      const full = path.join(dir,it.name);
      if (it.isDirectory()) walk(full,base);
      else { try { const s=fs.statSync(full); if (s.size > 5*1024*1024) big.push(path.relative(base,full)); } catch {} }
    }
  }
  walk(cwd,cwd);
  if (big.length) issues.push({ severity:"low", title:"Large files (>5MB)", fix:"Consider removing or compressing: " + big.join(", ") });

  // Apply fixes automatically when --fix is passed.
  if (opts.fix) {
    const applied = [];
    const run = (cmd) => { try { execSync(cmd, { cwd, stdio: "ignore" }); return true; } catch { return false; } };

    if (!exists(pkgPath)) {
      if (run("npm init -y")) applied.push("Created package.json");
    }
    const giPath = path.join(cwd, ".gitignore");
    if (!exists(giPath)) {
      fs.writeFileSync(giPath, "node_modules/\n.env\n*.log\n.DS_Store\n");
      applied.push("Created .gitignore");
    } else {
      const gi = fs.readFileSync(giPath, "utf8");
      if (!/\.env/m.test(gi)) {
        fs.appendFileSync(giPath, "\n.env\n");
        applied.push("Added .env to .gitignore");
      }
    }
    const readmePath = path.join(cwd, "README.md");
    if (!exists(readmePath)) {
      fs.writeFileSync(readmePath, "# " + (pkg && pkg.name ? pkg.name : "Project") + "\n\nTODO: describe this project.\n");
      applied.push("Created README.md");
    }
    const envPath = path.join(cwd, ".env");
    const exPath = path.join(cwd, ".env.example");
    if (exists(envPath) && !exists(exPath)) {
      const envText = fs.readFileSync(envPath, "utf8");
      const keys = envText.split(/\r?\n/).map((l) => l.split("=")[0].trim()).filter((k) => k && !k.startsWith("#"));
      fs.writeFileSync(exPath, keys.map((k) => k + "=").join("\n") + "\n");
      applied.push("Created .env.example from .env");
    }
    if (exists(envPath) && exists(exPath)) {
      const env = fs.readFileSync(envPath, "utf8");
      const ex = fs.readFileSync(exPath, "utf8");
      const envKeys = new Set(env.split(/\r?\n/).map((l) => l.split("=")[0].trim()).filter((k) => k && !k.startsWith("#")));
      const missing = ex.split(/\r?\n/).map((l) => l.split("=")[0].trim()).filter((k) => k && !k.startsWith("#") && !envKeys.has(k));
      if (missing.length) {
        const append = missing.map((k) => k + "=").join("\n") + "\n";
        fs.appendFileSync(envPath, (env.endsWith("\n") ? "" : "\n") + append);
        applied.push(`Added ${missing.length} missing key(s) to .env`);
      }
    }
    if (pkg && pkg.main && !exists(path.join(cwd, pkg.main))) {
      fs.writeFileSync(path.join(cwd, pkg.main), "");
      applied.push(`Created missing entry file ${pkg.main}`);
    }
    if (pkg && !exists(path.join(cwd, "node_modules"))) {
      if (run("npm install")) applied.push("Ran npm install");
      else applied.push("npm install failed");
    } else if (pkg && !hasLock) {
      if (run("npm install")) applied.push("Ran npm install (lockfile)");
    }

    console.log(bold("vibekit doctor --fix"));
    console.log(dim(cwd));
    console.log("");
    if (applied.length === 0) console.log(green("✔ Nothing to fix."));
    else applied.forEach((a) => console.log(green("✔ " + a)));
    console.log("");
    process.exitCode = 0;
    return { ok: true, issues, applied };
  }

  console.log(bold("vibekit doctor"));
  console.log(dim(cwd));
  console.log("");
  if (issues.length === 0) console.log(green("✔ Project looks healthy."));
  else for (const i of issues) {
    const color = i.severity==="high"?red:i.severity==="medium"?yellow:cyan;
    console.log(color(`[${i.severity.toUpperCase()}] ${i.title}`));
    console.log(dim("  Fix: " + i.fix));
  }
  console.log("");
  console.log(dim(`Checks passed: ${ok.length}, issues: ${issues.length}`));
  if (issues.some(i=>i.severity==="high")) process.exitCode = 1;
  return { ok: !issues.some(i=>i.severity==="high"), issues, okList: ok };
}
