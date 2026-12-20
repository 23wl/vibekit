import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { runDoctor } from "../src/commands/doctor.js";
import { runCheck } from "../src/commands/check.js";
import { runExplain } from "../src/commands/explain.js";

function git(cmd, cwd) { execSync("git " + cmd, { cwd, stdio: "ignore" }); }
function mkRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vk-"));
  git("init", dir);
  git('config user.email "t@t.com"', dir);
  git('config user.name "t"', dir);
  fs.writeFileSync(path.join(dir, "index.js"), "const a = 1;\n");
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "x", version: "1.0.0", scripts: { start: "node index.js", test: "node --test" }, main: "index.js", description: "d" }));
  fs.writeFileSync(path.join(dir, "README.md"), "# x");
  fs.writeFileSync(path.join(dir, ".gitignore"), "node_modules/\n.env");
  fs.mkdirSync(path.join(dir, "node_modules"));
  fs.writeFileSync(path.join(dir, "package-lock.json"), "{}");
  git("add -A", dir);
  git('commit -m init', dir);
  return dir;
}

test("doctor passes a healthy project", () => {
  const dir = mkRepo();
  const r = runDoctor({ cwd: dir });
  process.exitCode = 0;
  assert.equal(r.ok, true);
});

test("check reports no changes in clean repo", () => {
  const dir = mkRepo();
  const r = runCheck({ cwd: dir });
  process.exitCode = 0;
  assert.equal(r.ok, true);
});

test("explain returns a risk level for changes", () => {
  const dir = mkRepo();
  fs.writeFileSync(path.join(dir, "index.js"), "const a = 2;\n");
  const r = runExplain({ cwd: dir });
  assert.ok(["low","medium","high"].includes(r.risk));
});

test("doctor --fix creates missing files", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vkfix-"));
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "ft", version: "1.0.0", main: "index.js" }));
  fs.writeFileSync(path.join(dir, ".env"), "PORT=3000\nSECRET=abc\n");
  const r = runDoctor({ cwd: dir, fix: true });
  process.exitCode = 0;
  assert.equal(r.ok, true);
  assert.ok(fs.existsSync(path.join(dir, ".gitignore")));
  assert.ok(fs.existsSync(path.join(dir, "README.md")));
  assert.ok(fs.existsSync(path.join(dir, ".env.example")));
  assert.ok(fs.existsSync(path.join(dir, "index.js")));
  assert.ok(fs.existsSync(path.join(dir, "package-lock.json")));
});
