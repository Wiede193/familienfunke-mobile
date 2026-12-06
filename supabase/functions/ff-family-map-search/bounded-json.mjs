// Web-standard bounded JSON reader; usable in Deno and Node synthetic tests.
// Counts bytes even when Content-Length is missing or incorrect.
export async function boundedJson(message,maxBytes){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1)throw Error('invalid limit');
 const length=message.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>maxBytes)){
  try{await message.body?.cancel();}catch{}
  throw Error('oversize');
 }
 const reader=message.body?.getReader();
 if(!reader)throw Error('empty body');
 const chunks=[];let total=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   total+=value.byteLength;
   if(total>maxBytes){try{await reader.cancel();}catch{}throw Error('oversize');}
   chunks.push(value);
  }
 }finally{reader.releaseLock();}
 const bytes=new Uint8Array(total);let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
