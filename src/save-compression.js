// Negotiate with the account Worker before sending a versioned compressed save.
// The local save and export formats stay plain JSON.
export const GZIP_SAVE_CODEC='gzip-v1';
export async function encodeCloudEnvelope(envelope) {
  if(typeof globalThis.CompressionStream!=='function')return null;
  try{
    const text=JSON.stringify(envelope);
    if(text.length<4096)return null;
    const raw=new Blob([text],{type:'application/json'});
    const compressed=new Uint8Array(await new Response(raw.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    if(Math.ceil(compressed.length/3)*4+64>=raw.size)return null;
    let binary='';
    for(let offset=0;offset<compressed.length;offset+=16384){
      binary+=String.fromCharCode(...compressed.subarray(offset,offset+16384));
    }
    return {codec:GZIP_SAVE_CODEC,data:btoa(binary)};
  }catch{return null;}
}
