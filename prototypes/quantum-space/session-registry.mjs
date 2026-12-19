// Offline session enrollment reference. Trusted operator only; no HTTP or live credentials.
// Caller supplies the SAME SQLite connection as eventual admission writes.
import {createPublicKey,createHash,timingSafeEqual,randomBytes} from 'node:crypto';
const label=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export function createSessionRegistry(db,{clock=Date.now,maxLifetimeMs=3600000,maxActive=2,maxDaily=8,maxRecords=10000,principalLimit=24,principalWindowMs=60000,beforeTransaction=null,onTransaction=null}={}){
 if(![maxLifetimeMs,maxActive,maxDaily,maxRecords,principalLimit,principalWindowMs].every(v=>Number.isSafeInteger(v)&&v>0))throw Error('invalid limits');
 db.exec(`CREATE TABLE IF NOT EXISTS session_clock(id INTEGER PRIMARY KEY CHECK(id=1),last INTEGER NOT NULL);
 INSERT OR IGNORE INTO session_clock VALUES(1,0);
 CREATE TABLE IF NOT EXISTS session_enrollments(
 id TEXT PRIMARY KEY, principal TEXT NOT NULL, kid TEXT NOT NULL UNIQUE,
 pem TEXT NOT NULL, digest TEXT NOT NULL UNIQUE, audience TEXT NOT NULL,
 scope TEXT NOT NULL, issued INTEGER NOT NULL, expires INTEGER NOT NULL,
 revoked INTEGER CHECK(revoked IS NULL OR revoked>=issued));
 CREATE TABLE IF NOT EXISTS session_principal_attempts(principal TEXT PRIMARY KEY,epoch INTEGER NOT NULL,n INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS session_principal_time ON session_enrollments(principal,issued);`);
 const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{beforeTransaction?.();const result=fn();onTransaction?.(result);if(result&&typeof result.then==='function')throw Error('synchronous callback required');db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}};
 const now=()=>{const t=clock(),last=db.prepare('SELECT last FROM session_clock WHERE id=1').get().last;if(!Number.isSafeInteger(t)||t<last||t<0||!Number.isSafeInteger(t+maxLifetimeMs))throw Error('invalid clock');db.prepare('UPDATE session_clock SET last=? WHERE id=1').run(t);return t};
 const failure=code=>({ok:false,code});
 const lookup=(id,audience,scope,t)=>db.prepare('SELECT * FROM session_enrollments WHERE id=? AND audience=? AND scope=? AND revoked IS NULL AND expires>?').get(id,audience,scope,t);
 const identity=r=>Object.freeze({enrollment:r.id,principal:r.principal,kid:r.kid,key:createPublicKey(r.pem),expires:r.expires,audience:r.audience,scope:r.scope});
 function enroll({principal,pem,digest,audience,scope,lifetimeMs}={}){
  if(![principal,audience,scope].every(label)||!hex(digest)||typeof pem!=='string'||pem.length>2048||!pem.startsWith('-----BEGIN PUBLIC KEY-----')||!Number.isSafeInteger(lifetimeMs)||lifetimeMs<1||lifetimeMs>maxLifetimeMs)return failure('invalid-enrollment');
  let key;try{key=createPublicKey(pem)}catch{return failure('invalid-key')}
  if(key.asymmetricKeyType!=='ed25519')return failure('invalid-key');
  const kid=createHash('sha256').update(key.export({type:'spki',format:'der'})).digest('hex');
  return tx(()=>{const t=now();
   if(db.prepare('SELECT id FROM session_enrollments WHERE kid=? OR digest=?').get(kid,digest))return failure('duplicate-credential');
   if(db.prepare('SELECT count(*) n FROM session_enrollments').get().n>=maxRecords)return failure('registry-capacity');
   if(db.prepare('SELECT count(*) n FROM session_enrollments WHERE principal=? AND revoked IS NULL AND expires>?').get(principal,t).n>=maxActive)return failure('active-capacity');
   if(db.prepare('SELECT count(*) n FROM session_enrollments WHERE principal=? AND issued>?').get(principal,t-86400000).n>=maxDaily)return failure('enrollment-budget');
   const id=randomBytes(32).toString('hex'),expires=t+lifetimeMs;
   db.prepare('INSERT INTO session_enrollments(id,principal,kid,pem,digest,audience,scope,issued,expires) VALUES(?,?,?,?,?,?,?,?,?)').run(id,principal,kid,key.export({type:'spki',format:'pem'}),digest,audience,scope,t,expires);
   return {ok:true,id,kid,expires};
  });
 }
 function revoke(id){return tx(()=>{const t=now();return hex(id)&&db.prepare('UPDATE session_enrollments SET revoked=? WHERE id=? AND revoked IS NULL').run(t,id).changes===1})}
 // Bearer is checked here, but this does NOT verify a signed proof. Admission callback
 // must verify/consume the challenge and write in this transaction before returning.
 function withActive({id,audience,scope,token}={},fn){
  if(!hex(id)||!label(audience)||!label(scope)||!hex(token)||typeof fn!=='function')return failure('unavailable');
  return tx(()=>{const t=now(),r=lookup(id,audience,scope,t);
   if(!r||!timingSafeEqual(Buffer.from(r.digest,'hex'),createHash('sha256').update(token).digest()))return failure('unavailable');
   const epoch=Math.floor(t/principalWindowMs);
   db.prepare('DELETE FROM session_principal_attempts WHERE epoch<?').run(epoch);
   const prior=db.prepare('SELECT epoch,n FROM session_principal_attempts WHERE principal=?').get(r.principal);
   if(prior&&prior.epoch===epoch&&prior.n>=principalLimit)return failure('principal-attempt-budget');
   db.prepare('INSERT INTO session_principal_attempts VALUES(?,?,1) ON CONFLICT(principal) DO UPDATE SET epoch=excluded.epoch,n=CASE WHEN epoch=excluded.epoch THEN n+1 ELSE 1 END').run(r.principal,epoch);
   return fn(identity(r),t);
  });
 }
 return Object.freeze({enroll,revoke,withActive});
}
