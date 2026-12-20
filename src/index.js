import { runDoctor } from "./commands/doctor.js";
import { runCheck } from "./commands/check.js";
import { runExplain } from "./commands/explain.js";

const HELP = `vibekit - one toolkit for vibecoders

Usage:
  vibekit <command> [options]

Commands:
  doctor   Scan project health (missing deps, README, .gitignore, ...)
  check    Safety check code changes (secrets, broken imports, debug leftovers)
  explain  Explain git changes in plain English with a risk score

Options:
  --staged   check/explain staged changes
  --last     explain last commit
  --fix      apply suggested fixes (doctor)
  --commit <sha>  explain a specific commit
  --cwd <dir>     project directory
  --fix           apply suggested fixes (doctor)
  -h, --help      show help
  -v, --version   show version
`;

function parseArgs(argv){const o={_:[]};for(let i=0;i<argv.length;i++){const a=argv[i];if(a==="-h"||a==="--help")o.help=true;else if(a==="-v"||a==="--version")o.version=true;else if(a==="--staged")o.staged=true;else if(a==="--last")o.last=true;else if(a==="--commit")o.commit=argv[++i];    else if(a==="--cwd")o.cwd=argv[++i];else if(a==="--fix")o.fix=true;else o._.push(a);}return o;}

export async function main(argv){
  const o=parseArgs(argv);
  if(o.version){console.log("1.0.0");return;}
  if(o.help){console.log(HELP);return;}
  const cmd=o._[0]||"doctor";
  let result;
  switch(cmd){
    case "doctor": result=runDoctor(o); break;
    case "check": result=runCheck(o); break;
    case "explain": result=runExplain(o); break;
    default:
      console.error(`Unknown command: ${cmd}`);
      console.log(HELP);
      process.exit(1);
  }
  if(result && result.ok===false) process.exitCode=1;
}
