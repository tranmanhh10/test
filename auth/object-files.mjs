import { mkdir,readFile,rename,rm,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { sha } from './secrets.mjs';

export function fileObjects(root) {
  const location=key=>join(root,sha(key));
  async function load(key,body) {
    let bytes;
    try{bytes=await readFile(location(key));}
    catch(error){if(error.code==='ENOENT') return null;throw error;}
    const end=bytes.indexOf(10), header=JSON.parse(bytes.subarray(0,end)), content=bytes.subarray(end+1);
    return {httpMetadata:{contentType:header.type},httpEtag:header.etag,size:content.byteLength,
      body:body?new Blob([content]).stream():undefined,text:async()=>content.toString()};
  }
  return {
    async put(key,value,options) {
      const bytes=Buffer.from(value), final=location(key), draft=final+'.'+randomUUID();
      const header=Buffer.from(JSON.stringify({type:options?.httpMetadata?.contentType||'text/plain',etag:'"'+sha(bytes)+'"'})+'\n');
      await mkdir(root,{mode:0o700,recursive:true});
      try{await writeFile(draft,Buffer.concat([header,bytes]),{mode:0o600,flag:'wx'});await rename(draft,final);}
      finally{await rm(draft,{force:true});}
    },
    get:key=>load(key,true),head:key=>load(key,false),
    async delete(keys){for(const key of [keys].flat()) await rm(location(key),{force:true});}
  };
}
