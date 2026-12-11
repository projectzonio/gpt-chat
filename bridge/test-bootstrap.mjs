import {bootstrap,fixture,httpsLoad} from './bootstrap.mjs';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,access,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const dir=await mkdtemp(join(tmpdir(),'bridge-test-'));
const sha=(algo,b)=>createHash(algo).update(b).digest('hex');
const blob=b=>sha('sha1',Buffer.concat([Buffer.from(`blob ${b.length}\0`),b]));
const data=new Map([1024,102400,1048576].map(n=>[`runtime/orch-007/${n}.bin`,fixture(n)]));
data.set('runtime/orch-007/unicode.txt',Buffer.from('Příliš žluťoučký 🧪\n'));
const lock={repository:'projectzonio/gpt-chat',commit:'1564797aff4d18d16915970a8ef1209216a688c2',files:[...data].map(([path,b])=>({path,size:b.length,sha256:sha('sha256',b)}))};
try{
 const t=performance.now();await bootstrap(lock,join(dir,'ok'),f=>data.get(f.path));
 for(const [p,b] of data)assert.deepEqual(await readFile(join(dir,'ok',p)),b);
 console.log(JSON.stringify({test:'synthetic multi-file bootstrap',pass:true,ms:performance.now()-t,files:lock.files.map(f=>({...f,git_blob:blob(data.get(f.path))}))}));
 await assert.rejects(bootstrap(lock,join(dir,'bad'),f=>Buffer.alloc(f.size)),/integrity/);await assert.rejects(access(join(dir,'bad')));console.log(JSON.stringify({test:'tamper rejection and no published directory',pass:true}));
 let duplicate={...lock,files:[lock.files[0],lock.files[0]]};await assert.rejects(bootstrap(duplicate,join(dir,'dup'),f=>data.get(f.path)),/entry/);console.log(JSON.stringify({test:'duplicate rejection',pass:true}));
 let escape={...lock,files:[{...lock.files[0],path:'runtime/orch-007/../../escape'}]};await assert.rejects(bootstrap(escape,join(dir,'escape'),f=>data.get(f.path)),/entry/);console.log(JSON.stringify({test:'path escape rejection',pass:true}));
 let t2=performance.now();try{await httpsLoad({path:'runtime/orch-007/cli.cjs'},lock);console.log(JSON.stringify({test:'real HTTPS',pass:true,ms:performance.now()-t2}));}catch(e){console.log(JSON.stringify({test:'real HTTPS',pass:false,error:e.message,cause:e.cause?.code,ms:performance.now()-t2}));}
 console.log(JSON.stringify({bootstrap_git_blob:blob(await readFile(new URL('./bootstrap.mjs',import.meta.url)))}));
}finally{await rm(dir,{recursive:true,force:true});}
