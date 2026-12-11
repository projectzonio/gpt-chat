import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {bootstrap} from './bootstrap.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const id=process.env.BRIDGE_JOB;
assert.match(id||'',/^[a-z0-9-]{1,60}$/);
const base=resolve('bridge/v2/jobs',id);
const manifest=JSON.parse(await fs.readFile(join(base,'manifest.json'),'utf8'));
assert.equal(manifest.id,id);assert.match(manifest.source,/^[a-f0-9]{40}$/);assert.equal(manifest.version,2);assert.match(manifest.input_id,/^[a-z0-9-]{1,60}$/);
assert.equal(process.version,'v24.22.3');
const out=resolve(process.env.RUNNER_TEMP,'bridge-output');await fs.mkdir(out);
const work=resolve(process.env.RUNNER_TEMP,'bridge-work');await fs.mkdir(work);
const files=manifest.files;assert.ok(Array.isArray(files)&&files.length>=1&&files.length<=16);
let size=0;const seen=new Set(),rows=[];
for(const f of files){
 assert.match(f.name,/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,80}$/);
 assert.ok(!seen.has(f.name)&&!['receipt.json','events.jsonl','runner-patched.txt'].includes(f.name));seen.add(f.name);
 assert.ok(Number.isSafeInteger(f.size)&&f.size>0&&f.size<=1048576);
 size+=f.size;assert.ok(size<=4194304);assert.match(f.sha256,/^[a-f0-9]{64}$/);
 const b=execFileSync('git',['show',manifest.source+':bridge/input/'+manifest.input_id+'/'+f.name],{maxBuffer:2097152});
 assert.equal(b.length,f.size);assert.equal(hash(b),f.sha256);
 let result;
 if(f.name.endsWith('.txt')){const t=new TextDecoder('utf-8',{fatal:true}).decode(b);result=Buffer.from(t+'\nbridge-ok\n');}
 else {result=Buffer.from(b);result[0]^=255;}
 await fs.writeFile(join(out,f.name),result,{flag:'wx'});
 rows.push({name:f.name,input_size:b.length,output_size:result.length,input_sha256:hash(b),output_sha256:hash(result)});
}
const lock=JSON.parse(await fs.readFile('bridge/runtime-lock.json','utf8'));
assert.equal(lock.commit,'f6410573accad3329c39e1d4c36b51f86721a626');
await bootstrap(lock,join(work,'pinned'),f=>execFileSync('git',['show',lock.commit+':'+f.path],{maxBuffer:2097152}));
const preflight=spawnSync(process.execPath,[join(work,'pinned/runtime/orch-007/preflight.cjs')],{encoding:'utf8',timeout:30000,maxBuffer:1048576});assert.equal(preflight.status,0,preflight.stderr);const regression=JSON.parse(preflight.stdout);assert.equal(regression.node,process.version);
const root=join(work,'fixture');await fs.mkdir(root);
await fs.writeFile(join(root,'a.txt'),'čau\nold\n');
await fs.writeFile(join(root,'test.cjs'),'const a=require("node:fs").readFileSync("a.txt","utf8");console.log(a);process.exit(a.includes("new")?0:1);\n');
const require=createRequire(import.meta.url);
const {runner,verify}=require(join(work,'pinned/runtime/orch-007/runner.cjs'));
const log=join(out,'events.jsonl');
const r=runner({root,files:['a.txt','test.cjs'],source_commit:lock.commit,run_id:id,task_id:'bridge-golden',log,tests:{public:'test.cjs'},timeout:1000,limit:4096});
const ops=[['init',{}],['search',{query:'old'}],['read',{path:'a.txt',start:2,end:2}],['patch',{path:'a.txt',diff:'--- a/a.txt\n+++ b/a.txt\n@@ -1,2 +1,2 @@\n čau\n-old\n+new\n'}],['test',{id:'public'}],['finish',{}]];
const receipts=ops.map(([op,args])=>r.op(op,args));assert.ok(receipts.every(x=>x.event.exit===0));assert.equal(receipts[2].output,'old');assert.equal(receipts[4].event.subprocess.status,0);assert.equal(r.summary().count,6);assert.ok(r.summary().finished);
assert.equal(verify((await fs.readFile(log,'utf8')).trim().split('\n').map(JSON.parse)),r.summary().digest);
const modified=await fs.readFile(join(root,'a.txt'));assert.equal(modified.toString(),'čau\nnew\n');await fs.writeFile(join(out,'runner-patched.txt'),modified,{flag:'wx'});
const receipt={id,source:manifest.source,runner_commit:lock.commit,node:process.version,run:process.env.GITHUB_RUN_ID,attempt:process.env.GITHUB_RUN_ATTEMPT,exit_code:0,regression:{golden_summary:regression.golden_summary,cli_summary:regression.cli_summary,wrong_runner_rejected:regression.wrong_runner_rejected},files:rows,runner:r.summary(),operations:receipts.map(x=>({op:x.event.op,exit:x.event.exit,output_sha256:x.event.output_sha256,returned_utf8_bytes:x.event.returned_utf8_bytes,subprocess:x.event.subprocess})),patched_sha256:hash(modified)};
await fs.writeFile(join(out,'receipt.json'),JSON.stringify(receipt,null,2),{flag:'wx'});console.log(JSON.stringify(receipt));
