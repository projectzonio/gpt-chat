import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile,mkdtemp,rename,rm} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
const digest=b=>createHash('sha256').update(b).digest('hex');
export function fixture(n){if(![1024,102400,1048576].includes(n))throw Error('size');return Buffer.from(Array.from({length:n},(_,i)=>(i*31+17)&255));}
export async function bootstrap(lock,dest,load){
  if(lock.repository!=='projectzonio/gpt-chat'||!/^[a-f0-9]{40}$/.test(lock.commit)||!Array.isArray(lock.files)||!lock.files.length)throw Error('lock');
  const seen=new Set(),target=resolve(dest);await mkdir(dirname(target),{recursive:true});
  const stage=await mkdtemp(join(dirname(target),'.bridge-'));
  try{
    for(const f of lock.files){
      if(!/^runtime\/orch-007\/[a-zA-Z0-9._-]+$/.test(f.path)||seen.has(f.path)||!Number.isSafeInteger(f.size)||f.size<0||!/^[a-f0-9]{64}$/.test(f.sha256))throw Error('entry');
      seen.add(f.path);const b=Buffer.from(await load(f,lock));
      if(b.length!==f.size||digest(b)!==f.sha256)throw Error('integrity '+f.path);
      const p=join(stage,f.path);await mkdir(dirname(p),{recursive:true});await writeFile(p,b,{flag:'wx'});
    }
    await rename(stage,target);return {commit:lock.commit,files:seen.size};
  }finally{await rm(stage,{recursive:true,force:true});}
}
export async function httpsLoad(f,lock){
  const u='https://raw.githubusercontent.com/'+lock.repository+'/'+lock.commit+'/'+f.path;
  const r=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('HTTP '+r.status);return Buffer.from(await r.arrayBuffer());
}
if(process.argv[2]==='bootstrap'){
  const lock=JSON.parse(await readFile(process.argv[3],'utf8'));
  console.log(JSON.stringify(await bootstrap(lock,process.argv[4],httpsLoad)));
}
