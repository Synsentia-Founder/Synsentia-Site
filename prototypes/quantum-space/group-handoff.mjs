// Disposable, synthetic rehearsal only. Each role starts in a fresh private directory.
import { createHash, createPublicKey, generateKeyPairSync } from 'node:crypto';
import { lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { preserveWitnessReceipt, readWitnessReceipt } from './group-witness.mjs';
import { verifyWriterChain } from './group-evidence.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
const output = (path, data) => writeFileSync(path, data, { flag: 'wx', mode: 0o600 });
function check(ok) {
  if (!ok) throw Error('synthetic handoff rejected');
}
function directory(dir) {
  const st = lstatSync(dir);
  check(st.isDirectory() && !(st.mode & 0o077));
}
function read(path, limit) {
  const st = lstatSync(path);
  check(st.isFile() && st.size > 0 && st.size <= limit);
  return readFileSync(path);
}
async function ask(prompt) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try { return (await rl.question(prompt + '\n')).trim(); }
  finally { rl.close(); }
}

// A one-shot key stays in this process. Retain the public record for comparison.
async function witness(dir) {
  directory(dir);
  const pair = generateKeyPairSync('ed25519');
  const witnessKey = pair.publicKey.export({type:'spki',format:'pem'});
  output(join(dir,'public.pem'), witnessKey);
  console.log('Witness fingerprint ' + digest(witnessKey));
  const expected = await ask('Receive request.json and enter the separately confirmed request digest');
  const raw = read(join(dir,'request.json'), 262144);
  check(digest(raw) === expected);
  const input = JSON.parse(raw);
  check(input.stream === 'test-drill' && Array.isArray(input.events) &&
    input.events.length > 0 && input.events.length === input.expectedCount);
  const history = { ...input, witnessKey };
  check(typeof input.writerKey === 'string' && input.writerKey.startsWith('-----BEGIN PUBLIC KEY-----'));
  check(verifyWriterChain(input.events, input.stream, input.writerKey, input.requiredCutoff)
    === input.expectedHead);
  const path = join(dir,'receipt.json');
  const checkpoint = preserveWitnessReceipt(path, history, pair.privateKey);
  readWitnessReceipt(path, history);
  output(join(dir,'reply.json'), JSON.stringify({ witnessKey, checkpoint }));
  console.log('Witness retained receipt. Return only reply.json');
}

export async function exchange(dir, fingerprint, input, localReceipt) {
  directory(dir);
  check(/^[a-f0-9]{64}$/.test(fingerprint));
  output(join(dir,'request.json'), input);
  console.log('Request digest ' + digest(input));
  check(await ask('Receive reply.json and type verify') === 'verify');
  const { witnessKey, checkpoint } = JSON.parse(read(join(dir,'reply.json'),8192));
  check(typeof witnessKey === 'string' && digest(witnessKey) === fingerprint);
  output(localReceipt, JSON.stringify(checkpoint));
  readWitnessReceipt(localReceipt, { ...JSON.parse(input), witnessKey:createPublicKey(witnessKey) });
  return { witnessKey, checkpoint };
}

if (process.argv[2] === '--witness' && import.meta.url === pathToFileURL(process.argv[1]).href)
  await witness(process.argv[3]);
