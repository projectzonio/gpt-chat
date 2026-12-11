import fs from 'node:fs/promises';import {createHash} from 'node:crypto';import {resolve,join} from 'node:path';import assert from 'node:assert/strict';
const id=process.env.BRIDGE_JOB;assert.match(id||'',/^[a-z0-9-]{1,60}$/);
const stage=resolve(process.env.RUNNER_TEMP,'bridge-download');
const receipt=JSON.parse(await fs.readFile(join(stage,'receipt.json'),'utf8'));
assert.equal(receipt.id,id);assert.equal(receipt.run,process.env.GITHUB_RUN_ID);assert.equal(receipt.exit_code,0);
const names=new Set(['receipt.json','events.jsonl','runner-patched.txt']);
const hash=b=>createHash('sha256').update(b).digest('hex');
for(const f of receipt.files){assert.match(f.name,/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,80}$/);assert.ok(!names.has(f.name));names.add(f.name);const b=await fs.readFile(join(stage,f.name));assert.equal(b.length,f.output_size);assert.equal(hash(b),f.output_sha256);}
assert.equal(hash(await fs.readFile(join(stage,'runner-patched.txt'))),receipt.patched_sha256);
const entries=await fs.readdir(stage,{withFileTypes:true});assert.equal(entries.length,names.size);
const dest=resolve('bridge/v2/results',id);await fs.mkdir(dest,{recursive:true});
for(const e of entries){assert.ok(e.isFile()&&names.has(e.name));await fs.copyFile(join(stage,e.name),join(dest,e.name),1);}
console.log(JSON.stringify({verified:true,id,files:names.size}));
