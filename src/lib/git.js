import { execSync } from "node:child_process";
export function git(cmd, cwd) {
  try { return execSync("git " + cmd, { cwd, encoding: "utf8", stdio: ["pipe","pipe","pipe"] }); }
  catch { return ""; }
}
