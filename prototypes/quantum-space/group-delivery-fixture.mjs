import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { createIndependentGroupTls } from './group-independent-tls.mjs';
const svc = createIndependentGroupTls({
  mode: 'synthetic-group-local-tls',
  browser: true,
  tls: { key: readFileSync('key'), cert: readFileSync('cert') },
});
console.log(await svc.start());
for await (const line of createInterface({ input: process.stdin })) {
  const { principal, material } = JSON.parse(line);
  console.log(JSON.stringify(svc.operator.enroll({ principal, ...material, lifetimeMs: 1800000 })));
}
await svc.close();
