// Applies literal text replacements to one file; fails loudly when a fragment is missing.
// Usage: node tools/replace-in-file.mjs <file> <json file with [[from, to], ...]>
import { readFileSync, writeFileSync } from 'node:fs';
const [file, spec] = process.argv.slice(2);
let text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
for (const [from, to] of JSON.parse(readFileSync(spec, 'utf8'))) {
  if (!text.includes(from)) { console.error(`not found in ${file}: ${from.slice(0, 70)}`); process.exit(1); }
  text = text.replace(from, () => to);
}
writeFileSync(file, text);
console.log(`ok ${file}`);
