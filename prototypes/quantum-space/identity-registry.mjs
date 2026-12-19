// Trusted offline registry; stores public keys only. Revocations are permanent tombstones.
import {DatabaseSync} from 'node:sqlite';
import {createPublicKey,createHash} from 'node:crypto';
export function openIdentityRegistry(path){
 const db=new DatabaseSync(path);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS identity_keys(kid TEXT PRIMARY KEY, principal TEXT NOT NULL, pem TEXT NOT NULL, revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN (0,1)));');
 const get=db.prepare('SELECT principal,pem FROM identity_keys WHERE kid=? AND revoked=0');
 return Object.freeze({
  get(kid){const r=get.get(kid);return r?{principal:r.principal,key:createPublicKey(r.pem)}:undefined},
  has(kid){return !!get.get(kid)},
  enroll(kid,principal,key,maxKeys){
   const pem=key.export({type:'spki',format:'pem'});
   if(key.asymmetricKeyType!=='ed25519'||createHash('sha256').update(key.export({type:'spki',format:'der'})).digest('hex')!==kid||! /^[A-Za-z0-9_-]{1,128}$/.test(principal))throw new Error('invalid registry entry');
   db.exec('BEGIN IMMEDIATE');try{
    let code=null;
    if(db.prepare('SELECT kid FROM identity_keys WHERE kid=?').get(kid))code='key-already-enrolled';
    else if(db.prepare('SELECT count(*) AS n FROM identity_keys').get().n>=maxKeys)code='key-capacity';
    else db.prepare('INSERT INTO identity_keys(kid,principal,pem) VALUES(?,?,?)').run(kid,principal,pem);
    db.exec('COMMIT');return code;
   }catch(e){db.exec('ROLLBACK');throw e}
  },
  delete(kid){return db.prepare('UPDATE identity_keys SET revoked=1 WHERE kid=? AND revoked=0').run(kid).changes===1},
  close(){db.close()}
 });
}
