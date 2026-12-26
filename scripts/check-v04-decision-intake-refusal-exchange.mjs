import { readFile } from 'node:fs/promises';
import { validateDecisionIntakeRefusal } from './validate-v04-decision-intake-refusal.mjs';

const files = process.argv.slice(2);
if (files.length !== 2) {
  console.error('Usage: node scripts/check-v04-decision-intake-refusal-exchange.mjs REFUSAL.json ATTEMPT-READBACK.json');
  process.exitCode = 2;
} else {
  try {
    const [refusal, readback] = await Promise.all(files.map(async (file) =>
      JSON.parse(await readFile(file, 'utf8'))));
    const diagnostics = validateDecisionIntakeRefusal(refusal, readback);
    console.log(JSON.stringify({ ok: diagnostics.length === 0, diagnostics }));
    process.exitCode = diagnostics.length === 0 ? 0 : 1;
  } catch {
    console.error('Unable to read or validate exchange input.');
    process.exitCode = 2;
  }
}
