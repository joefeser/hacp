import { readFile } from 'node:fs/promises';
import { checkPacketApproval } from './validate-v04-packet-approval.mjs';

const files = process.argv.slice(2);
if (files.length < 3 || files.length > 4) {
  console.error('Usage: node scripts/check-v04-packet-approval-exchange.mjs PACKET REQUEST READBACK [DECISION]');
  process.exitCode = 2;
} else {
  try {
    const [packet, request, readback, decision] = await Promise.all(files.map(async (file) =>
      JSON.parse(await readFile(file, 'utf8'))));
    const result = checkPacketApproval({ packet, request, decision }, readback);
    console.log(JSON.stringify(result));
    process.exitCode = result.approvalEligible ? 0 : 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
