// Connector-neutral client; adapter owns credentials and transports raw bytes.
export function client(adapter,{clock=()=>Date.now(),emit=()=>{}}={}){
 const repo='projectzonio/gpt-chat', valid=id=>{if(!/^[a-z0-9-]{1,60}$/.test(id))throw Error('invalid id');return id};
 let calls=0,bytes=0;const receipts=[];
 async function call(name,args){let start=clock();calls++;try{return await adapter[name](args)}finally{receipts.push({name,ms:clock()-start})}}
 const path=id=>'bridge/v2/jobs/'+valid(id)+'/manifest.json';
 async function submit(manifest){valid(manifest.id);if(manifest.version!==2)throw Error('version');let p=path(manifest.id),body=JSON.stringify(manifest,null,2);try{return await call('create',{repo,path:p,content:body,branch:'main'})}catch(e){let old=await call('fetch',{repo,path:p,ref:'main'});if(JSON.stringify(JSON.parse(old.content))!==JSON.stringify(manifest))throw Error('job id collision');return {deduplicated:true,sha:old.sha}}}
 async function status(id){valid(id);return call('status',{repo,ref:'bridge-v2-result-'+id,id})}
 async function result(id){valid(id);let r=await call('fetch',{repo,ref:'bridge-v2-result-'+id,path:'bridge/v2/results/'+id+'/receipt.json'});let o=JSON.parse(r.content);if(o.id!==id||o.exit_code!==0)throw Error('receipt mismatch');return o}
 function deliver(value){let s=JSON.stringify(value);bytes+=unescape(encodeURIComponent(s)).length;emit(s);return value}
 return {submit,status,result,deliver,metrics:()=>({calls,bytes,receipts:[...receipts]})};
}
