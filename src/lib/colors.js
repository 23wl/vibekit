const enabled = process.stdout.isTTY && !process.env.NO_COLOR;
function wrap(code){return s=>enabled?`\x1b[${code}m${s}\x1b[0m`:String(s);}
export const red=wrap("31"),green=wrap("32"),yellow=wrap("33"),cyan=wrap("36"),bold=wrap("1"),dim=wrap("2");
