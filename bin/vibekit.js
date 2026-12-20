#!/usr/bin/env node
import { main } from "../src/index.js";
Promise.resolve(main(process.argv.slice(2))).catch((e)=>{console.error(e&&e.stack?e.stack:e);process.exit(1);});
