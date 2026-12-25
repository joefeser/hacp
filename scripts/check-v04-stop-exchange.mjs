import { readFile } from 'node:fs/promises';
import { validateStop } from './validate-v04-stop.mjs';

const files = process.argv.slice(2);
if (files.length !== 2) {
  console.error('Usage: node scripts/check-v04-stop-exchange.mjs STOP.json ATTEMPT-READBACK.json');
  process.exitCode = 2;
} else {
  try {
    const [stop, readback] = await Promise.all(files.map(async (file) =>
      JSON.parse(await readFile(file, 'utf8'))));
    const diagnostics = validateStop(stop, readback);
    console.log(JSON.stringify({ ok: diagnostics.length === 0, diagnostics }));
    process.exitCode = diagnostics.length === 0 ? 0 : 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
