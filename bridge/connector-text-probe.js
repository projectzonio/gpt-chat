// Run inside the approved connector JS execution host.
await (async function probe(){
 const repo="projectzonio/gpt-chat",rows=[];let calls=0;
 for(const n of [1024,102400,1048576]){const value="0123456789abcdef".repeat(n/16);let t=Date.now();let w=await tools.mcp__GitHub__create_blob({repository_full_name:repo,content:value,encoding:"utf-8"});calls++;let write_ms=Date.now()-t;t=Date.now();let r=await tools.mcp__GitHub__fetch_blob({repository_full_name:repo,blob_sha:w.result.sha});calls++;let exact=r.result.content===value;if(!exact)throw Error("integrity");rows.push({n,blob:w.result.sha,write_ms,read_ms:Date.now()-t,exact});}
 const result={scope:"GitHub-V8 text, not Node transfer",calls,rows,fixture_payload_model_bytes:0,clock:"Date.now"};const output=JSON.stringify(result);text(output);text({serialized_receipt_utf8_bytes:output.length,excludes_tool_wrapper:true});
})();
