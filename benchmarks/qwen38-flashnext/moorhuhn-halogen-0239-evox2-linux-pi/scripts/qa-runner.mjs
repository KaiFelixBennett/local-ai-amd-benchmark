// QA runner — full functional pass against the dev server.
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const out = execSync('node scripts/qa.mjs', { encoding: 'utf8', maxBuffer: 10e6 });
writeFileSync('/tmp/qa-out.txt', out);
const pass = (out.match(/^PASS/gm) ?? []).length;
const fail = (out.match(/^FAIL/gm) ?? []).length;
console.log(`PASS=${pass} FAIL=${fail}`);
if (fail > 0) process.exit(1);
