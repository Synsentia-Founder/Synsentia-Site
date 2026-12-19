// Dependency-free runtime preflight; safe to run on older Node versions.
import { spawnSync } from 'node:child_process';
const [major, minor] = process.versions.node.split('.').map(Number);
if (major !== 22 || minor < 16) {
  console.error(
    'Full Quantum Space verification requires Node 22 (22.16.0 or later). Current: ' + process.version,
  );
  process.exit(1);
}
try {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(':memory:');
  db.close();
  const key = await globalThis.crypto.subtle.generateKey({ name: 'Ed25519' }, false, ['sign', 'verify']);
  if (key.privateKey.extractable) throw Error('extractable key');
  const openssl = spawnSync('openssl', ['version'], { encoding: 'utf8', timeout: 5000 });
  if (openssl.status !== 0) throw Error('OpenSSL CLI required');
  console.log('Runtime ready: ' + process.version + '; ' + openssl.stdout.trim());
} catch (e) {
  console.error('Runtime incomplete: ' + e.message);
  process.exitCode = 1;
}
