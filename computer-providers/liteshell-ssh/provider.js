// LiteShell SSH — Lightweight Pure-JSCore Computer Provider with SSH & /remote/* for Minis (iOS/macOS)
// Provider ID: io.github.kosette.liteshell-ssh
// License: MIT
// Self-contained single file: no WebView, no Linux VM, no external downloads.
// Built from modular sources under src/ via scripts/build.mjs.

(function () {
'use strict';

// ==== src/runtime/bytes.js ====
const _hasNativeCodec=typeof TextEncoder==='function'&&typeof TextDecoder==='function';
const _te=_hasNativeCodec?new TextEncoder():null;
const _td=_hasNativeCodec?new TextDecoder('utf-8',{fatal:false}):null;
const _tdStrict=_hasNativeCodec?new TextDecoder('utf-8',{fatal:true}):null;
const EMPTY_BYTES=new Uint8Array(0);
function utf8Encode(str){
const s=String(str);
if(!s.length)return EMPTY_BYTES;
if(_te)return _te.encode(s);
const out=[];
for(let i=0;i<s.length;i++){
let cp=s.charCodeAt(i);
if(cp>=0xd800&&cp<=0xdbff&&i+1<s.length){
const lo=s.charCodeAt(i+1);
if(lo>=0xdc00&&lo<=0xdfff){
cp=0x10000+((cp-0xd800)<<10)+(lo-0xdc00);
i++;
}
}
if(cp<0x80){
out.push(cp);
}else if(cp<0x800){
out.push(0xc0|(cp>>6),0x80|(cp&0x3f));
}else if(cp<0x10000){
out.push(0xe0|(cp>>12),0x80|((cp>>6)&0x3f),0x80|(cp&0x3f));
}else{
out.push(
0xf0|(cp>>18),
0x80|((cp>>12)&0x3f),
0x80|((cp>>6)&0x3f),
0x80|(cp&0x3f),
);
}
}
return new Uint8Array(out);
}
function utf8Decode(bytes){
if(!bytes||!bytes.length)return'';
if(_td)return _td.decode(bytes);
let out='';
let i=0;
const len=bytes.length;
while(i<len){
const b0=bytes[i++];
if(b0<0x80){
out+=String.fromCharCode(b0);
}else if((b0&0xe0)===0xc0&&i<len){
const b1=bytes[i++];
if((b1&0xc0)!==0x80){out+='\ufffd';i--;continue;}
const cp=((b0&0x1f)<<6)|(b1&0x3f);
out+=cp<0x80?'\ufffd':String.fromCharCode(cp);
}else if((b0&0xf0)===0xe0&&i+1<len){
const b1=bytes[i++],b2=bytes[i++];
if((b1&0xc0)!==0x80||(b2&0xc0)!==0x80){out+='\ufffd';continue;}
const cp=((b0&0x0f)<<12)|((b1&0x3f)<<6)|(b2&0x3f);
out+=cp<0x800?'\ufffd':String.fromCharCode(cp);
}else if((b0&0xf8)===0xf0&&i+2<len){
const b1=bytes[i++],b2=bytes[i++],b3=bytes[i++];
if((b1&0xc0)!==0x80||(b2&0xc0)!==0x80||(b3&0xc0)!==0x80){out+='\ufffd';continue;}
let cp=((b0&0x07)<<18)|((b1&0x3f)<<12)|((b2&0x3f)<<6)|(b3&0x3f);
if(cp<0x10000||cp>0x10ffff){out+='\ufffd';continue;}
cp-=0x10000;
out+=String.fromCharCode(0xd800+(cp>>10),0xdc00+(cp&0x3ff));
}else{
out+='\ufffd';
}
}
return out;
}
function isValidUtf8(bytes){
if(!bytes||!bytes.length)return true;
if(_tdStrict){
try{_tdStrict.decode(bytes);return true;}catch{return false;}
}
let i=0;
const len=bytes.length;
while(i<len){
const b0=bytes[i++];
if(b0<0x80)continue;
if((b0&0xe0)===0xc0){
if(i>=len||(bytes[i]&0xc0)!==0x80||b0<0xc2)return false;
i++;
}else if((b0&0xf0)===0xe0){
if(i+1>=len||(bytes[i]&0xc0)!==0x80||(bytes[i+1]&0xc0)!==0x80)return false;
const cp=((b0&0x0f)<<12)|((bytes[i]&0x3f)<<6)|(bytes[i+1]&0x3f);
if(cp<0x800||(cp>=0xd800&&cp<=0xdfff))return false;
i+=2;
}else if((b0&0xf8)===0xf0){
if(i+2>=len||(bytes[i]&0xc0)!==0x80||(bytes[i+1]&0xc0)!==0x80||(bytes[i+2]&0xc0)!==0x80)return false;
const cp=((b0&0x07)<<18)|((bytes[i]&0x3f)<<12)|((bytes[i+1]&0x3f)<<6)|(bytes[i+2]&0x3f);
if(cp<0x10000||cp>0x10ffff)return false;
i+=3;
}else{
return false;
}
}
return true;
}
function looksBinary(bytes){
if(!bytes||!bytes.length)return false;
const probe=Math.min(bytes.length,8192);
for(let i=0;i<probe;i++){
if(bytes[i]===0)return true;
}
return false;
}
function concatBytes(chunks){
if(!chunks||!chunks.length)return EMPTY_BYTES;
if(chunks.length===1)return chunks[0];
let total=0;
for(let i=0;i<chunks.length;i++)total+=chunks[i].length;
const out=new Uint8Array(total);
let off=0;
for(let i=0;i<chunks.length;i++){
out.set(chunks[i],off);
off+=chunks[i].length;
}
return out;
}
function indexOfBytes(haystack,needle,from=0){
if(!needle.length)return from;
const limit=haystack.length-needle.length;
outer:for(let i=from;i<=limit;i++){
for(let j=0;j<needle.length;j++){
if(haystack[i+j]!==needle[j])continue outer;
}
return i;
}
return-1;
}
function isUint8Array(val){
if(!val||typeof val!=='object')return false;
if(val instanceof Uint8Array)return true;
return Object.prototype.toString.call(val)==='[object Uint8Array]';
}
function toBytes(val){
if(val==null)return EMPTY_BYTES;
if(val instanceof Uint8Array)return val;
if(isUint8Array(val))return new Uint8Array(val.buffer,val.byteOffset,val.byteLength);
if(val instanceof ArrayBuffer||Object.prototype.toString.call(val)==='[object ArrayBuffer]'){
return new Uint8Array(val);
}
return utf8Encode(String(val));
}
const B64_CHARS='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_REV=new Int16Array(128).fill(-1);
for(let i=0;i<B64_CHARS.length;i++)B64_REV[B64_CHARS.charCodeAt(i)]=i;
function toBase64(val){
const bytes=toBytes(val);
if(host.base64&&typeof host.base64.fromBytes==='function'){
return host.base64.fromBytes(bytes);
}
let out='';
const len=bytes.length;
for(let i=0;i<len;i+=3){
const b0=bytes[i];
const b1=i+1<len?bytes[i+1]:0;
const b2=i+2<len?bytes[i+2]:0;
const tri=(b0<<16)|(b1<<8)|b2;
out+=B64_CHARS[(tri>>18)&63];
out+=B64_CHARS[(tri>>12)&63];
out+=i+1<len?B64_CHARS[(tri>>6)&63]:'=';
out+=i+2<len?B64_CHARS[tri&63]:'=';
}
return out;
}
function fromBase64(str){
const s=String(str||'').replace(/\s+/g,'');
if(!s.length)return EMPTY_BYTES;
if(host.base64&&typeof host.base64.toBytes==='function'){
return toBytes(host.base64.toBytes(s));
}
if(s.length%4!==0)throw new Error('invalid base64 length');
const pad=s.endsWith('==')?2:s.endsWith('=')?1:0;
const out=new Uint8Array((s.length/4)*3-pad);
let oi=0;
for(let i=0;i<s.length;i+=4){
const c0=s.charCodeAt(i),c1=s.charCodeAt(i+1),c2=s.charCodeAt(i+2),c3=s.charCodeAt(i+3);
const v0=c0<128?B64_REV[c0]:-1;
const v1=c1<128?B64_REV[c1]:-1;
const v2=s[i+2]==='='?0:(c2<128?B64_REV[c2]:-1);
const v3=s[i+3]==='='?0:(c3<128?B64_REV[c3]:-1);
if(v0<0||v1<0||v2<0||v3<0)throw new Error('invalid base64 character');
const tri=(v0<<18)|(v1<<12)|(v2<<6)|v3;
if(oi<out.length)out[oi++]=(tri>>16)&255;
if(oi<out.length)out[oi++]=(tri>>8)&255;
if(oi<out.length)out[oi++]=tri&255;
}
return out;
}
async function fetchWithTimeout(url,opts,timeoutMs,signal){
const fetchPromise=host.fetch(url,opts);
if(!timeoutMs||timeoutMs<=0)return await fetchPromise;
let settled=false;
const timerAc=typeof AbortController==='function'?new AbortController():null;
const onParentAbort=()=>{if(timerAc)timerAc.abort();};
if(signal){
if(signal.aborted)onParentAbort();
else signal.addEventListener('abort',onParentAbort,{once:true});
}
const sleepSignal=timerAc?timerAc.signal:signal;
const raceTimeout=host.sleep(timeoutMs,sleepSignal).then(()=>{
if(settled)return;
if(signal&&signal.aborted){
const e=new Error('request aborted');
e.name='AbortError';
throw e;
}
const e=new Error(`request timed out after ${timeoutMs} ms`);
e.name='TimeoutError';
throw e;
});
try{
const res=await Promise.race([fetchPromise,raceTimeout]);
settled=true;
return res;
}catch(e){
settled=true;
fetchPromise.catch(()=>{});
throw e;
}finally{
if(signal)signal.removeEventListener('abort',onParentAbort);
if(timerAc&&!timerAc.signal.aborted)timerAc.abort();
}
}
function splitLinesPreserve(text){
if(!text)return[];
const lines=text.split('\n');
if(lines.length&&lines[lines.length-1]==='')lines.pop();
return lines;
}
class AbortExecError extends Error{
constructor(message='command aborted'){
super(message);
this.name='AbortExecError';
this.exitCode=130;
}
}
class ExitSignal{
constructor(code){
this.code=Number.isFinite(code)?(code&255):0;
}
}
class LoopControlSignal{
constructor(kind,levels=1){
this.kind=kind;
this.levels=levels;
}
}
class VfsError extends Error{
constructor(code,path,detail){
super(`${path}: ${detail}`);
this.name='VfsError';
this.code=code;
this.path=path;
this.detail=detail;
}
}
class AbortGuard{
constructor(signal,timeoutSec){
this._parentSignal=signal||null;
this.deadline=timeoutSec&&timeoutSec>0?host.now()+timeoutSec*1000:0;
this.timedOut=false;
this.steps=0;
this.lastYield=host.now();
this._ac=null;
this._timerAc=null;
this._onParentAbort=null;
if(this.deadline&&typeof AbortController!=='undefined'){
const ac=new AbortController();
const timerAc=new AbortController();
this._ac=ac;
this._timerAc=timerAc;
this.signal=ac.signal;
if(this._parentSignal){
if(this._parentSignal.aborted){
ac.abort();
}else{
this._onParentAbort=()=>{
timerAc.abort();
ac.abort();
};
this._parentSignal.addEventListener('abort',this._onParentAbort,{once:true});
}
}
if(!ac.signal.aborted){
host.sleep(Math.max(1,Math.round(timeoutSec*1000)),timerAc.signal).then(()=>{
if(!timerAc.signal.aborted&&!ac.signal.aborted){
this.timedOut=true;
ac.abort();
}
}).catch(()=>{});
}
}else{
this.signal=this._parentSignal;
}
}
get aborted(){
if(this.timedOut)return true;
if(this.signal&&this.signal.aborted)return true;
if(this.deadline&&host.now()>=this.deadline)return true;
return false;
}
check(){
if(this.timedOut||(this.deadline&&host.now()>=this.deadline)){
const e=new AbortExecError('command timed out');
e.exitCode=124;
throw e;
}
if(this.signal&&this.signal.aborted)throw new AbortExecError('command aborted');
}
dispose(){
if(this._timerAc&&!this._timerAc.signal.aborted){
this._timerAc.abort();
}
if(this._parentSignal&&this._onParentAbort){
this._parentSignal.removeEventListener('abort',this._onParentAbort);
this._onParentAbort=null;
}
}
async tick(weight=1){
this.steps+=weight;
if((this.steps&255)===0||host.now()-this.lastYield>=25){
this.check();
this.lastYield=host.now();
await host.sleep(0,this.signal);
this.check();
}
}
}
class StreamBuffer{
constructor({onChunk=null,maxBytes=64*1024*1024}={}){
this.chunks=[];
this.totalBytes=0;
this.onChunk=onChunk;
this.maxBytes=maxBytes;
}
write(data){
const b=toBytes(data);
if(!b.length)return;
if(this.onChunk){
this.onChunk(b);
this.totalBytes+=b.length;
return;
}
if(this.totalBytes+b.length>this.maxBytes){
throw new Error(`output buffer limit exceeded (${Math.round(this.maxBytes/1048576)} MB)`);
}
this.chunks.push(b);
this.totalBytes+=b.length;
}
writeText(str){
if(str)this.write(utf8Encode(str));
}
toBytes(){
return concatBytes(this.chunks);
}
toText(){
return utf8Decode(this.toBytes());
}
}

// ==== src/runtime/webdav.js ====
const CRLF2=new Uint8Array([13,10,13,10]);
const CRLF=new Uint8Array([13,10]);
const WRITE_CHUNK=32768;
const MAX_DAV_RESPONSE_BYTES=64*1024*1024;
function assertNoCRLF(val,label){
if(/[\r\n\0]/.test(String(val))){
throw new Error(`invalid characters in ${label}`);
}
}
function encodeDavPath(relPath){
const clean=String(relPath||'').replace(/^\/+|\/+$/g,'');
if(!clean)return'/dav/';
const parts=clean.split('/').filter(Boolean);
for(const p of parts){
if(p==='.'||p==='..')throw new Error('unnormalized WebDAV path');
}
return'/dav/'+parts.map(seg=>encodeURIComponent(seg)).join('/');
}
function unescapeXml(str){
return String(str).replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi,(m,ent)=>{
const low=ent.toLowerCase();
if(low==='amp')return'&';
if(low==='lt')return'<';
if(low==='gt')return'>';
if(low==='quot')return'"';
if(low==='apos')return"'";
if(low.startsWith('#x')){
const cp=parseInt(low.slice(2),16);
return Number.isFinite(cp)?String.fromCodePoint(cp):m;
}
if(low.startsWith('#')){
const cp=parseInt(low.slice(1),10);
return Number.isFinite(cp)?String.fromCodePoint(cp):m;
}
return m;
});
}
function extractTag(xml,tagName){
const re=new RegExp(`<(?:[a-zA-Z0-9_-]+:)?${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_-]+:)?${tagName}>`,'i');
const m=re.exec(xml);
return m?m[1]:null;
}
function hasEmptyOrOpenTag(xml,tagName){
const re=new RegExp(`<(?:[a-zA-Z0-9_-]+:)?${tagName}(?:\\s[^>]*)?(?:\\/>|>)`,'i');
return re.test(xml);
}
function decodeDavHref(rawHref){
let href=unescapeXml(rawHref).trim();
if(/^https?:\/\//i.test(href)){
try{href=new URL(href).pathname;}catch{}
}
if(href.startsWith('/dav'))href=href.slice(4);
if(!href||href==='/')return'/';
const hadTrail=href.endsWith('/');
const clean=href.replace(/^\/+|\/+$/g,'');
if(!clean)return'/';
const decoded=clean.split('/').map(seg=>{
try{return decodeURIComponent(seg);}catch{return seg;}
}).join('/');
return'/'+decoded+(hadTrail?'/':'');
}
function tryDecodeChunkedComplete(buf){
const out=[];
let pos=0;
let total=0;
while(pos<buf.length){
const lineEnd=indexOfBytes(buf,CRLF,pos);
if(lineEnd<0)return null;
const sizeLine=utf8Decode(buf.subarray(pos,lineEnd)).split(';')[0].trim();
const size=parseInt(sizeLine,16);
if(!Number.isFinite(size)||size<0)throw new Error('malformed chunked HTTP body');
pos=lineEnd+2;
if(size===0){
if(pos+2<=buf.length&&buf[pos]===13&&buf[pos+1]===10){
return concatBytes(out);
}
if(indexOfBytes(buf,CRLF2,pos)>=0){
return concatBytes(out);
}
return null;
}
if(pos+size+2>buf.length)return null;
total+=size;
if(total>MAX_DAV_RESPONSE_BYTES)throw new Error('phone HTTP response exceeds 64 MB limit');
out.push(buf.subarray(pos,pos+size));
pos+=size+2;
}
return null;
}
function decodeChunkedBody(buf){
const complete=tryDecodeChunkedComplete(buf);
if(complete!==null)return complete;
const out=[];
let pos=0;
let total=0;
while(pos<buf.length){
const lineEnd=indexOfBytes(buf,CRLF,pos);
if(lineEnd<0)break;
const sizeLine=utf8Decode(buf.subarray(pos,lineEnd)).split(';')[0].trim();
const size=parseInt(sizeLine,16);
if(!Number.isFinite(size)||size<0)throw new Error('malformed chunked HTTP body');
pos=lineEnd+2;
if(size===0)break;
if(pos+size>buf.length)throw new Error('truncated chunked HTTP body');
total+=size;
if(total>MAX_DAV_RESPONSE_BYTES)throw new Error('phone HTTP response exceeds 64 MB limit');
out.push(buf.subarray(pos,pos+size));
pos+=size+2;
}
return concatBytes(out);
}
function parsePropfindXml(xmlText){
const entries=[];
const respRe=/<(?:[a-zA-Z0-9_-]+:)?response(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?response>/gi;
let m;
while((m=respRe.exec(xmlText))!==null){
const block=m[1];
const hrefRaw=extractTag(block,'href');
if(hrefRaw==null)continue;
const decoded=decodeDavHref(hrefRaw);
const normPath=decoded.length>1?decoded.replace(/\/+$/,''):'/';
const prop=extractTag(block,'prop')||block;
const resType=extractTag(prop,'resourcetype')||'';
const isDir=hasEmptyOrOpenTag(resType,'collection')||(decoded.endsWith('/')&&normPath!=='/');
const lenRaw=extractTag(prop,'getcontentlength');
const size=lenRaw!=null?(parseInt(lenRaw.trim(),10)||0):0;
const modRaw=extractTag(prop,'getlastmodified');
const mtimeMs=modRaw?(Date.parse(unescapeXml(modRaw).trim())||0):0;
entries.push({path:normPath,isDir,size,mtimeMs});
}
return entries;
}
async function phoneHttpRequest(method,target,{headers={},body=null,hostHeader='127.0.0.1:7080',guard}){
guard.check();
if(!host.phone||typeof host.phone.connect!=='function'){
throw new VfsError('ENOSYS',target,'host.phone.connect is unavailable in this Minis build');
}
assertNoCRLF(method,'HTTP method');
assertNoCRLF(target,'HTTP target');
assertNoCRLF(hostHeader,'Host header');
const bodyBytes=body!=null?toBytes(body):EMPTY_BYTES;
const lines=[
`${method} ${target} HTTP/1.1`,
`Host: ${hostHeader}`,
];
if(bodyBytes.length>0||method==='PUT'||method==='POST'){
lines.push(`Content-Length: ${bodyBytes.length}`);
}
for(const[k,v]of Object.entries(headers)){
assertNoCRLF(k,'header name');
assertNoCRLF(v,'header value');
lines.push(`${k}: ${v}`);
}
const headBytes=utf8Encode(lines.join('\r\n')+'\r\n\r\n');
const conn=await host.phone.connect();
const signal=guard.signal;
const onAbort=()=>{try{conn.close();}catch{}};
if(signal){
if(signal.aborted){
onAbort();
guard.check();
}
signal.addEventListener('abort',onAbort,{once:true});
}
try{
if(headBytes.length+bodyBytes.length<=WRITE_CHUNK){
const merged=bodyBytes.length?concatBytes([headBytes,bodyBytes]):headBytes;
await conn.write(toBase64(merged));
}else{
await conn.write(toBase64(headBytes));
for(let off=0;off<bodyBytes.length;off+=WRITE_CHUNK){
guard.check();
const slice=bodyBytes.subarray(off,Math.min(off+WRITE_CHUNK,bodyBytes.length));
await conn.write(toBase64(slice));
}
}
const recv=[];
let total=0;
let sep=-1;
let status=0;
let respHeaders=null;
let contentLength=-1;
let isChunked=false;
let noBody=false;
let decodedChunkedBody=null;
let headerPrefix=null;
for await(const b64 of conn){
guard.check();
const chunk=fromBase64(b64);
if(!chunk.length)continue;
total+=chunk.length;
if(total>MAX_DAV_RESPONSE_BYTES+65536){
throw new Error('phone HTTP response exceeds maximum allowed size');
}
recv.push(chunk);
if(sep<0){
const raw=concatBytes(recv);
recv.length=0;
recv.push(raw);
sep=indexOfBytes(raw,CRLF2);
if(sep<0)continue;
headerPrefix=raw;
const headText=utf8Decode(raw.subarray(0,sep));
const respLines=headText.split('\r\n');
const statusMatch=/^HTTP\/\d+\.\d+\s+(\d{3})/.exec(respLines[0]||'');
if(!statusMatch)throw new Error('invalid HTTP status line from phone server');
status=parseInt(statusMatch[1],10);
respHeaders={};
for(let i=1;i<respLines.length;i++){
const idx=respLines[i].indexOf(':');
if(idx>0){
respHeaders[respLines[i].slice(0,idx).trim().toLowerCase()]=respLines[i].slice(idx+1).trim();
}
}
const te=(respHeaders['transfer-encoding']||'').toLowerCase();
isChunked=te.includes('chunked');
if(respHeaders['content-length']!==undefined){
const n=parseInt(respHeaders['content-length'],10);
if(Number.isFinite(n)&&n>=0)contentLength=n;
}
noBody=method==='HEAD'||status===204||status===304||(status>=100&&status<200);
const initialBody=raw.subarray(sep+4);
recv.length=0;
if(initialBody.length)recv.push(initialBody);
total=initialBody.length;
}
if(noBody)break;
if(contentLength>=0){
if(total>=contentLength)break;
}else if(isChunked){
if(chunk.indexOf(10)>=0){
const mergedBody=concatBytes(recv);
recv.length=0;
recv.push(mergedBody);
const done=tryDecodeChunkedComplete(mergedBody);
if(done!==null){
decodedChunkedBody=done;
break;
}
}
}
}
if(sep<0||!respHeaders||!headerPrefix){
throw new Error('incomplete HTTP response from phone server');
}
let respBody;
if(noBody){
respBody=EMPTY_BYTES;
}else if(decodedChunkedBody!==null){
respBody=decodedChunkedBody;
}else{
respBody=concatBytes(recv);
if(isChunked){
respBody=decodeChunkedBody(respBody);
}else if(contentLength>=0&&respBody.length>contentLength){
respBody=respBody.subarray(0,contentLength);
}
}
return{status,headers:respHeaders,body:respBody};
}finally{
if(signal)signal.removeEventListener('abort',onAbort);
await conn.close().catch(()=>{});
}
}
async function invokePhoneCommandHttp(name,{args=[],stdinBytes=EMPTY_BYTES,cwd='/',token,apiBase='http://127.0.0.1:7080',guard}){
if(!token)throw new Error('missing phone command token');
assertNoCRLF(token,'phone command token');
if(!name||/[\/\r\n\0]/.test(name))throw new Error(`invalid phone command name: ${name}`);
let hostHeader='127.0.0.1:7080';
let basePath='';
try{
const u=new URL(apiBase||'http://127.0.0.1:7080');
hostHeader=u.host||hostHeader;
basePath=u.pathname.replace(/\/+$/,'');
}catch{}
const target=`${basePath}/v1/commands/${encodeURIComponent(name)}`;
const authHeader=`Bearer ${token}`;
const jsonPayload=JSON.stringify({
args:Array.isArray(args)?args.map(String):[],
cwd:String(cwd||'/'),
stdinBase64:stdinBytes&&stdinBytes.length?toBase64(stdinBytes):'',
});
let res=await phoneHttpRequest('POST',target,{
hostHeader,
headers:{
Authorization:authHeader,
'Content-Type':'application/json',
Accept:'application/json',
},
body:utf8Encode(jsonPayload),
guard,
});
if(res.status===415||res.status===400){
const formParts=[`cwd=${encodeURIComponent(String(cwd||'/'))}`];
for(const a of(args||[]))formParts.push(`arg=${encodeURIComponent(String(a))}`);
if(stdinBytes&&stdinBytes.length)formParts.push(`stdin=${encodeURIComponent(utf8Decode(stdinBytes))}`);
res=await phoneHttpRequest('POST',target,{
hostHeader,
headers:{
Authorization:authHeader,
'Content-Type':'application/x-www-form-urlencoded',
},
body:utf8Encode(formParts.join('&')),
guard,
});
}
const ct=(res.headers['content-type']||'').toLowerCase();
const bodyText=utf8Decode(res.body);
const looksJson=ct.includes('application/json')||bodyText.trimStart().startsWith('{');
if(looksJson){
let data=null;
try{data=JSON.parse(bodyText);}catch{}
if(data&&typeof data==='object'){
const errMsg=data.error??data.Error;
if(res.status!==200){
const e=new Error(errMsg||`HTTP ${res.status}`);
e.httpStatus=res.status;
e.httpCt=ct;
throw e;
}
const enc=String(data.encoding??data.Encoding??'').toLowerCase();
const rawOut=data.stdout??data.Stdout??'';
const rawErr=data.stderr??data.Stderr??'';
const rawExit=data.exit??data.Exit;
const stdout=enc==='base64'?fromBase64(rawOut):utf8Encode(String(rawOut));
const stderr=enc==='base64'?fromBase64(rawErr):utf8Encode(String(rawErr));
return{exit:Number.isFinite(Number(rawExit))?Number(rawExit):0,stdout,stderr};
}
}
if(res.status!==200){
const detail=bodyText.trim().slice(0,200)||`HTTP ${res.status}`;
const e=new Error(detail);
e.httpStatus=res.status;
e.httpCt=ct;
throw e;
}
const exitHdr=res.headers['x-minis-exit'];
const errHdr=res.headers['x-minis-stderr'];
const stderr=errHdr?fromBase64(errHdr):EMPTY_BYTES;
const exit=exitHdr!==undefined?(parseInt(exitHdr,10)||0):0;
return{exit,stdout:res.body,stderr};
}
class WebDAVClient{
constructor(token,guard){
if(!token)throw new Error('missing phone files token');
assertNoCRLF(token,'WebDAV token');
this._authHeader='Basic '+toBase64(utf8Encode('minis:'+token));
this._guard=guard;
}
async _request(method,relPath,{headers={},body=null}={}){
const target=encodeDavPath(relPath);
return await phoneHttpRequest(method,target,{
headers:Object.assign({Authorization:this._authHeader},headers),
body,
guard:this._guard,
});
}
async stat(relPath){
const res=await this._request('PROPFIND',relPath,{headers:{Depth:'0'}});
if(res.status===404)return null;
if(res.status===403||res.status===401){
throw new VfsError('EACCES','/var/minis/'+relPath.replace(/^\/+/,''),'Permission denied');
}
if(res.status!==207&&res.status!==200){
throw new VfsError('EIO','/var/minis/'+relPath.replace(/^\/+/,''),`WebDAV PROPFIND HTTP ${res.status}`);
}
const items=parsePropfindXml(utf8Decode(res.body));
if(!items.length)return null;
const item=items[0];
return{isDir:item.isDir,size:item.size,mtimeMs:item.mtimeMs};
}
async readdir(relPath){
const res=await this._request('PROPFIND',relPath,{headers:{Depth:'1'}});
if(res.status===404)throw new VfsError('ENOENT','/var/minis'+relPath,'No such file or directory');
if(res.status===403||res.status===401)throw new VfsError('EACCES','/var/minis'+relPath,'Permission denied');
if(res.status!==207)throw new VfsError('EIO','/var/minis'+relPath,`WebDAV PROPFIND HTTP ${res.status}`);
const items=parsePropfindXml(utf8Decode(res.body));
const normSelf=relPath.length>1?relPath.replace(/\/+$/,''):'/';
const prefix=normSelf==='/'?'/':normSelf+'/';
const out=[];
for(const item of items){
if(item.path===normSelf)continue;
if(!item.path.startsWith(prefix))continue;
const name=item.path.slice(prefix.length);
if(!name||name.includes('/'))continue;
out.push({name,isDir:item.isDir,size:item.size,mtimeMs:item.mtimeMs});
}
return out;
}
async readFile(relPath){
const res=await this._request('GET',relPath);
if(res.status===404)throw new VfsError('ENOENT','/var/minis'+relPath,'No such file or directory');
if(res.status===405)throw new VfsError('EISDIR','/var/minis'+relPath,'Is a directory');
if(res.status===403||res.status===401)throw new VfsError('EACCES','/var/minis'+relPath,'Permission denied');
if(res.status<200||res.status>=300)throw new VfsError('EIO','/var/minis'+relPath,`WebDAV GET HTTP ${res.status}`);
return res.body;
}
async writeFile(relPath,bytes){
const res=await this._request('PUT',relPath,{
headers:{'Content-Type':'application/octet-stream'},
body:bytes,
});
if(res.status===403||res.status===401)throw new VfsError('EROFS','/var/minis'+relPath,'Read-only file system or permission denied');
if(res.status===405)throw new VfsError('EISDIR','/var/minis'+relPath,'Is a directory');
if(res.status===409)throw new VfsError('ENOENT','/var/minis'+relPath,'Parent directory does not exist');
if(res.status<200||res.status>=300)throw new VfsError('EIO','/var/minis'+relPath,`WebDAV PUT HTTP ${res.status}`);
}
async mkdir(relPath){
const res=await this._request('MKCOL',relPath);
if(res.status===201||res.status===200||res.status===204)return;
if(res.status===405)throw new VfsError('EEXIST','/var/minis'+relPath,'File exists');
if(res.status===409)throw new VfsError('ENOENT','/var/minis'+relPath,'Parent directory does not exist');
if(res.status===403||res.status===401)throw new VfsError('EROFS','/var/minis'+relPath,'Read-only file system or permission denied');
throw new VfsError('EIO','/var/minis'+relPath,`WebDAV MKCOL HTTP ${res.status}`);
}
async delete(relPath){
const res=await this._request('DELETE',relPath);
if(res.status===404)throw new VfsError('ENOENT','/var/minis'+relPath,'No such file or directory');
if(res.status===403||res.status===401)throw new VfsError('EROFS','/var/minis'+relPath,'Read-only file system or permission denied');
if(res.status<200||res.status>=300)throw new VfsError('EIO','/var/minis'+relPath,`WebDAV DELETE HTTP ${res.status}`);
}
async move(srcRel,dstRel){
const dest=encodeDavPath(dstRel);
const res=await this._request('MOVE',srcRel,{headers:{Destination:dest,Overwrite:'T'}});
if(res.status===404)throw new VfsError('ENOENT','/var/minis'+srcRel,'No such file or directory');
if(res.status===403||res.status===401)throw new VfsError('EROFS','/var/minis'+dstRel,'Read-only file system or permission denied');
if(res.status===409)throw new VfsError('ENOENT','/var/minis'+dstRel,'Parent directory does not exist');
if(res.status<200||res.status>=300)throw new VfsError('EIO','/var/minis'+srcRel,`WebDAV MOVE HTTP ${res.status}`);
}
async copy(srcRel,dstRel){
const dest=encodeDavPath(dstRel);
const res=await this._request('COPY',srcRel,{headers:{Destination:dest,Overwrite:'T'}});
if(res.status===404)throw new VfsError('ENOENT','/var/minis'+srcRel,'No such file or directory');
if(res.status===403||res.status===401)throw new VfsError('EROFS','/var/minis'+dstRel,'Read-only file system or permission denied');
if(res.status===409)throw new VfsError('ENOENT','/var/minis'+dstRel,'Parent directory does not exist');
if(res.status<200||res.status>=300)throw new VfsError('EIO','/var/minis'+srcRel,`WebDAV COPY HTTP ${res.status}`);
}
}

// ==== src/runtime/vfs.js ====
const MAX_MEMFS_FILES=4096;
function normalizePath(p,cwd='/',home='/root'){
let raw=String(p||'');
if(!raw)return normalizePath(cwd,'/',home);
if(raw==='~')raw=home;
else if(raw.startsWith('~/'))raw=home+raw.slice(1);
if(!raw.startsWith('/')){
raw=(cwd.endsWith('/')?cwd:cwd+'/')+raw;
}
const parts=raw.split('/');
const stack=[];
for(let i=0;i<parts.length;i++){
const seg=parts[i];
if(!seg||seg==='.')continue;
if(seg==='..'){
if(stack.length)stack.pop();
}else{
stack.push(seg);
}
}
return'/'+stack.join('/');
}
function dirnamePath(p){
const norm=normalizePath(p);
if(norm==='/')return'/';
const idx=norm.lastIndexOf('/');
return idx<=0?'/':norm.slice(0,idx);
}
function basenamePath(p,suffix){
let norm=String(p||'').replace(/\/+$/,'');
if(!norm)return'/';
const idx=norm.lastIndexOf('/');
let base=idx>=0?norm.slice(idx+1):norm;
if(suffix&&base.endsWith(suffix)&&base.length>suffix.length){
base=base.slice(0,-suffix.length);
}
return base;
}
function globToRegExp(pattern){
let re='^';
let i=0;
while(i<pattern.length){
const c=pattern[i++];
if(c==='*'){
re+='[^/]*';
}else if(c==='?'){
re+='[^/]';
}else if(c==='['){
let j=i;
let cls='';
if(j<pattern.length&&(pattern[j]==='!'||pattern[j]==='^')){
cls+='^';
j++;
}
if(j<pattern.length&&pattern[j]===']'){
cls+='\\]';
j++;
}
while(j<pattern.length&&pattern[j]!==']'){
const ch=pattern[j++];
if(ch==='\\')cls+='\\\\';
else cls+=ch;
}
if(j<pattern.length&&pattern[j]===']'){
re+='['+cls+']';
i=j+1;
}else{
re+='\\[';
}
}else if(c==='\\'&&i<pattern.length){
re+='\\'+pattern[i++].replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
}else{
re+=c.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
}
}
re+='$';
return new RegExp(re);
}
class MemFS{
constructor(maxBytes=32*1024*1024){
this.maxBytes=Math.max(1024*1024,Math.min(128*1024*1024,maxBytes));
this.usedBytes=0;
this.nodes=new Map();
const now=host.now();
for(const d of['/','/tmp','/root','/var','/dev']){
this.nodes.set(d,{isDir:true,mtimeMs:now,size:0});
}
}
stat(p){
const n=this.nodes.get(p);
return n?{isDir:n.isDir,size:n.isDir?0:n.data.length,mtimeMs:n.mtimeMs}:null;
}
readdir(p){
const n=this.nodes.get(p);
if(!n)throw new VfsError('ENOENT',p,'No such file or directory');
if(!n.isDir)throw new VfsError('ENOTDIR',p,'Not a directory');
const prefix=p==='/'?'/':p+'/';
const out=[];
for(const[k,v]of this.nodes.entries()){
if(k===p||!k.startsWith(prefix))continue;
const rest=k.slice(prefix.length);
if(!rest||rest.includes('/'))continue;
out.push({name:rest,isDir:v.isDir,size:v.isDir?0:v.data.length,mtimeMs:v.mtimeMs});
}
return out;
}
readFile(p){
const n=this.nodes.get(p);
if(!n)throw new VfsError('ENOENT',p,'No such file or directory');
if(n.isDir)throw new VfsError('EISDIR',p,'Is a directory');
return new Uint8Array(n.data);
}
writeFile(p,bytes){
const b=toBytes(bytes);
const parent=dirnamePath(p);
const pn=this.nodes.get(parent);
if(!pn)throw new VfsError('ENOENT',p,'No such file or directory');
if(!pn.isDir)throw new VfsError('ENOTDIR',parent,'Not a directory');
const existing=this.nodes.get(p);
if(existing&&existing.isDir)throw new VfsError('EISDIR',p,'Is a directory');
if(!existing&&this.nodes.size>=MAX_MEMFS_FILES){
throw new VfsError('ENOSPC',p,'In-memory file count limit reached');
}
const prevSize=existing?existing.data.length:0;
const nextUsed=this.usedBytes-prevSize+b.length;
if(nextUsed>this.maxBytes){
throw new VfsError('ENOSPC',p,`No space left on in-memory FS (limit ${Math.round(this.maxBytes/1048576)} MB)`);
}
this.usedBytes=nextUsed;
this.nodes.set(p,{isDir:false,data:new Uint8Array(b),mtimeMs:host.now(),size:b.length});
}
mkdir(p){
if(this.nodes.has(p))throw new VfsError('EEXIST',p,'File exists');
const parent=dirnamePath(p);
const pn=this.nodes.get(parent);
if(!pn)throw new VfsError('ENOENT',p,'No such file or directory');
if(!pn.isDir)throw new VfsError('ENOTDIR',parent,'Not a directory');
if(this.nodes.size>=MAX_MEMFS_FILES){
throw new VfsError('ENOSPC',p,'In-memory file count limit reached');
}
this.nodes.set(p,{isDir:true,mtimeMs:host.now(),size:0});
}
unlink(p,{recursive=false}={}){
const n=this.nodes.get(p);
if(!n)throw new VfsError('ENOENT',p,'No such file or directory');
if(p==='/'||p==='/tmp'||p==='/root'||p==='/var'||p==='/dev'){
throw new VfsError('EBUSY',p,'Cannot remove system mount directory');
}
if(n.isDir){
const prefix=p+'/';
const children=[];
for(const k of this.nodes.keys()){
if(k.startsWith(prefix))children.push(k);
}
if(children.length&&!recursive){
throw new VfsError('ENOTEMPTY',p,'Directory not empty');
}
for(const ck of children){
const cn=this.nodes.get(ck);
if(cn&&!cn.isDir)this.usedBytes-=cn.data.length;
this.nodes.delete(ck);
}
}else{
this.usedBytes-=n.data.length;
}
this.nodes.delete(p);
}
}
class VFS{
constructor({memfs,filesInfo,remoteFs=null,guard}){
this.memfs=memfs;
this.remoteFs=remoteFs;
this.guard=guard;
this.filesAllowed=Boolean(filesInfo&&filesInfo.allowed&&filesInfo.token);
this.readOnlyRoots=(filesInfo&&Array.isArray(filesInfo.readOnly)?filesInfo.readOnly:[])
.map(r=>String(r).replace(/^\/+|\/+$/g,''))
.filter(Boolean);
this.dav=this.filesAllowed?new WebDAVClient(filesInfo.token,guard):null;
this._statCache=new Map();
this._dirCache=new Map();
}
_inPhoneMount(norm){
return norm==='/var/minis'||norm.startsWith('/var/minis/');
}
_inRemoteMount(norm){
return Boolean(this.remoteFs)&&(norm==='/remote'||norm.startsWith('/remote/'));
}
_toDavRel(norm){
if(norm==='/var/minis')return'/';
return norm.slice('/var/minis'.length);
}
_toRemoteRel(norm){
if(norm==='/remote')return'/';
return norm.slice('/remote'.length);
}
isReadOnlyPath(norm){
if(this._inRemoteMount(norm))return Boolean(this.remoteFs.readOnly);
if(!this._inPhoneMount(norm))return false;
const rel=this._toDavRel(norm).replace(/^\/+/,'');
if(!rel)return false;
for(const ro of this.readOnlyRoots){
if(rel===ro||rel.startsWith(ro+'/'))return true;
}
return false;
}
_assertWritable(norm){
if(this.isReadOnlyPath(norm)){
throw new VfsError('EROFS',norm,'Read-only file system');
}
}
_invalidateCache(norm){
this._statCache.delete(norm);
this._dirCache.delete(norm);
this._dirCache.delete(dirnamePath(norm));
const prefix=norm==='/'?'/':norm+'/';
for(const k of this._statCache.keys()){
if(k.startsWith(prefix))this._statCache.delete(k);
}
for(const k of this._dirCache.keys()){
if(k.startsWith(prefix))this._dirCache.delete(k);
}
}
async stat(p,cwd='/',home='/root'){
const norm=normalizePath(p,cwd,home);
if(norm==='/dev/null'||norm==='/dev/zero'||norm==='/dev/stdin'||norm==='/dev/stdout'||norm==='/dev/stderr'){
return{isDir:false,size:0,mtimeMs:host.now(),isDevice:true};
}
if(this._inRemoteMount(norm)){
return await this.remoteFs.stat(this._toRemoteRel(norm));
}
if(this._inPhoneMount(norm)){
if(!this.dav)return norm==='/var/minis'?{isDir:true,size:0,mtimeMs:0}:null;
if(this._statCache.has(norm))return this._statCache.get(norm);
const st=await this.dav.stat(this._toDavRel(norm));
this._statCache.set(norm,st);
return st;
}
return this.memfs.stat(norm);
}
async readdir(p,cwd='/',home='/root'){
const norm=normalizePath(p,cwd,home);
if(this._inRemoteMount(norm)){
return await this.remoteFs.readdir(this._toRemoteRel(norm));
}
if(this._inPhoneMount(norm)){
if(!this.dav){
if(norm==='/var/minis')return[];
throw new VfsError('EACCES',norm,'Phone files are not available for this command');
}
if(this._dirCache.has(norm))return this._dirCache.get(norm).slice();
const entries=await this.dav.readdir(this._toDavRel(norm));
this._dirCache.set(norm,entries);
const base=norm==='/var/minis'?'/var/minis':norm;
for(const e of entries){
this._statCache.set(base+'/'+e.name,{isDir:e.isDir,size:e.size,mtimeMs:e.mtimeMs});
}
return entries.slice();
}
const entries=this.memfs.readdir(norm);
if(norm==='/var'&&!entries.some(e=>e.name==='minis')){
entries.push({name:'minis',isDir:true,size:0,mtimeMs:0});
}
if(norm==='/'&&this.remoteFs&&this.remoteFs.configured&&!entries.some(e=>e.name==='remote')){
entries.push({name:'remote',isDir:true,size:0,mtimeMs:0});
}
return entries;
}
async readFile(p,cwd='/',home='/root'){
const norm=normalizePath(p,cwd,home);
if(norm==='/dev/null')return EMPTY_BYTES;
if(norm==='/dev/zero')return new Uint8Array(4096);
if(this._inRemoteMount(norm)){
return await this.remoteFs.readFile(this._toRemoteRel(norm));
}
if(this._inPhoneMount(norm)){
if(!this.dav)throw new VfsError('EACCES',norm,'Phone files are not available for this command');
return await this.dav.readFile(this._toDavRel(norm));
}
return this.memfs.readFile(norm);
}
async writeFile(p,bytes,{append=false,cwd='/',home='/root'}={}){
const norm=normalizePath(p,cwd,home);
if(norm==='/dev/null')return;
if(norm==='/dev/zero')throw new VfsError('EACCES',norm,'Permission denied');
const data=toBytes(bytes);
if(this._inRemoteMount(norm)){
await this.remoteFs.writeFile(this._toRemoteRel(norm),data,{append});
return;
}
if(this._inPhoneMount(norm)){
if(!this.dav)throw new VfsError('EACCES',norm,'Phone files are not available for this command');
this._assertWritable(norm);
let payload=data;
if(append){
try{
const prev=await this.dav.readFile(this._toDavRel(norm));
const merged=new Uint8Array(prev.length+data.length);
merged.set(prev,0);
merged.set(data,prev.length);
payload=merged;
}catch(e){
if(e.code!=='ENOENT')throw e;
}
}
await this.dav.writeFile(this._toDavRel(norm),payload);
this._invalidateCache(norm);
return;
}
let payload=data;
if(append){
const st=this.memfs.stat(norm);
if(st&&!st.isDir){
const prev=this.memfs.readFile(norm);
const merged=new Uint8Array(prev.length+data.length);
merged.set(prev,0);
merged.set(data,prev.length);
payload=merged;
}
}
this.memfs.writeFile(norm,payload);
}
async mkdir(p,{recursive=false,cwd='/',home='/root'}={}){
const norm=normalizePath(p,cwd,home);
if(norm==='/'||norm==='/var/minis'||(this.remoteFs&&norm==='/remote')){
if(recursive)return;
throw new VfsError('EEXIST',norm,'File exists');
}
if(this._inRemoteMount(norm)){
await this.remoteFs.mkdir(this._toRemoteRel(norm),{recursive});
return;
}
if(recursive){
const parts=norm.split('/').filter(Boolean);
let cur='';
for(const seg of parts){
cur+='/'+seg;
const st=await this.stat(cur);
if(st){
if(!st.isDir)throw new VfsError('EEXIST',cur,'File exists and is not a directory');
continue;
}
await this.mkdir(cur,{recursive:false});
}
return;
}
if(this._inPhoneMount(norm)){
if(!this.dav)throw new VfsError('EACCES',norm,'Phone files are not available for this command');
this._assertWritable(norm);
await this.dav.mkdir(this._toDavRel(norm));
this._invalidateCache(norm);
return;
}
this.memfs.mkdir(norm);
}
async remove(p,{recursive=false,force=false,cwd='/',home='/root'}={}){
const norm=normalizePath(p,cwd,home);
if(norm==='/'||norm==='/var/minis'||(this.remoteFs&&norm==='/remote')){
throw new VfsError('EBUSY',norm,'Cannot remove mount root');
}
if(this._inRemoteMount(norm)){
await this.remoteFs.remove(this._toRemoteRel(norm),{recursive,force});
return;
}
const st=await this.stat(norm);
if(!st){
if(force)return;
throw new VfsError('ENOENT',norm,'No such file or directory');
}
if(st.isDir&&!recursive){
throw new VfsError('EISDIR',norm,'Is a directory');
}
if(this._inPhoneMount(norm)){
if(!this.dav)throw new VfsError('EACCES',norm,'Phone files are not available for this command');
this._assertWritable(norm);
await this.dav.delete(this._toDavRel(norm));
this._invalidateCache(norm);
return;
}
this.memfs.unlink(norm,{recursive});
}
async copy(src,dst,{recursive=false,cwd='/',home='/root',_depth=0}={}){
if(_depth>64){
throw new VfsError('ELOOP',dst,'Maximum copy recursion depth exceeded');
}
const srcNorm=normalizePath(src,cwd,home);
const dstNorm=normalizePath(dst,cwd,home);
if(srcNorm===dstNorm)return;
if(dstNorm.startsWith(srcNorm+'/')){
throw new VfsError('EINVAL',dstNorm,`Cannot copy directory '${srcNorm}' into itself`);
}
if(this._inRemoteMount(srcNorm)&&this._inRemoteMount(dstNorm)){
await this.remoteFs.copy(this._toRemoteRel(srcNorm),this._toRemoteRel(dstNorm),{recursive});
return;
}
const st=await this.stat(srcNorm);
if(!st)throw new VfsError('ENOENT',srcNorm,'No such file or directory');
if(st.isDir&&!recursive)throw new VfsError('EISDIR',srcNorm,'Is a directory (omitting directory)');
if(this._inPhoneMount(dstNorm)||this._inRemoteMount(dstNorm))this._assertWritable(dstNorm);
if(st.isDir){
const dstSt=await this.stat(dstNorm);
if(!dstSt)await this.mkdir(dstNorm,{recursive:true});
const entries=await this.readdir(srcNorm);
for(const e of entries){
await this.guard.tick();
await this.copy(srcNorm+'/'+e.name,dstNorm+'/'+e.name,{recursive:true,_depth:_depth+1});
}
return;
}
const fileSize=Number(st.size)||0;
if(fileSize>0){
if(this._inRemoteMount(dstNorm)&&this.remoteFs&&this.remoteFs.maxFileBytes&&fileSize>this.remoteFs.maxFileBytes){
throw new VfsError('EFBIG',dstNorm,`Write exceeds ${Math.round(this.remoteFs.maxFileBytes/1048576)} MB limit`);
}
if(!this._inPhoneMount(dstNorm)&&!this._inRemoteMount(dstNorm)&&!dstNorm.startsWith('/dev/')){
const existingDst=this.memfs.stat(dstNorm);
const prevSize=existingDst&&!existingDst.isDir?existingDst.size:0;
if(this.memfs.usedBytes-prevSize+fileSize>this.memfs.maxBytes){
throw new VfsError('ENOSPC',dstNorm,`No space left on in-memory FS (limit ${Math.round(this.memfs.maxBytes/1048576)} MB)`);
}
}
}
if(this._inPhoneMount(srcNorm)&&this._inPhoneMount(dstNorm)&&this.dav){
await this.dav.copy(this._toDavRel(srcNorm),this._toDavRel(dstNorm));
this._invalidateCache(dstNorm);
return;
}
const data=await this.readFile(srcNorm);
await this.writeFile(dstNorm,data);
}
async rename(src,dst,{cwd='/',home='/root'}={}){
const srcNorm=normalizePath(src,cwd,home);
const dstNorm=normalizePath(dst,cwd,home);
if(srcNorm===dstNorm)return;
if(dstNorm.startsWith(srcNorm+'/')){
throw new VfsError('EINVAL',dstNorm,`Cannot move directory '${srcNorm}' into itself`);
}
if(this._inRemoteMount(srcNorm)&&this._inRemoteMount(dstNorm)){
await this.remoteFs.rename(this._toRemoteRel(srcNorm),this._toRemoteRel(dstNorm));
return;
}
const st=await this.stat(srcNorm);
if(!st)throw new VfsError('ENOENT',srcNorm,'No such file or directory');
if(this._inPhoneMount(srcNorm)||this._inRemoteMount(srcNorm))this._assertWritable(srcNorm);
if(this._inPhoneMount(dstNorm)||this._inRemoteMount(dstNorm))this._assertWritable(dstNorm);
if(this._inPhoneMount(srcNorm)&&this._inPhoneMount(dstNorm)&&this.dav){
await this.dav.move(this._toDavRel(srcNorm),this._toDavRel(dstNorm));
this._invalidateCache(srcNorm);
this._invalidateCache(dstNorm);
return;
}
await this.copy(srcNorm,dstNorm,{recursive:true});
const verified=await this.stat(dstNorm);
if(!verified){
throw new VfsError('EIO',dstNorm,'Cross-mount move verification failed; source preserved');
}
await this.remove(srcNorm,{recursive:true,force:true});
}
async expandGlob(pattern,cwd='/',home='/root'){
if(!/[*?[]/.test(pattern))return[pattern];
const isAbs=pattern.startsWith('/');
const hasTilde=pattern==='~'||pattern.startsWith('~/');
const expanded=hasTilde?(home+pattern.slice(1)):pattern;
const segments=expanded.split('/').filter((s,idx)=>s!==''||idx===0);
let current=isAbs||hasTilde?[{path:'/',disp:'/'}]:[{path:normalizePath(cwd,'/',home),disp:''}];
const startIdx=(isAbs||hasTilde)?1:0;
for(let i=startIdx;i<segments.length;i++){
const seg=segments[i];
if(!seg)continue;
const next=[];
const hasMeta=/[*?[]/.test(seg);
const re=hasMeta?globToRegExp(seg):null;
const matchDot=seg.startsWith('.');
for(const cur of current){
await this.guard.tick();
if(!hasMeta){
const full=cur.path==='/'?'/'+seg:cur.path+'/'+seg;
const st=await this.stat(full);
if(st){
const disp=cur.disp===''?seg:(cur.disp==='/'?'/'+seg:cur.disp+'/'+seg);
next.push({path:full,disp});
}
}else{
let entries;
try{entries=await this.readdir(cur.path);}catch{continue;}
entries.sort((a,b)=>a.name.localeCompare(b.name));
for(const e of entries){
if(e.name.startsWith('.')&&!matchDot)continue;
if(!re.test(e.name))continue;
const full=cur.path==='/'?'/'+e.name:cur.path+'/'+e.name;
const disp=cur.disp===''?e.name:(cur.disp==='/'?'/'+e.name:cur.disp+'/'+e.name);
next.push({path:full,disp});
}
}
}
current=next;
if(!current.length)return[pattern];
}
return current.length?current.map(c=>c.disp):[pattern];
}
}

// ==== src/shell/lexer.js ====
class ShellSyntaxError extends Error{
constructor(message){
super(`syntax error: ${message}`);
this.name='ShellSyntaxError';
}
}
function tokenize(input){
const src=String(input||'').replace(/\r\n/g,'\n');
const len=src.length;
const tokens=[];
const pendingHeredocs=[];
let i=0;
function consumeHeredocs(){
while(pendingHeredocs.length){
const hd=pendingHeredocs.shift();
let body='';
let found=false;
while(i<len){
let lineEnd=src.indexOf('\n',i);
if(lineEnd<0)lineEnd=len;
let line=src.slice(i,lineEnd);
i=lineEnd<len?lineEnd+1:len;
const cmp=hd.stripTabs?line.replace(/^\t+/,''):line;
if(cmp===hd.delim){
found=true;
break;
}
body+=(hd.stripTabs?cmp:line)+'\n';
}
if(!found&&body.length===0&&i>=len){
throw new ShellSyntaxError(`unterminated heredoc delimited by '${hd.delim}'`);
}
hd.token.heredoc={body,quoted:hd.quoted};
}
}
function scanBalanced(openCh,closeCh){
let out=openCh;
let depth=1;
i++;
while(i<len&&depth>0){
const c=src[i];
if(c==='\\'&&i+1<len){
out+=c+src[i+1];
i+=2;
}else if(c==="'"){
out+=c;
i++;
while(i<len&&src[i]!=="'")out+=src[i++];
if(i>=len)throw new ShellSyntaxError("unterminated single quote");
out+=src[i++];
}else if(c==='"'){
out+=scanDoubleQuoted();
}else if(c===openCh){
depth++;
out+=c;
i++;
}else if(c===closeCh){
depth--;
out+=c;
i++;
}else if(c==='$'&&src[i+1]==='('){
out+='$';
i++;
out+=scanBalanced('(',')');
}else if(c==='$'&&src[i+1]==='{'){
out+='$';
i++;
out+=scanBalanced('{','}');
}else{
out+=c;
i++;
}
}
if(depth!==0)throw new ShellSyntaxError(`unterminated '${openCh}'`);
return out;
}
function scanDoubleQuoted(){
let out='"';
i++;
while(i<len){
const c=src[i];
if(c==='\\'&&i+1<len){
if(src[i+1]==='\n'){i+=2;continue;}
out+=c+src[i+1];
i+=2;
}else if(c==='"'){
out+='"';
i++;
return out;
}else if(c==='$'&&src[i+1]==='('){
out+='$';
i++;
out+=scanBalanced('(',')');
}else if(c==='$'&&src[i+1]==='{'){
out+='$';
i++;
out+=scanBalanced('{','}');
}else if(c==='`'){
out+=scanBacktick();
}else{
out+=c;
i++;
}
}
throw new ShellSyntaxError('unterminated double quote');
}
function scanBacktick(){
let out='`';
i++;
while(i<len){
const c=src[i];
if(c==='\\'&&i+1<len){
out+=c+src[i+1];
i+=2;
}else if(c==='`'){
out+='`';
i++;
return out;
}else{
out+=c;
i++;
}
}
throw new ShellSyntaxError('unterminated backtick');
}
function scanWord(){
let word='';
while(i<len){
const c=src[i];
if(c===' '||c==='\t'||c==='\n'||c==='|'||c==='&'||c===';'||c==='('||c===')'||c==='<'||c==='>'){
break;
}
if(c==='\\'){
if(i+1<len&&src[i+1]==='\n'){
i+=2;
continue;
}
if(i+1<len){
word+='\\'+src[i+1];
i+=2;
}else{
word+='\\';
i++;
}
}else if(c==="'"){
word+="'";
i++;
while(i<len&&src[i]!=="'")word+=src[i++];
if(i>=len)throw new ShellSyntaxError('unterminated single quote');
word+="'";
i++;
}else if(c==='"'){
word+=scanDoubleQuoted();
}else if(c==='$'&&src[i+1]==="'"){
word+="$'";
i+=2;
while(i<len&&src[i]!=="'"){
if(src[i]==='\\'&&i+1<len){
word+=src[i]+src[i+1];
i+=2;
}else{
word+=src[i++];
}
}
if(i>=len)throw new ShellSyntaxError("unterminated $'...' quote");
word+="'";
i++;
}else if(c==='$'&&src[i+1]==='('){
word+='$';
i++;
word+=scanBalanced('(',')');
}else if(c==='$'&&src[i+1]==='{'){
word+='$';
i++;
word+=scanBalanced('{','}');
}else if(c==='`'){
word+=scanBacktick();
}else{
word+=c;
i++;
}
}
return word;
}
while(i<len){
const c=src[i];
if(c===' '||c==='\t'){
i++;
continue;
}
if(c==='\\'&&src[i+1]==='\n'){
i+=2;
continue;
}
if(c==='#'){
while(i<len&&src[i]!=='\n')i++;
continue;
}
if(c==='\n'){
i++;
tokens.push({type:'NEWLINE',value:'\n'});
if(pendingHeredocs.length)consumeHeredocs();
continue;
}
const two=src.slice(i,i+2);
const three=src.slice(i,i+3);
if(three==='<<<'||three==='<<-'){
tokens.push({type:'OP',value:three});
i+=3;
if(three==='<<-'){
while(i<len&&(src[i]===' '||src[i]==='\t'))i++;
const rawDelim=scanWord();
if(!rawDelim)throw new ShellSyntaxError('missing heredoc delimiter');
const quoted=/['"\\]/.test(rawDelim);
const delim=rawDelim.replace(/\\(.)/g,'$1').replace(/['"]/g,'');
const tok={type:'WORD',value:rawDelim};
tokens.push(tok);
pendingHeredocs.push({token:tok,delim,quoted,stripTabs:true});
}
continue;
}
if(two==='&&'||two==='||'||two===';;'||two==='>>'||two==='<<'||two==='>&'||two==='<&'||two==='&>'||two==='&>>'){
tokens.push({type:'OP',value:two});
i+=2;
if(two==='<<'){
while(i<len&&(src[i]===' '||src[i]==='\t'))i++;
const rawDelim=scanWord();
if(!rawDelim)throw new ShellSyntaxError('missing heredoc delimiter');
const quoted=/['"\\]/.test(rawDelim);
const delim=rawDelim.replace(/\\(.)/g,'$1').replace(/['"]/g,'');
const tok={type:'WORD',value:rawDelim};
tokens.push(tok);
pendingHeredocs.push({token:tok,delim,quoted,stripTabs:false});
}
continue;
}
if(c==='|'||c==='&'||c===';'||c==='('||c===')'||c==='<'||c==='>'){
tokens.push({type:'OP',value:c});
i++;
continue;
}
if(c>='0'&&c<='9'){
let j=i;
while(j<len&&src[j]>='0'&&src[j]<='9')j++;
if(j<len&&(src[j]==='>'||src[j]==='<')){
tokens.push({type:'IO_NUMBER',value:src.slice(i,j)});
i=j;
continue;
}
}
const word=scanWord();
if(word.length){
tokens.push({type:'WORD',value:word});
}
}
if(pendingHeredocs.length){
consumeHeredocs();
}
tokens.push({type:'EOF',value:''});
return tokens;
}

// ==== src/shell/parser.js ====
const REDIR_OPS=new Set(['>','>>','<','<<','<<-','<<<','>&','<&','&>']);
const COMPOUND_STOPS=new Set(['then','elif','else','fi','do','done','esac','}']);
function isAssignmentWord(w){
return/^[A-Za-z_][A-Za-z0-9_]*=/.test(w);
}
function parseShell(input){
const tokens=tokenize(input);
let pos=0;
const peek=(off=0)=>tokens[Math.min(pos+off,tokens.length-1)];
const next=()=>tokens[pos++];
const skipNewlines=()=>{
while(peek().type==='NEWLINE')pos++;
};
const isWord=(val)=>peek().type==='WORD'&&peek().value===val;
const isOp=(val)=>peek().type==='OP'&&peek().value===val;
function expectWord(val){
skipNewlines();
if(!isWord(val)){
throw new ShellSyntaxError(`expected '${val}', got '${peek().value||peek().type}'`);
}
next();
}
function parseList(stopSet=null){
skipNewlines();
const items=[];
while(peek().type!=='EOF'){
if(stopSet&&((peek().type==='WORD'&&stopSet.has(peek().value))||(peek().type==='OP'&&stopSet.has(peek().value)))){
break;
}
if(isOp(')')||isOp(';;'))break;
const node=parseAndOr();
if(!node)break;
items.push(node);
if(isOp(';')||isOp('&')||peek().type==='NEWLINE'){
while(isOp(';')||isOp('&')||peek().type==='NEWLINE')pos++;
}else{
break;
}
}
if(items.length===0)return{type:'Empty'};
if(items.length===1)return items[0];
return{type:'List',items};
}
function parseAndOr(){
let left=parsePipeline();
if(!left)return null;
while(isOp('&&')||isOp('||')){
const op=next().value;
skipNewlines();
const right=parsePipeline();
if(!right)throw new ShellSyntaxError(`expected command after '${op}'`);
left={type:'AndOr',op,left,right};
}
return left;
}
function parsePipeline(){
let negated=false;
if(isWord('!')){
negated=true;
next();
}
const first=parseCommand();
if(!first){
if(negated)throw new ShellSyntaxError("expected command after '!'");
return null;
}
const commands=[first];
while(isOp('|')){
next();
skipNewlines();
const cmd=parseCommand();
if(!cmd)throw new ShellSyntaxError("expected command after '|'");
commands.push(cmd);
}
if(commands.length===1&&!negated)return first;
return{type:'Pipeline',negated,commands};
}
function parseRedirection(){
let fd=null;
if(peek().type==='IO_NUMBER'){
fd=parseInt(next().value,10);
}
if(peek().type!=='OP'||!REDIR_OPS.has(peek().value)){
if(fd!==null)throw new ShellSyntaxError('expected redirection operator after file descriptor');
return null;
}
const op=next().value;
if(peek().type!=='WORD'){
throw new ShellSyntaxError(`expected redirection target after '${op}'`);
}
const targetTok=next();
return{
fd,
op,
target:targetTok.value,
heredoc:targetTok.heredoc||null,
};
}
function parseTrailingRedirs(){
const redirs=[];
while(peek().type==='IO_NUMBER'||(peek().type==='OP'&&REDIR_OPS.has(peek().value))){
const r=parseRedirection();
if(r)redirs.push(r);
else break;
}
return redirs;
}
function parseCommand(){
if(peek().type==='EOF'||peek().type==='NEWLINE')return null;
if(isOp('('))return parseSubshell();
if(isWord('{'))return parseGroup();
if(isWord('if'))return parseIf();
if(isWord('for'))return parseFor();
if(isWord('while'))return parseLoop('while');
if(isWord('until'))return parseLoop('until');
if(isWord('case'))return parseCase();
if(isWord('function')&&peek(1).type==='WORD'){
next();
const name=next().value;
if(isOp('(')&&peek(1).type==='OP'&&peek(1).value===')'){
next();next();
}
skipNewlines();
const body=parseCommand();
if(!body)throw new ShellSyntaxError(`expected function body for '${name}'`);
return{type:'FuncDef',name,body};
}
if(peek().type==='WORD'&&peek(1).type==='OP'&&peek(1).value==='('&&peek(2).type==='OP'&&peek(2).value===')'){
const name=next().value;
next();next();
skipNewlines();
const body=parseCommand();
if(!body)throw new ShellSyntaxError(`expected function body for '${name}'`);
return{type:'FuncDef',name,body};
}
return parseSimpleCommand();
}
function parseSubshell(){
next();
const body=parseList(new Set([')']));
skipNewlines();
if(!isOp(')'))throw new ShellSyntaxError("expected ')'");
next();
return{type:'Subshell',body,redirs:parseTrailingRedirs()};
}
function parseGroup(){
next();
const body=parseList(new Set(['}']));
skipNewlines();
if(!isWord('}'))throw new ShellSyntaxError("expected '}'");
next();
return{type:'Group',body,redirs:parseTrailingRedirs()};
}
function parseIf(){
next();
const branches=[];
const cond=parseList(new Set(['then']));
expectWord('then');
const body=parseList(new Set(['elif','else','fi']));
branches.push({cond,body});
while(isWord('elif')){
next();
const eCond=parseList(new Set(['then']));
expectWord('then');
const eBody=parseList(new Set(['elif','else','fi']));
branches.push({cond:eCond,body:eBody});
}
let elseBody=null;
if(isWord('else')){
next();
elseBody=parseList(new Set(['fi']));
}
expectWord('fi');
return{type:'If',branches,elseBody,redirs:parseTrailingRedirs()};
}
function parseFor(){
next();
if(peek().type!=='WORD')throw new ShellSyntaxError('expected variable name after for');
const name=next().value;
let words=null;
skipNewlines();
if(isWord('in')){
next();
words=[];
while(peek().type==='WORD')words.push(next().value);
}
if(isOp(';')||peek().type==='NEWLINE'){
while(isOp(';')||peek().type==='NEWLINE')pos++;
}
expectWord('do');
const body=parseList(new Set(['done']));
expectWord('done');
return{type:'For',name,words,body,redirs:parseTrailingRedirs()};
}
function parseLoop(kind){
next();
const cond=parseList(new Set(['do']));
expectWord('do');
const body=parseList(new Set(['done']));
expectWord('done');
return{type:'Loop',kind,cond,body,redirs:parseTrailingRedirs()};
}
function parseCase(){
next();
if(peek().type!=='WORD')throw new ShellSyntaxError('expected word after case');
const word=next().value;
skipNewlines();
expectWord('in');
skipNewlines();
const clauses=[];
while(!isWord('esac')&&peek().type!=='EOF'){
if(isOp('('))next();
const patterns=[];
while(peek().type==='WORD'){
patterns.push(next().value);
if(isOp('|'))next();
else break;
}
if(!isOp(')'))throw new ShellSyntaxError("expected ')' in case clause");
next();
const body=parseList(new Set([';;','esac']));
clauses.push({patterns,body});
skipNewlines();
if(isOp(';;')){
next();
skipNewlines();
}
}
expectWord('esac');
return{type:'Case',word,clauses,redirs:parseTrailingRedirs()};
}
function parseSimpleCommand(){
const assignments=[];
const words=[];
const redirs=[];
while(peek().type!=='EOF'&&peek().type!=='NEWLINE'){
if(peek().type==='IO_NUMBER'||(peek().type==='OP'&&REDIR_OPS.has(peek().value))){
redirs.push(parseRedirection());
continue;
}
if(peek().type!=='WORD')break;
if(words.length===0&&assignments.length===0&&redirs.length===0&&COMPOUND_STOPS.has(peek().value)){
break;
}
const w=next().value;
if(words.length===0&&isAssignmentWord(w)){
const eq=w.indexOf('=');
assignments.push({name:w.slice(0,eq),value:w.slice(eq+1)});
}else{
words.push(w);
}
}
if(assignments.length===0&&words.length===0&&redirs.length===0){
return null;
}
return{type:'Command',assignments,words,redirs};
}
const ast=parseList();
skipNewlines();
if(peek().type!=='EOF'){
throw new ShellSyntaxError(`unexpected token '${peek().value||peek().type}'`);
}
return ast;
}

// ==== src/shell/expand.js ====
function decodeAnsiC(body){
let out='';
for(let i=0;i<body.length;i++){
const c=body[i];
if(c!=='\\'||i+1>=body.length){out+=c;continue;}
const n=body[++i];
if(n==='n')out+='\n';
else if(n==='r')out+='\r';
else if(n==='t')out+='\t';
else if(n==='b')out+='\b';
else if(n==='f')out+='\f';
else if(n==='v')out+='\v';
else if(n==='a')out+='\x07';
else if(n==='e'||n==='E')out+='\x1b';
else if(n==='\\')out+='\\';
else if(n==="'")out+="'";
else if(n==='"')out+='"';
else if(n==='x'){
const hex=body.slice(i+1,i+3).match(/^[0-9a-fA-F]{1,2}/);
if(hex){out+=String.fromCharCode(parseInt(hex[0],16));i+=hex[0].length;}
else out+='\\x';
}else if(n==='u'){
const hex=body.slice(i+1,i+5).match(/^[0-9a-fA-F]{1,4}/);
if(hex){out+=String.fromCodePoint(parseInt(hex[0],16));i+=hex[0].length;}
else out+='\\u';
}else if(n>='0'&&n<='7'){
const oct=(n+body.slice(i+1,i+3)).match(/^[0-7]{1,3}/)[0];
out+=String.fromCharCode(parseInt(oct,8)&255);
i+=oct.length-1;
}else{
out+='\\'+n;
}
}
return out;
}
function evalArithmetic(exprStr,state){
const tokens=[];
let i=0;
const s=String(exprStr||'');
while(i<s.length){
const c=s[i];
if(/\s/.test(c)){i++;continue;}
if(/[0-9]/.test(c)){
let j=i;
if(c==='0'&&(s[j+1]==='x'||s[j+1]==='X')){
j+=2;
while(j<s.length&&/[0-9a-fA-F]/.test(s[j]))j++;
tokens.push({t:'num',v:parseInt(s.slice(i,j),16)});
}else{
while(j<s.length&&/[0-9]/.test(s[j]))j++;
tokens.push({t:'num',v:parseInt(s.slice(i,j),10)});
}
i=j;
continue;
}
if(/[A-Za-z_]/.test(c)){
let j=i;
while(j<s.length&&/[A-Za-z0-9_]/.test(s[j]))j++;
tokens.push({t:'id',v:s.slice(i,j)});
i=j;
continue;
}
const two=s.slice(i,i+2);
const three=s.slice(i,i+3);
if(three==='<<='||three==='>>='){tokens.push({t:'op',v:three});i+=3;continue;}
if(['**','<<','>>','<=','>=','==','!=','&&','||','++','--','+=','-=','*=','/=','%='].includes(two)){
tokens.push({t:'op',v:two});
i+=2;
continue;
}
tokens.push({t:'op',v:c});
i++;
}
let pos=0;
const pk=()=>tokens[pos];
const eat=(v)=>{if(pk()&&pk().t==='op'&&pk().v===v){pos++;return true;}return false;};
const getVar=(name)=>{
const raw=state.getVar(name);
if(raw==null||raw==='')return 0;
const n=parseInt(String(raw).trim(),10);
return Number.isFinite(n)?n:0;
};
const setVar=(name,val)=>{
const intVal=Math.trunc(val);
state.setVar(name,String(intVal));
return intVal;
};
function parseAssign(){
if(pk()&&pk().t==='id'&&tokens[pos+1]&&tokens[pos+1].t==='op'&&['=','+=','-=','*=','/=','%='].includes(tokens[pos+1].v)){
const name=tokens[pos++].v;
const op=tokens[pos++].v;
const rhs=parseAssign();
const cur=getVar(name);
if(op==='=')return setVar(name,rhs);
if(op==='+=')return setVar(name,cur+rhs);
if(op==='-=')return setVar(name,cur-rhs);
if(op==='*=')return setVar(name,cur*rhs);
if(op==='/='){if(rhs===0)throw new Error('division by zero');return setVar(name,Math.trunc(cur/rhs));}
if(op==='%='){if(rhs===0)throw new Error('division by zero');return setVar(name,cur%rhs);}
}
return parseTernary();
}
function parseTernary(){
let v=parseOr();
if(eat('?')){
const tVal=parseAssign();
if(!eat(':'))throw new Error("expected ':' in arithmetic ternary");
const fVal=parseTernary();
return v?tVal:fVal;
}
return v;
}
function parseOr(){let v=parseAnd();while(eat('||')){const r=parseAnd();v=(v||r)?1:0;}return v;}
function parseAnd(){let v=parseBitOr();while(eat('&&')){const r=parseBitOr();v=(v&&r)?1:0;}return v;}
function parseBitOr(){let v=parseBitXor();while(eat('|'))v=(v|parseBitXor());return v;}
function parseBitXor(){let v=parseBitAnd();while(eat('^'))v=(v^parseBitAnd());return v;}
function parseBitAnd(){let v=parseEq();while(eat('&'))v=(v&parseEq());return v;}
function parseEq(){
let v=parseRel();
while(pk()&&pk().t==='op'&&(pk().v==='=='||pk().v==='!=')){
const op=tokens[pos++].v;
const r=parseRel();
v=(op==='=='?v===r:v!==r)?1:0;
}
return v;
}
function parseRel(){
let v=parseShift();
while(pk()&&pk().t==='op'&&['<','<=','>','>='].includes(pk().v)){
const op=tokens[pos++].v;
const r=parseShift();
if(op==='<')v=v<r?1:0;
else if(op==='<=')v=v<=r?1:0;
else if(op==='>')v=v>r?1:0;
else v=v>=r?1:0;
}
return v;
}
function parseShift(){
let v=parseAdd();
while(pk()&&pk().t==='op'&&(pk().v==='<<'||pk().v==='>>')){
const op=tokens[pos++].v;
const r=parseAdd();
v=op==='<<'?(v<<r):(v>>r);
}
return v;
}
function parseAdd(){
let v=parseMul();
while(pk()&&pk().t==='op'&&(pk().v==='+'||pk().v==='-')){
const op=tokens[pos++].v;
const r=parseMul();
v=op==='+'?v+r:v-r;
}
return v;
}
function parseMul(){
let v=parsePow();
while(pk()&&pk().t==='op'&&(pk().v==='*'||pk().v==='/'||pk().v==='%')){
const op=tokens[pos++].v;
const r=parsePow();
if(op==='*')v=v*r;
else if(op==='/'){if(r===0)throw new Error('division by zero');v=Math.trunc(v/r);}
else{if(r===0)throw new Error('division by zero');v=v%r;}
}
return v;
}
function parsePow(){
let v=parseUnary();
if(eat('**')){
const r=parsePow();
v=Math.trunc(Math.pow(v,r));
}
return v;
}
function parseUnary(){
if(eat('+'))return parseUnary();
if(eat('-'))return-parseUnary();
if(eat('!'))return parseUnary()?0:1;
if(eat('~'))return~parseUnary();
if(eat('++')){
if(!pk()||pk().t!=='id')throw new Error('expected variable after ++');
const name=tokens[pos++].v;
return setVar(name,getVar(name)+1);
}
if(eat('--')){
if(!pk()||pk().t!=='id')throw new Error('expected variable after --');
const name=tokens[pos++].v;
return setVar(name,getVar(name)-1);
}
return parsePrimary();
}
function parsePrimary(){
if(!pk())return 0;
if(eat('(')){
const v=parseAssign();
if(!eat(')'))throw new Error("missing ')' in arithmetic expression");
return v;
}
if(pk().t==='num')return tokens[pos++].v;
if(pk().t==='id'){
const name=tokens[pos++].v;
const cur=getVar(name);
if(eat('++')){setVar(name,cur+1);return cur;}
if(eat('--')){setVar(name,cur-1);return cur;}
return cur;
}
throw new Error(`unexpected token '${pk().v}' in arithmetic expression`);
}
if(!tokens.length)return 0;
let result=parseAssign();
while(eat(','))result=parseAssign();
return Math.trunc(result);
}
function stripPattern(val,pat,fromEnd,greedy){
if(!fromEnd){
const re=globToRegExp(pat);
if(greedy){
for(let i=val.length;i>=0;i--){
if(re.test(val.slice(0,i)))return val.slice(i);
}
}else{
for(let i=0;i<=val.length;i++){
if(re.test(val.slice(0,i)))return val.slice(i);
}
}
return val;
}else{
const re=globToRegExp(pat);
if(greedy){
for(let i=0;i<=val.length;i++){
if(re.test(val.slice(i)))return val.slice(0,i);
}
}else{
for(let i=val.length;i>=0;i--){
if(re.test(val.slice(i)))return val.slice(0,i);
}
}
return val;
}
}
async function evalBraceExpansion(inner,state,runSubCmd){
if(!inner)return'';
if(inner.startsWith('#')&&inner.length>1){
const name=inner.slice(1);
if(name==='@'||name==='*')return String(state.positionalArgs.length);
const val=state.getVar(name);
return String(val==null?0:val.length);
}
const m=/^([A-Za-z_][A-Za-z0-9_]*|[0-9]+|[?#@*$])(.*)$/s.exec(inner);
if(!m)throw new Error(`bad substitution: \${${inner}}`);
const name=m[1];
const rest=m[2];
const isSet=state.hasVar(name);
const val=state.getVar(name)??'';
if(!rest){
if(!isSet&&state.options.nounset&&/^[A-Za-z_]/.test(name)){
throw new Error(`${name}: unbound variable`);
}
return val;
}
const opMatch=/^(:?[-=+?])([\s\S]*)$/.exec(rest);
if(opMatch){
const op=opMatch[1];
const wordRaw=opMatch[2];
const checkEmpty=op.startsWith(':');
const kind=checkEmpty?op[1]:op[0];
const missing=checkEmpty?(!isSet||val===''):!isSet;
if(kind==='-')return missing?await expandString(wordRaw,state,runSubCmd):val;
if(kind==='='){
if(missing){
const assigned=await expandString(wordRaw,state,runSubCmd);
state.setVar(name,assigned);
return assigned;
}
return val;
}
if(kind==='+')return missing?'':await expandString(wordRaw,state,runSubCmd);
if(kind==='?'){
if(missing){
const msg=wordRaw?await expandString(wordRaw,state,runSubCmd):'parameter null or not set';
throw new Error(`${name}: ${msg}`);
}
return val;
}
}
if(rest.startsWith('##'))return stripPattern(val,await expandString(rest.slice(2),state,runSubCmd),false,true);
if(rest.startsWith('#'))return stripPattern(val,await expandString(rest.slice(1),state,runSubCmd),false,false);
if(rest.startsWith('%%'))return stripPattern(val,await expandString(rest.slice(2),state,runSubCmd),true,true);
if(rest.startsWith('%'))return stripPattern(val,await expandString(rest.slice(1),state,runSubCmd),true,false);
if(rest.startsWith('/')){
const all=rest.startsWith('//');
const body=rest.slice(all?2:1);
const slash=body.indexOf('/');
const pat=await expandString(slash>=0?body.slice(0,slash):body,state,runSubCmd);
const rep=slash>=0?await expandString(body.slice(slash+1),state,runSubCmd):'';
if(!pat)return val;
const escaped=pat.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
return val.replace(new RegExp(escaped,all?'g':''),()=>rep);
}
if(rest.startsWith(':')){
const parts=rest.slice(1).split(':');
let off=evalArithmetic(await expandString(parts[0],state,runSubCmd),state);
if(off<0)off=Math.max(0,val.length+off);
if(parts.length>1){
let len=evalArithmetic(await expandString(parts[1],state,runSubCmd),state);
if(len<0)return val.slice(off,Math.max(off,val.length+len));
return val.slice(off,off+len);
}
return val.slice(off);
}
return val;
}
function findMatchingClose(str,startIdx,openCh,closeCh){
let depth=1;
let i=startIdx;
while(i<str.length&&depth>0){
const c=str[i];
if(c==='\\'&&i+1<str.length){i+=2;continue;}
if(c==="'"){
i++;
while(i<str.length&&str[i]!=="'")i++;
i++;
continue;
}
if(c==='"'){
i++;
while(i<str.length&&str[i]!=='"'){
if(str[i]==='\\'&&i+1<str.length)i+=2;
else i++;
}
i++;
continue;
}
if(c===openCh)depth++;
else if(c===closeCh)depth--;
i++;
}
return i-1;
}
function findClosingDoubleQuote(str,startIdx){
let i=startIdx;
while(i<str.length){
const c=str[i];
if(c==='\\'&&i+1<str.length){i+=2;continue;}
if(c==='"')return i;
if(c==='$'&&str[i+1]==='('){
i=findMatchingClose(str,i+2,'(',')')+1;
continue;
}
if(c==='$'&&str[i+1]==='{'){
i=findMatchingClose(str,i+2,'{','}')+1;
continue;
}
if(c==='`'){
i++;
while(i<str.length&&str[i]!=='`'){
if(str[i]==='\\'&&i+1<str.length)i+=2;
else i++;
}
i++;
continue;
}
i++;
}
return str.length;
}
async function expandString(raw,state,runSubCmd,{inDoubleQuote=false,allowQuotes=true}={}){
let out='';
let i=0;
const len=raw.length;
while(i<len){
const c=raw[i];
if(allowQuotes&&!inDoubleQuote&&c==="'"){
const end=raw.indexOf("'",i+1);
if(end<0){out+=raw.slice(i+1);break;}
out+=raw.slice(i+1,end);
i=end+1;
continue;
}
if(allowQuotes&&!inDoubleQuote&&c==='"'){
const end=findClosingDoubleQuote(raw,i+1);
out+=await expandString(raw.slice(i+1,end),state,runSubCmd,{inDoubleQuote:true,allowQuotes:false});
i=end+1;
continue;
}
if(allowQuotes&&!inDoubleQuote&&c==='$'&&raw[i+1]==="'"){
let j=i+2;
while(j<len&&raw[j]!=="'"){
if(raw[j]==='\\'&&j+1<len)j+=2;
else j++;
}
out+=decodeAnsiC(raw.slice(i+2,j));
i=j+1;
continue;
}
if(c==='\\'&&i+1<len){
const nextCh=raw[i+1];
if(!inDoubleQuote||nextCh==='"'||nextCh==='\\'||nextCh==='$'||nextCh==='`'){
out+=nextCh;
i+=2;
continue;
}
out+=c;
i++;
continue;
}
if(c==='$'&&raw[i+1]==='('&&raw[i+2]==='('){
let depth=1;
let j=i+3;
while(j<len&&depth>0){
if(raw[j]==='('&&raw[j+1]==='('){depth++;j+=2;}
else if(raw[j]===')'&&raw[j+1]===')'){depth--;if(depth===0)break;j+=2;}
else j++;
}
const expr=await expandString(raw.slice(i+3,j),state,runSubCmd,{inDoubleQuote:true,allowQuotes:false});
out+=String(evalArithmetic(expr,state));
i=j+2;
continue;
}
if(c==='$'&&raw[i+1]==='('){
const end=findMatchingClose(raw,i+2,'(',')');
const sub=raw.slice(i+2,end);
out+=await runSubCmd(sub);
i=end+1;
continue;
}
if(c==='`'){
let j=i+1;
let sub='';
while(j<len&&raw[j]!=='`'){
if(raw[j]==='\\'&&j+1<len&&(raw[j+1]==='$'||raw[j+1]==='`'||raw[j+1]==='\\')){
sub+=raw[j+1];
j+=2;
}else{
sub+=raw[j++];
}
}
out+=await runSubCmd(sub);
i=j+1;
continue;
}
if(c==='$'&&raw[i+1]==='{'){
const end=findMatchingClose(raw,i+2,'{','}');
out+=await evalBraceExpansion(raw.slice(i+2,end),state,runSubCmd);
i=end+1;
continue;
}
if(c==='$'){
const nextCh=raw[i+1];
if(nextCh&&/[?#@*$0-9]/.test(nextCh)){
out+=state.getVar(nextCh)??'';
i+=2;
continue;
}
const m=/^[A-Za-z_][A-Za-z0-9_]*/.exec(raw.slice(i+1));
if(m){
const name=m[0];
if(!state.hasVar(name)&&state.options.nounset){
throw new Error(`${name}: unbound variable`);
}
out+=state.getVar(name)??'';
i+=1+name.length;
continue;
}
out+='$';
i++;
continue;
}
out+=c;
i++;
}
return out;
}
async function expandWords(words,state,runSubCmd){
const result=[];
const ifs=state.getVar('IFS')??' \t\n';
const ifsRe=ifs===''?null:new RegExp(`[${ifs.replace(/[.*+?^${}()|[\]\\-]/g,'\\$&')}]+`);
for(const raw of words){
if(raw==='"$@"'){
for(const a of state.positionalArgs)result.push(a);
continue;
}
const segs=[];
let i=0;
const len=raw.length;
let hasQuotes=false;
if(raw==='~'||raw.startsWith('~/')){
segs.push({text:state.home,quoted:true,expanded:false});
i=1;
}
while(i<len){
const c=raw[i];
if(c==="'"){
hasQuotes=true;
const end=raw.indexOf("'",i+1);
const content=end<0?raw.slice(i+1):raw.slice(i+1,end);
segs.push({text:content,quoted:true,expanded:false});
i=end<0?len:end+1;
}else if(c==='"'){
hasQuotes=true;
const end=findClosingDoubleQuote(raw,i+1);
const val=await expandString(raw.slice(i+1,end),state,runSubCmd,{inDoubleQuote:true,allowQuotes:false});
segs.push({text:val,quoted:true,expanded:false});
i=end+1;
}else if(c==='$'&&raw[i+1]==="'"){
hasQuotes=true;
let j=i+2;
while(j<len&&raw[j]!=="'"){
if(raw[j]==='\\'&&j+1<len)j+=2;
else j++;
}
segs.push({text:decodeAnsiC(raw.slice(i+2,j)),quoted:true,expanded:false});
i=j+1;
}else if(c==='\\'&&i+1<len){
hasQuotes=true;
segs.push({text:raw[i+1],quoted:true,expanded:false});
i+=2;
}else if(c==='$'||c==='`'){
let endIdx=i+1;
if(c==='$'&&raw[i+1]==='('&&raw[i+2]==='('){
let depth=1;
let j=i+3;
while(j<len&&depth>0){
if(raw[j]==='('&&raw[j+1]==='('){depth++;j+=2;}
else if(raw[j]===')'&&raw[j+1]===')'){depth--;if(depth===0)break;j+=2;}
else j++;
}
endIdx=j+2;
}else if(c==='$'&&raw[i+1]==='('){
endIdx=findMatchingClose(raw,i+2,'(',')')+1;
}else if(c==='$'&&raw[i+1]==='{'){
endIdx=findMatchingClose(raw,i+2,'{','}')+1;
}else if(c==='`'){
let j=i+1;
while(j<len&&raw[j]!=='`'){
if(raw[j]==='\\'&&j+1<len)j+=2;
else j++;
}
endIdx=j+1;
}else if(c==='$'&&raw[i+1]&&/[?#@*$0-9]/.test(raw[i+1])){
endIdx=i+2;
}else if(c==='$'){
const m=/^[A-Za-z_][A-Za-z0-9_]*/.exec(raw.slice(i+1));
endIdx=m?i+1+m[0].length:i+1;
}
const chunk=raw.slice(i,endIdx);
const val=await expandString(chunk,state,runSubCmd,{inDoubleQuote:false,allowQuotes:false});
segs.push({text:val,quoted:false,expanded:true});
i=endIdx;
}else{
let j=i;
while(j<len&&!`'"\\$\``.includes(raw[j]))j++;
segs.push({text:raw.slice(i,j),quoted:false,expanded:false});
i=j;
}
}
let fields=[{text:'',globPattern:'',hasUnquotedGlob:false,touched:hasQuotes}];
const escapeGlob=(s)=>s.replace(/([*?[\]\\])/g,'\\$1');
for(const seg of segs){
if(seg.quoted){
const cur=fields[fields.length-1];
cur.text+=seg.text;
cur.globPattern+=escapeGlob(seg.text);
cur.touched=true;
}else if(seg.expanded&&ifsRe){
const parts=seg.text.split(ifsRe);
for(let p=0;p<parts.length;p++){
const part=parts[p];
if(p>0){
fields.push({text:'',globPattern:'',hasUnquotedGlob:false,touched:false});
}
if(part.length){
const cur=fields[fields.length-1];
cur.text+=part;
cur.globPattern+=part;
if(/[*?[]/.test(part))cur.hasUnquotedGlob=true;
cur.touched=true;
}
}
}else{
const cur=fields[fields.length-1];
cur.text+=seg.text;
cur.globPattern+=seg.text;
if(/[*?[]/.test(seg.text))cur.hasUnquotedGlob=true;
if(seg.text.length)cur.touched=true;
}
}
for(const f of fields){
if(!f.touched&&f.text==='')continue;
if(f.hasUnquotedGlob){
const matches=await state.vfs.expandGlob(f.globPattern,state.cwd,state.home);
if(matches.length===1&&matches[0]===f.globPattern){
result.push(f.text);
}else{
for(const m of matches)result.push(m);
}
}else{
result.push(f.text);
}
}
}
return result;
}

// ==== src/commands/help.js ====
const COMMAND_HELP=Object.assign(Object.create(null),{
jq:
'Usage: jq [-r|-c|-e|-s|-n|-S] [--arg k v] [--argjson k json] <filter> [file...]\n'+
'Syntax: .a.b .[] .[i:j] .. | , // ? and/or/not == != < > + - * / % [..] {..} if..then..elif..else..end\n'+
'        <expr> as $v | <body>, "\\(.expr)", try <e> catch <h>, @csv @tsv @uri @base64 @base64d @json @text\n'+
'Funcs: empty not type length keys keys_unsorted values select map has in contains startswith endswith\n'+
'       ltrimstr rtrimstr test sub gsub split join sort sort_by reverse unique unique_by group_by flatten\n'+
'       add min max min_by max_by any all range del to_entries from_entries with_entries tojson fromjson\n'+
'       tostring tonumber ascii_downcase ascii_upcase floor ceil round error\n'+
'Not supported: def, reduce/foreach, |= update, -f, -R (use `js -e` for complex JSON transforms).',
sed:
'Usage: sed [-n] [-E|-r] [-i] [-e <script>] [<script>] [file...]\n'+
'Addresses: N, $, /re/, a1,a2, !  Commands: s/pat/rep/[gipI], y/a/b/, p, d, q, =, a, i, c\n'+
'Not supported: -f, hold space (h/H/g/G/x), multiline (N/P/D), branches (:a/b/t) (use `js -e` for complex edits).',
awk:
'Usage: awk [-F <sep>] [-v k=v] <program> [file...]\n'+
'Rules: BEGIN, END, /re/, expr  Vars: FS OFS RS ORS NR FNR NF $0..$NF\n'+
'Stmts: print, printf, if (cond), for (k in arr), var/arr = += -= *= /= ++ --\n'+
'Funcs: length tolower toupper int index substr sprintf sub gsub\n'+
'Not supported: else, while, C-for, split(), match(), getline, -f (use `js -e` for complex data processing).',
rg:
'Usage: rg [-i|-S|-F|-w|-v|-n|-N|-l|-c|-o|-q|-H|-h] [-e pat] [-g glob] [-m N] [-A|-B|-C N] [--hidden] [--no-ignore] [--files] [--json] <pattern> [path...]\n'+
'Notes: recursive by default; skips .git/node_modules/hidden unless flags set. On SSH edition, /remote/* runs remotely.',
grep:
'Usage: grep [-i|-F|-E|-w|-v|-n|-l|-c|-o|-q|-r|-R|-H|-h] [-e pat] [-m N] [-A|-B|-C N] <pattern> [file...]\n'+
'Not supported: -f <file>, -z. Use `rg` for recursive code search.',
find:
'Usage: find [path...] [-mindepth N] [-maxdepth N] [!] [-name|-iname|-path|-ipath pat] [-type f|d] [-empty] [-size spec] [-print|-print0] [-exec cmd {} ;]\n'+
'Not supported: -o/-or, ( ), -mtime, -delete, -regex. Skips /remote when searching from /.',
curl:
'Usage: curl [-X method] [-H "K: V"] [-d|--data-raw|--data-binary|--data-urlencode data|@file] [-u user:pass] [-A ua] [-o file|-O] [-D hdrfile] [-w fmt] [-m sec] [-G|-I|-i|-s|-S|-f|-L] <url>\n'+
'Not supported: -F (multipart), -b/-c (cookies), --proxy. Only http:// and https:// URLs are allowed.',
js:
'Usage: js [-e <code> | -p <expr> | -v | <file>] [args...]  (alias: node)\n'+
'Globals: stdin, stdinBytes, args, env, cwd, console, print, fs (async readFile/writeFile/readdir/stat/exists/mkdir/rm/resolve), fetch, sleep, process\n'+
'Not supported: require(), import, Node stdlib. Use for complex JSON/CSV/regex/math instead of python3.',
node:
'Usage: node [-e <code> | -p <expr> | -v | <file>] [args...]  (alias for `js`, runs natively in JSCore)\n'+
'Run `js --help` for injected globals (stdin, async fs, fetch). No require()/import/Node stdlib.',
ls:'Usage: ls [-l|-a|-A|-h|-R|-r|-S|-t|-d|-1] [path...]',
cat:'Usage: cat [-n|-b|-s] [file...]',
head:'Usage: head [-n N|-c N|-q|-N] [file...]',
tail:'Usage: tail [-n [+|-]N|-c [+|-]N|-q|-N] [file...]',
mkdir:'Usage: mkdir [-p] <dir...>',
rm:'Usage: rm [-r|-R|-f|-d] <path...>',
rmdir:'Usage: rmdir <empty-dir...>',
cp:'Usage: cp [-r|-R|-a] <src...> <dst>',
mv:'Usage: mv <src...> <dst>',
touch:'Usage: touch <file...>',
stat:'Usage: stat [-c <format>] <path...>',
tee:'Usage: tee [-a] [file...]',
mktemp:'Usage: mktemp [-d] [-p dir] [templateXXX]',
du:'Usage: du [-s] [-h] [path...]',
df:'Usage: df [-h]',
wc:'Usage: wc [-l|-w|-c|-m] [file...]',
sort:'Usage: sort [-r|-n|-u|-f] [-k col] [-t delim] [file...]\nNot supported: -h, -V, compound keys (-k 1,2n).',
uniq:'Usage: uniq [-c|-d|-u|-i] [file]',
cut:'Usage: cut [-d delim] [-f list | -c list | -b list] [file...]\nNot supported: -s, --complement.',
tr:'Usage: tr [-d|-s|-c|-C] <set1> [set2]\nSupports a-z ranges and [:lower:][:upper:][:digit:][:alnum:][:alpha:][:space:][:blank:].',
diff:'Usage: diff [-u|-q|-i|-w|-b] <file1> <file2>',
xargs:'Usage: xargs [-n N] [-I str] [-0] [-d delim] [-r] [cmd [args...]]',
base64:'Usage: base64 [-d|-D] [-w cols] [file]',
sha256sum:'Usage: sha256sum [file...]',
date:'Usage: date [-u] [-I] [-d <date|@epoch>] [+format]',
sleep:'Usage: sleep <seconds>[s|m|h|d]...',
seq:'Usage: seq [-s sep] [first [step]] last',
paste:'Usage: paste [-d delim] [-s] [file...]',
nl:'Usage: nl [file]',
rev:'Usage: rev [file]',
dirname:'Usage: dirname <path...>',
basename:'Usage: basename <path> [suffix]',
realpath:'Usage: realpath <path...>',
env:'Usage: env [VAR=VAL ...] [cmd [args...]]',
printenv:'Usage: printenv [VAR...]',
ssh:
'Usage: ssh [-q] [-n] [-T] [-t] [--] <command...>\n'+
'Runs <command> on the configured Minis SSH computer (supports fish/zsh/bash/tcsh login shells).',
scp:
'Usage: scp [-r] [-q] [-p] [--] <src...> <dst>\n'+
'Use remote:<path> or /remote/<path> for the configured SSH computer (honors sshRoot & sshReadOnly).',
});
const INTERCEPT_HELP_CMDS=new Set([
'jq','sed','awk','rg','grep','egrep','fgrep','find','curl','js','node',
'ls','cat','head','tail','mkdir','rm','rmdir','cp','mv','touch','stat',
'tee','mktemp','du','df','wc','sort','uniq','cut','tr','diff','base64',
'sha256sum','date','sleep','seq','paste','nl','rev','dirname','basename','realpath',
]);
function getCommandHelp(name){
const key=name==='egrep'||name==='fgrep'?'grep':name;
return Object.prototype.hasOwnProperty.call(COMMAND_HELP,key)?COMMAND_HELP[key]:null;
}
function badOpt(io,cmd,opt,code=1,suggestJs=false){
io.stderr.writeText(`${cmd}: unsupported option '${opt}' (run '${cmd} --help'${suggestJs?" or use 'js -e'":''})\n`);
return code;
}
function shouldShowCommandHelp(name,args){
if(!args||!args.length)return false;
if(INTERCEPT_HELP_CMDS.has(name)){
for(const a of args){
if(a==='--')break;
if(a==='--help')return true;
}
return false;
}
if(name==='xargs'||name==='env'){
return args[0]==='--help';
}
return false;
}

// ==== src/shell/eval.js ====
const MAX_RECURSION_DEPTH=64;
const MISSING_CMD_HINTS={
python:"use 'js -e' or 'jq' for scripting/JSON in LiteShell",
python3:"use 'js -e' or 'jq' for scripting/JSON in LiteShell",
pip:'LiteShell is a lightweight JS shell with no package manager',
pip3:'LiteShell is a lightweight JS shell with no package manager',
apt:'LiteShell is a lightweight JS shell with no package manager',
'apt-get':'LiteShell is a lightweight JS shell with no package manager',
apk:'LiteShell is a lightweight JS shell with no package manager',
brew:'LiteShell is a lightweight JS shell with no package manager',
npm:"LiteShell is a lightweight JS shell; use built-in 'js -e' for scripts",
git:'LiteShell is a lightweight JS shell without git',
};
class ShellState{
constructor({vfs,guard,env={},cwd='/root',home='/root',phone=null,phoneToken='',phoneApiBase='http://127.0.0.1:7080',phoneEnvKeys='',config={},builtins={},commands={},depth=0}){
this.vfs=vfs;
this.guard=guard;
this.env=Object.assign(Object.create(null),{HOME:home,USER:'minis',SHELL:'/bin/sh',PATH:'/phone/bin:/bin:/usr/bin',PWD:cwd},env);
this.exported=new Set(Object.keys(this.env));
this.locals=[];
this.cwd=cwd;
this.home=home;
this.lastExit=0;
this.functions=new Map();
this.positionalArgs=[];
this.scriptName='sh';
this.options={errexit:false,nounset:false,pipefail:false};
this.phone=phone;
this.phoneToken=phoneToken||'';
this.phoneApiBase=phoneApiBase||'http://127.0.0.1:7080';
this.phoneEnvKeys=phoneEnvKeys||'';
this.config=config;
this.builtins=builtins;
this.commands=commands;
this.depth=depth;
this.pid=Math.floor((host.now()%60000)+100);
}
cloneForSubshell(){
const sub=new ShellState({
vfs:this.vfs,
guard:this.guard,
env:Object.assign(Object.create(null),this.env),
cwd:this.cwd,
home:this.home,
phone:this.phone,
phoneToken:this.phoneToken,
phoneApiBase:this.phoneApiBase,
phoneEnvKeys:this.phoneEnvKeys,
config:this.config,
builtins:this.builtins,
commands:this.commands,
depth:this.depth+1,
});
sub.exported=new Set(this.exported);
sub.functions=new Map(this.functions);
sub.positionalArgs=this.positionalArgs.slice();
sub.scriptName=this.scriptName;
sub.options=Object.assign({},this.options);
sub.lastExit=this.lastExit;
return sub;
}
hasVar(name){
if(['?','#','@','*','$','0'].includes(name))return true;
if(/^[1-9][0-9]*$/.test(name))return parseInt(name,10)<=this.positionalArgs.length;
return Object.prototype.hasOwnProperty.call(this.env,name);
}
getVar(name){
if(name==='?')return String(this.lastExit);
if(name==='#')return String(this.positionalArgs.length);
if(name==='@'||name==='*')return this.positionalArgs.join(' ');
if(name==='$')return String(this.pid);
if(name==='0')return this.scriptName;
if(/^[1-9][0-9]*$/.test(name))return this.positionalArgs[parseInt(name,10)-1]??'';
return Object.prototype.hasOwnProperty.call(this.env,name)?this.env[name]:undefined;
}
setVar(name,val,{exported=false,local=false}={}){
if(local&&this.locals.length){
const frame=this.locals[this.locals.length-1];
if(!frame.has(name)){
frame.set(name,Object.prototype.hasOwnProperty.call(this.env,name)?this.env[name]:undefined);
}
}
this.env[name]=String(val);
if(exported)this.exported.add(name);
}
unsetVar(name){
delete this.env[name];
this.exported.delete(name);
}
getPhoneCommandSet(){
if(!this.phone||!this.phone.commands||!this.phone.commands.allowed)return new Set();
return new Set(Array.isArray(this.phone.commands.names)?this.phone.commands.names:[]);
}
}
async function runPhoneCommand(name,args,state,io){
let httpErr=null;
if(state.phoneToken&&host.phone&&typeof host.phone.connect==='function'){
try{
const res=await invokePhoneCommandHttp(name,{
args,
stdinBytes:io.stdin,
cwd:state.cwd,
token:state.phoneToken,
apiBase:state.phoneApiBase,
guard:state.guard,
});
if(res.stdout&&res.stdout.length)io.stdout.write(res.stdout);
if(res.stderr&&res.stderr.length)io.stderr.write(res.stderr);
return res.exit;
}catch(e){
if(e&&e.name==='AbortExecError')throw e;
httpErr=e;
}
}
let runErr=null;
if(state.phone&&state.phone.commands&&typeof state.phone.commands.run==='function'){
try{
const res=await state.phone.commands.run(name,{
args,
stdin:utf8Decode(io.stdin),
cwd:state.cwd,
});
if(res&&res.stdout)io.stdout.write(res.stdout);
if(res&&res.stderr)io.stderr.write(res.stderr);
return res&&typeof res.exit==='number'?res.exit:0;
}catch(e){
if(e&&e.name==='AbortExecError')throw e;
runErr=e;
}
}
const httpMsg=httpErr?(httpErr.message||String(httpErr)):(state.phoneToken?'no-connect':'no-token');
const runMsg=runErr?(runErr.message||String(runErr)):'unavailable';
const httpStatus=(httpErr&&httpErr.httpStatus)||0;
const httpCt=(httpErr&&httpErr.httpCt)||'';
console.warn(`phoneCmd ${name} failed: http="${httpMsg}" status=${httpStatus} ct="${httpCt}" run="${runMsg}" hasToken=${Boolean(state.phoneToken)} envKeys="${state.phoneEnvKeys}"`);
io.stderr.writeText(`${name}: ${httpErr?httpMsg:runMsg}\n`);
return 125;
}
async function evalShellScript(script,state,io){
if(state.depth>MAX_RECURSION_DEPTH){
io.stderr.writeText('sh: maximum recursion depth exceeded\n');
state.lastExit=1;
return 1;
}
const ast=parseShell(script);
return await evalNode(ast,state,io);
}
async function applyRedirections(redirs,state,baseIo,runSubCmd){
if(!redirs||!redirs.length){
return{io:baseIo,finish:async()=>{}};
}
let stdin=baseIo.stdin;
let stdout=baseIo.stdout;
let stderr=baseIo.stderr;
const pendingWrites=[];
for(const r of redirs){
const fd=r.fd;
if(r.op==='<'){
const target=await expandString(r.target,state,runSubCmd);
stdin=await state.vfs.readFile(target,state.cwd,state.home);
}else if(r.op==='<<<'){
const text=await expandString(r.target,state,runSubCmd);
stdin=utf8Encode(text+'\n');
}else if(r.op==='<<'||r.op==='<<-'){
const hd=r.heredoc||{body:'',quoted:true};
const body=hd.quoted
?hd.body
:await expandString(hd.body,state,runSubCmd,{inDoubleQuote:true,allowQuotes:false});
stdin=utf8Encode(body);
}else if(r.op==='>&'){
const target=await expandString(r.target,state,runSubCmd);
const srcFd=fd===null?1:fd;
if(target==='1'){
if(srcFd===2)stderr=stdout;
}else if(target==='2'){
if(srcFd===1)stdout=stderr;
}else if(target==='-'){
const sink=new StreamBuffer({onChunk:()=>{}});
if(srcFd===2)stderr=sink;
else stdout=sink;
}else{
const buf=new StreamBuffer();
if(srcFd===2)stderr=buf;
else stdout=buf;
pendingWrites.push({path:target,append:false,buf});
}
}else if(r.op==='&>'){
const target=await expandString(r.target,state,runSubCmd);
const buf=new StreamBuffer();
stdout=buf;
stderr=buf;
pendingWrites.push({path:target,append:false,buf});
}else if(r.op==='>'||r.op==='>>'){
const target=await expandString(r.target,state,runSubCmd);
const buf=new StreamBuffer();
const srcFd=fd===null?1:fd;
if(srcFd===2)stderr=buf;
else stdout=buf;
pendingWrites.push({path:target,append:r.op==='>>',buf});
}
}
return{
io:{stdin,stdout,stderr},
finish:async()=>{
for(const w of pendingWrites){
await state.vfs.writeFile(w.path,w.buf.toBytes(),{append:w.append,cwd:state.cwd,home:state.home});
}
},
};
}
async function evalNode(node,state,io){
await state.guard.tick();
if(!node||node.type==='Empty')return state.lastExit;
const runSubCmd=async(subScript)=>{
if(state.depth+1>MAX_RECURSION_DEPTH){
throw new Error('maximum command substitution recursion depth exceeded');
}
const subState=state.cloneForSubshell();
const outBuf=new StreamBuffer();
try{
await evalShellScript(subScript,subState,{
stdin:EMPTY_BYTES,
stdout:outBuf,
stderr:io.stderr,
});
}catch(e){
if(!(e instanceof ExitSignal))throw e;
}
return utf8Decode(outBuf.toBytes()).replace(/\n+$/,'');
};
switch(node.type){
case'List':{
let code=0;
for(const item of node.items){
await state.guard.tick();
code=await evalNode(item,state,io);
state.lastExit=code;
if(state.options.errexit&&code!==0&&item.type!=='If'&&item.type!=='AndOr'&&item.type!=='Loop'){
return code;
}
}
return code;
}
case'AndOr':{
const leftCode=await evalNode(node.left,state,io);
state.lastExit=leftCode;
if(node.op==='&&'){
if(leftCode===0){
const r=await evalNode(node.right,state,io);
state.lastExit=r;
return r;
}
return leftCode;
}else{
if(leftCode!==0){
const r=await evalNode(node.right,state,io);
state.lastExit=r;
return r;
}
return leftCode;
}
}
case'Pipeline':{
let curStdin=io.stdin;
const codes=[];
for(let i=0;i<node.commands.length;i++){
await state.guard.tick();
const isLast=i===node.commands.length-1;
const stageOut=isLast?io.stdout:new StreamBuffer();
const stageState=node.commands.length>1?state.cloneForSubshell():state;
let code=0;
try{
code=await evalNode(node.commands[i],stageState,{
stdin:curStdin,
stdout:stageOut,
stderr:io.stderr,
});
}catch(e){
if(e instanceof ExitSignal){
if(node.commands.length===1)throw e;
code=e.code;
}else{
throw e;
}
}
codes.push(code);
if(!isLast)curStdin=stageOut.toBytes();
}
let finalCode=codes[codes.length-1]??0;
if(state.options.pipefail){
for(let i=codes.length-1;i>=0;i--){
if(codes[i]!==0){finalCode=codes[i];break;}
}
}
if(node.negated)finalCode=finalCode===0?1:0;
state.lastExit=finalCode;
return finalCode;
}
case'Subshell':{
const{io:subIo,finish}=await applyRedirections(node.redirs,state,io,runSubCmd);
const subState=state.cloneForSubshell();
let code=0;
try{
code=await evalNode(node.body,subState,subIo);
}catch(e){
if(e instanceof ExitSignal)code=e.code;
else throw e;
}finally{
await finish();
}
state.lastExit=code;
return code;
}
case'Group':{
const{io:gIo,finish}=await applyRedirections(node.redirs,state,io,runSubCmd);
try{
const code=await evalNode(node.body,state,gIo);
state.lastExit=code;
return code;
}finally{
await finish();
}
}
case'If':{
const{io:ifIo,finish}=await applyRedirections(node.redirs,state,io,runSubCmd);
try{
for(const br of node.branches){
const prevErr=state.options.errexit;
state.options.errexit=false;
const condCode=await evalNode(br.cond,state,ifIo);
state.options.errexit=prevErr;
if(condCode===0){
const code=await evalNode(br.body,state,ifIo);
state.lastExit=code;
return code;
}
}
if(node.elseBody){
const code=await evalNode(node.elseBody,state,ifIo);
state.lastExit=code;
return code;
}
state.lastExit=0;
return 0;
}finally{
await finish();
}
}
case'For':{
const{io:fIo,finish}=await applyRedirections(node.redirs,state,io,runSubCmd);
try{
const items=node.words===null
?state.positionalArgs.slice()
:await expandWords(node.words,state,runSubCmd);
let code=0;
for(const val of items){
await state.guard.tick();
state.setVar(node.name,val);
try{
code=await evalNode(node.body,state,fIo);
}catch(e){
if(e instanceof LoopControlSignal&&e.kind==='break'){
if(e.levels>1)throw new LoopControlSignal('break',e.levels-1);
break;
}
if(e instanceof LoopControlSignal&&e.kind==='continue'){
if(e.levels>1)throw new LoopControlSignal('continue',e.levels-1);
continue;
}
throw e;
}
}
state.lastExit=code;
return code;
}finally{
await finish();
}
}
case'Loop':{
const{io:lIo,finish}=await applyRedirections(node.redirs,state,io,runSubCmd);
try{
let code=0;
for(;;){
await state.guard.tick();
const prevErr=state.options.errexit;
state.options.errexit=false;
const condCode=await evalNode(node.cond,state,lIo);
state.options.errexit=prevErr;
const ok=node.kind==='while'?condCode===0:condCode!==0;
if(!ok)break;
try{
code=await evalNode(node.body,state,lIo);
}catch(e){
if(e instanceof LoopControlSignal&&e.kind==='break'){
if(e.levels>1)throw new LoopControlSignal('break',e.levels-1);
break;
}
if(e instanceof LoopControlSignal&&e.kind==='continue'){
if(e.levels>1)throw new LoopControlSignal('continue',e.levels-1);
continue;
}
throw e;
}
}
state.lastExit=code;
return code;
}finally{
await finish();
}
}
case'Case':{
const{io:cIo,finish}=await applyRedirections(node.redirs,state,io,runSubCmd);
try{
const subject=await expandString(node.word,state,runSubCmd);
for(const cl of node.clauses){
let matched=false;
for(const patRaw of cl.patterns){
const pat=await expandString(patRaw,state,runSubCmd);
if(pat==='*'||globToRegExp(pat).test(subject)){
matched=true;
break;
}
}
if(matched){
const code=await evalNode(cl.body,state,cIo);
state.lastExit=code;
return code;
}
}
state.lastExit=0;
return 0;
}finally{
await finish();
}
}
case'FuncDef':{
state.functions.set(node.name,node.body);
state.lastExit=0;
return 0;
}
case'Command':{
return await evalSimpleCommand(node,state,io,runSubCmd);
}
default:
throw new Error(`unsupported AST node: ${node.type}`);
}
}
async function evalSimpleCommand(node,state,io,runSubCmd){
let redirCtx;
try{
redirCtx=await applyRedirections(node.redirs,state,io,runSubCmd);
}catch(e){
io.stderr.writeText(`sh: ${e.message}\n`);
state.lastExit=1;
return 1;
}
const cmdIo=redirCtx.io;
const finish=redirCtx.finish;
try{
const args=await expandWords(node.words,state,runSubCmd);
if(args.length===0){
for(const a of node.assignments){
const val=await expandString(a.value,state,runSubCmd);
state.setVar(a.name,val);
}
state.lastExit=0;
return 0;
}
const savedEnv=[];
for(const a of node.assignments){
const val=await expandString(a.value,state,runSubCmd);
savedEnv.push([a.name,Object.prototype.hasOwnProperty.call(state.env,a.name)?state.env[a.name]:undefined,state.exported.has(a.name)]);
state.setVar(a.name,val,{exported:true});
}
const cmdName=args[0];
const cmdArgs=args.slice(1);
let code=0;
try{
const phoneSet=state.getPhoneCommandSet();
const phoneBase=cmdName.startsWith('/phone/bin/')?cmdName.slice('/phone/bin/'.length):cmdName;
const binBase=cmdName.startsWith('/bin/')?cmdName.slice('/bin/'.length)
:cmdName.startsWith('/usr/bin/')?cmdName.slice('/usr/bin/'.length):cmdName;
if(state.functions.has(cmdName)){
if(state.depth+1>MAX_RECURSION_DEPTH){
cmdIo.stderr.writeText(`${cmdName}: maximum recursion depth exceeded\n`);
code=1;
}else{
const prevArgs=state.positionalArgs;
state.positionalArgs=cmdArgs;
state.locals.push(new Map());
state.depth++;
try{
code=await evalNode(state.functions.get(cmdName),state,cmdIo);
}catch(e){
if(e instanceof LoopControlSignal&&e.kind==='return'){
code=e.levels;
}else{
throw e;
}
}finally{
state.depth--;
const frame=state.locals.pop();
for(const[k,prev]of frame.entries()){
if(prev===undefined)delete state.env[k];
else state.env[k]=prev;
}
state.positionalArgs=prevArgs;
}
}
}
else if(Object.prototype.hasOwnProperty.call(state.builtins,binBase)&&(!cmdName.includes('/')||cmdName.startsWith('/bin/')||cmdName.startsWith('/usr/bin/'))){
if(shouldShowCommandHelp(binBase,cmdArgs)){
cmdIo.stdout.writeText(getCommandHelp(binBase)+'\n');
code=0;
}else{
code=await state.builtins[binBase](cmdArgs,state,cmdIo);
}
}
else if(phoneSet.has(phoneBase)&&(!cmdName.includes('/')||cmdName.startsWith('/phone/bin/'))){
code=await runPhoneCommand(phoneBase,cmdArgs,state,cmdIo);
}
else if(Object.prototype.hasOwnProperty.call(state.commands,binBase)&&(!cmdName.includes('/')||cmdName.startsWith('/bin/')||cmdName.startsWith('/usr/bin/'))){
if(shouldShowCommandHelp(binBase,cmdArgs)){
cmdIo.stdout.writeText(getCommandHelp(binBase)+'\n');
code=0;
}else{
code=await state.commands[binBase](cmdArgs,state,cmdIo);
}
}
else if(cmdName.includes('/')){
const scriptPath=normalizePath(cmdName,state.cwd,state.home);
const st=await state.vfs.stat(scriptPath);
if(!st){
cmdIo.stderr.writeText(`sh: ${cmdName}: No such file or directory\n`);
code=127;
}else if(st.isDir){
cmdIo.stderr.writeText(`sh: ${cmdName}: Is a directory\n`);
code=126;
}else{
const content=utf8Decode(await state.vfs.readFile(scriptPath));
const firstLine=content.split('\n',1)[0]||'';
if(/^#!.*\b(node|js)\b/.test(firstLine)||scriptPath.endsWith('.js')||scriptPath.endsWith('.mjs')){
code=await state.commands.js([scriptPath,...cmdArgs],state,cmdIo);
}else{
const sub=state.cloneForSubshell();
sub.scriptName=cmdName;
sub.positionalArgs=cmdArgs;
try{
code=await evalShellScript(content,sub,cmdIo);
}catch(e){
if(e instanceof ExitSignal)code=e.code;
else throw e;
}
}
}
}
else{
const hint=MISSING_CMD_HINTS[cmdName];
cmdIo.stderr.writeText(`sh: ${cmdName}: command not found${hint?` (${hint})`:''}\n`);
code=127;
}
}finally{
for(let k=savedEnv.length-1;k>=0;k--){
const[name,prev,wasExported]=savedEnv[k];
if(prev===undefined)delete state.env[name];
else state.env[name]=prev;
if(wasExported)state.exported.add(name);
else state.exported.delete(name);
}
}
state.lastExit=code;
return code;
}finally{
await finish();
}
}

// ==== src/commands/builtins.js ====
function pad2(n){return String(n).padStart(2,'0');}
function pad3(n){return String(n).padStart(3,'0');}
function formatDate(d,fmt,utc){
const get=utc
?{Y:d.getUTCFullYear(),m:d.getUTCMonth()+1,d:d.getUTCDate(),H:d.getUTCHours(),M:d.getUTCMinutes(),S:d.getUTCSeconds(),w:d.getUTCDay(),ms:d.getUTCMilliseconds()}
:{Y:d.getFullYear(),m:d.getMonth()+1,d:d.getDate(),H:d.getHours(),M:d.getMinutes(),S:d.getSeconds(),w:d.getDay(),ms:d.getMilliseconds()};
const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
if(!fmt)return utc?d.toUTCString():d.toString();
return fmt.replace(/%(.)/g,(m,k)=>{
switch(k){
case'%':return'%';
case'Y':return String(get.Y);
case'y':return pad2(get.Y%100);
case'm':return pad2(get.m);
case'd':return pad2(get.d);
case'H':return pad2(get.H);
case'M':return pad2(get.M);
case'S':return pad2(get.S);
case's':return String(Math.floor(d.getTime()/1000));
case'N':return pad3(get.ms)+'000000';
case'F':return`${get.Y}-${pad2(get.m)}-${pad2(get.d)}`;
case'T':return`${pad2(get.H)}:${pad2(get.M)}:${pad2(get.S)}`;
case'a':return days[get.w];
case'b':return months[get.m-1];
case'u':return String(get.w===0?7:get.w);
case'w':return String(get.w);
case'Z':return utc?'UTC':'LOCAL';
case'z':{
if(utc)return'+0000';
const off=-d.getTimezoneOffset();
const sign=off>=0?'+':'-';
const abs=Math.abs(off);
return`${sign}${pad2(Math.floor(abs/60))}${pad2(abs%60)}`;
}
case'I':return d.toISOString();
default:return m;
}
});
}
async function evalTestExpr(tokens,state){
let i=0;
const peek=()=>tokens[i];
const next=()=>tokens[i++];
async function parseOr(){
let v=await parseAnd();
while(peek()==='-o'||peek()==='||'){
next();
const r=await parseAnd();
v=v||r;
}
return v;
}
async function parseAnd(){
let v=await parseNot();
while(peek()==='-a'||peek()==='&&'){
next();
const r=await parseNot();
v=v&&r;
}
return v;
}
async function parseNot(){
if(peek()==='!'){
next();
return!(await parseNot());
}
return await parsePrimary();
}
async function parsePrimary(){
if(i>=tokens.length)return false;
if(peek()==='('){
next();
const v=await parseOr();
if(peek()===')')next();
return v;
}
const a=next();
if(i<tokens.length){
const op=peek();
if(['=','==','!=','<','>','=~','-eq','-ne','-lt','-le','-gt','-ge'].includes(op)){
next();
const b=next()??'';
if(op==='='||op==='==')return a===b;
if(op==='!=')return a!==b;
if(op==='<')return a<b;
if(op==='>')return a>b;
if(op==='=~'){
try{return new RegExp(b).test(a);}catch{return false;}
}
const na=Number(a),nb=Number(b);
if(op==='-eq')return na===nb;
if(op==='-ne')return na!==nb;
if(op==='-lt')return na<nb;
if(op==='-le')return na<=nb;
if(op==='-gt')return na>nb;
if(op==='-ge')return na>=nb;
}
}
if(['-z','-n','-e','-f','-d','-s','-r','-w','-x','-L','-h'].includes(a)&&i<tokens.length){
const arg=next();
if(a==='-z')return arg.length===0;
if(a==='-n')return arg.length>0;
const norm=normalizePath(arg,state.cwd,state.home);
const st=await state.vfs.stat(norm);
if(a==='-e'||a==='-r')return Boolean(st);
if(a==='-f')return Boolean(st&&!st.isDir);
if(a==='-d')return Boolean(st&&st.isDir);
if(a==='-s')return Boolean(st&&!st.isDir&&st.size>0);
if(a==='-w')return Boolean(st&&!state.vfs.isReadOnlyPath(norm));
if(a==='-x')return Boolean(st);
if(a==='-L'||a==='-h')return false;
}
return a.length>0;
}
if(!tokens.length)return false;
return await parseOr();
}
function createBuiltins(){
return{
true:async()=>0,
':':async()=>0,
false:async()=>1,
async exit(args,state){
const code=args.length?parseInt(args[0],10):state.lastExit;
throw new ExitSignal(Number.isFinite(code)?code:0);
},
async return(args,state){
const code=args.length?parseInt(args[0],10):state.lastExit;
throw new LoopControlSignal('return',Number.isFinite(code)?(code&255):0);
},
async break(args){
const n=args.length?Math.max(1,parseInt(args[0],10)||1):1;
throw new LoopControlSignal('break',n);
},
async continue(args){
const n=args.length?Math.max(1,parseInt(args[0],10)||1):1;
throw new LoopControlSignal('continue',n);
},
async pwd(args,state,io){
io.stdout.writeText(state.cwd+'\n');
return 0;
},
async cd(args,state,io){
let target=args[0];
if(!target||target==='~')target=state.home;
else if(target==='-'){
target=state.getVar('OLDPWD')||state.cwd;
io.stdout.writeText(target+'\n');
}
const nextCwd=normalizePath(target,state.cwd,state.home);
const st=await state.vfs.stat(nextCwd);
if(!st){
io.stderr.writeText(`cd: ${target}: No such file or directory\n`);
return 1;
}
if(!st.isDir){
io.stderr.writeText(`cd: ${target}: Not a directory\n`);
return 1;
}
state.setVar('OLDPWD',state.cwd);
state.cwd=nextCwd;
state.setVar('PWD',nextCwd,{exported:true});
return 0;
},
async export(args,state,io){
if(!args.length||(args.length===1&&args[0]==='-p')){
for(const k of Array.from(state.exported).sort()){
if(Object.prototype.hasOwnProperty.call(state.env,k)){
io.stdout.writeText(`export ${k}=${host.shellQuote(state.env[k])}\n`);
}
}
return 0;
}
for(const arg of args){
if(arg==='-n')continue;
const eq=arg.indexOf('=');
if(eq>0){
state.setVar(arg.slice(0,eq),arg.slice(eq+1),{exported:true});
}else{
state.exported.add(arg);
if(!Object.prototype.hasOwnProperty.call(state.env,arg))state.env[arg]='';
}
}
return 0;
},
async local(args,state){
for(const arg of args){
const eq=arg.indexOf('=');
if(eq>0)state.setVar(arg.slice(0,eq),arg.slice(eq+1),{local:true});
else state.setVar(arg,state.getVar(arg)??'',{local:true});
}
return 0;
},
async unset(args,state){
for(const a of args){
if(a==='-v'||a==='-f')continue;
state.unsetVar(a);
state.functions.delete(a);
}
return 0;
},
async set(args,state){
for(let i=0;i<args.length;i++){
const a=args[i];
if(a==='--'){
state.positionalArgs=args.slice(i+1);
break;
}
if(a==='-o'||a==='+o'){
const val=a==='-o';
const opt=args[++i];
if(opt==='errexit')state.options.errexit=val;
else if(opt==='nounset')state.options.nounset=val;
else if(opt==='pipefail')state.options.pipefail=val;
}else if(a.startsWith('-')||a.startsWith('+')){
const val=a.startsWith('-');
for(const ch of a.slice(1)){
if(ch==='e')state.options.errexit=val;
else if(ch==='u')state.options.nounset=val;
}
}
}
return 0;
},
async shift(args,state){
const n=args.length?parseInt(args[0],10):1;
if(!Number.isFinite(n)||n<0||n>state.positionalArgs.length)return 1;
state.positionalArgs=state.positionalArgs.slice(n);
return 0;
},
async source(args,state,io){
if(!args.length){
io.stderr.writeText('source: filename argument required\n');
return 2;
}
const p=normalizePath(args[0],state.cwd,state.home);
let text;
try{
text=utf8Decode(await state.vfs.readFile(p));
}catch(e){
io.stderr.writeText(`source: ${e.message}\n`);
return 1;
}
const prevArgs=state.positionalArgs;
if(args.length>1)state.positionalArgs=args.slice(1);
state.depth++;
try{
return await evalShellScript(text,state,io);
}catch(e){
if(e instanceof LoopControlSignal&&e.kind==='return')return e.levels;
throw e;
}finally{
state.depth--;
state.positionalArgs=prevArgs;
}
},
async'.'(args,state,io){
return await this.source(args,state,io);
},
async eval(args,state,io){
const code=args.join(' ');
if(!code.trim())return 0;
state.depth++;
try{
return await evalShellScript(code,state,io);
}finally{
state.depth--;
}
},
async read(args,state,io){
let raw=false;
let arrayVar=null;
const vars=[];
for(let i=0;i<args.length;i++){
if(args[i]==='-r')raw=true;
else if(args[i]==='-p'){i++;}
else if(args[i]==='-a'){arrayVar=args[++i];}
else if(!args[i].startsWith('-'))vars.push(args[i]);
}
if(!vars.length&&!arrayVar)vars.push('REPLY');
const fullText=utf8Decode(io.stdin);
const offset=io._readOffset||0;
if(offset>=fullText.length)return 1;
let nl=fullText.indexOf('\n',offset);
let line;
if(nl<0){
line=fullText.slice(offset);
io._readOffset=fullText.length;
}else{
line=fullText.slice(offset,nl);
io._readOffset=nl+1;
}
if(!raw)line=line.replace(/\\(.)/g,'$1');
if(arrayVar){
state.setVar(arrayVar,line.trim());
return 0;
}
if(vars.length===1){
state.setVar(vars[0],line);
}else{
const ifs=state.getVar('IFS')??' \t\n';
const parts=ifs?line.trim().split(new RegExp(`[${ifs.replace(/[.*+?^${}()|[\]\\-]/g,'\\$&')}]+`)):[line];
for(let k=0;k<vars.length;k++){
if(k===vars.length-1)state.setVar(vars[k],parts.slice(k).join(' '));
else state.setVar(vars[k],parts[k]??'');
}
}
return 0;
},
async test(args,state){
return(await evalTestExpr(args,state))?0:1;
},
async'['(args,state,io){
if(!args.length||args[args.length-1]!==']'){
io.stderr.writeText('[: missing ]\n');
return 2;
}
return(await evalTestExpr(args.slice(0,-1),state))?0:1;
},
async'[['(args,state,io){
if(!args.length||args[args.length-1]!==']]'){
io.stderr.writeText('[[: missing ]]\n');
return 2;
}
return(await evalTestExpr(args.slice(0,-1),state))?0:1;
},
async which(args,state,io){
let code=0;
const phoneSet=state.getPhoneCommandSet();
for(const name of args){
if(name.startsWith('-'))continue;
if(phoneSet.has(name)){
io.stdout.writeText(`/phone/bin/${name}\n`);
}else if(Object.prototype.hasOwnProperty.call(state.builtins,name)||Object.prototype.hasOwnProperty.call(state.commands,name)){
io.stdout.writeText(`/bin/${name}\n`);
}else{
code=1;
}
}
return code;
},
async command(args,state,io){
let verbose=false;
let idx=0;
while(idx<args.length&&args[idx].startsWith('-')){
if(args[idx]==='-v'||args[idx]==='-V')verbose=true;
idx++;
}
const rest=args.slice(idx);
if(!rest.length)return 0;
if(verbose){
const phoneSet=state.getPhoneCommandSet();
let code=0;
for(const name of rest){
if(state.functions.has(name)||Object.prototype.hasOwnProperty.call(state.builtins,name)){
io.stdout.writeText(`${name}\n`);
}else if(phoneSet.has(name)){
io.stdout.writeText(`/phone/bin/${name}\n`);
}else if(Object.prototype.hasOwnProperty.call(state.commands,name)){
io.stdout.writeText(`/bin/${name}\n`);
}else{
code=1;
}
}
return code;
}
const name=rest[0];
const cmdArgs=rest.slice(1);
if(Object.prototype.hasOwnProperty.call(state.builtins,name))return await state.builtins[name](cmdArgs,state,io);
if(state.getPhoneCommandSet().has(name)){
return await runPhoneCommand(name,cmdArgs,state,io);
}
if(Object.prototype.hasOwnProperty.call(state.commands,name))return await state.commands[name](cmdArgs,state,io);
io.stderr.writeText(`command: ${name}: not found\n`);
return 127;
},
async type(args,state,io){
const phoneSet=state.getPhoneCommandSet();
let code=0;
for(const name of args){
if(state.functions.has(name))io.stdout.writeText(`${name} is a function\n`);
else if(Object.prototype.hasOwnProperty.call(state.builtins,name))io.stdout.writeText(`${name} is a shell builtin\n`);
else if(phoneSet.has(name))io.stdout.writeText(`${name} is /phone/bin/${name} (phone command)\n`);
else if(Object.prototype.hasOwnProperty.call(state.commands,name))io.stdout.writeText(`${name} is /bin/${name}\n`);
else{io.stderr.writeText(`type: ${name}: not found\n`);code=1;}
}
return code;
},
async env(args,state,io){
let i=0;
const overrides=Object.create(null);
let ignore=false;
while(i<args.length){
if(args[i]==='-i'){ignore=true;i++;}
else if(args[i].includes('=')){
const eq=args[i].indexOf('=');
overrides[args[i].slice(0,eq)]=args[i].slice(eq+1);
i++;
}else break;
}
if(i<args.length){
const sub=state.cloneForSubshell();
if(ignore){sub.env=Object.create(null);sub.exported=new Set();}
for(const[k,v]of Object.entries(overrides))sub.setVar(k,v,{exported:true});
const cmdLine=args.slice(i).map(host.shellQuote).join(' ');
return await evalShellScript(cmdLine,sub,io);
}
const merged=ignore?overrides:Object.assign(Object.create(null),state.env,overrides);
for(const k of Object.keys(merged).sort()){
io.stdout.writeText(`${k}=${merged[k]}\n`);
}
return 0;
},
async printenv(args,state,io){
if(!args.length){
for(const k of Object.keys(state.env).sort())io.stdout.writeText(`${k}=${state.env[k]}\n`);
return 0;
}
let code=0;
for(const k of args){
if(Object.prototype.hasOwnProperty.call(state.env,k))io.stdout.writeText(state.env[k]+'\n');
else code=1;
}
return code;
},
async uname(args,state,io){
const f=args.join(' ');
if(f.includes('-m'))io.stdout.writeText('js\n');
else if(f.includes('-r'))io.stdout.writeText('1.0.0\n');
else if(f.includes('-n'))io.stdout.writeText('minis-liteshell\n');
else if(f.includes('-a'))io.stdout.writeText(`LiteShell minis-liteshell 1.0.0 JSCore (${(host.app&&host.app.platform)||'ios'})\n`);
else io.stdout.writeText('LiteShell\n');
return 0;
},
async whoami(args,state,io){
io.stdout.writeText((state.getVar('USER')||'minis')+'\n');
return 0;
},
async id(args,state,io){
io.stdout.writeText('uid=1000(minis) gid=1000(minis) groups=1000(minis)\n');
return 0;
},
async date(args,state,io){
let utc=false;
let fmt=null;
let refDate=new Date(host.now());
for(let i=0;i<args.length;i++){
const a=args[i];
if(a==='-u'||a==='--utc')utc=true;
else if(a==='-I'||a==='--iso-8601')fmt='%F';
else if(a==='-d'||a==='--date'){
const val=args[++i]||'';
if(val.startsWith('@'))refDate=new Date(Number(val.slice(1))*1000);
else refDate=new Date(val);
if(Number.isNaN(refDate.getTime())){
io.stderr.writeText(`date: invalid date '${val}'\n`);
return 1;
}
}else if(a.startsWith('+'))fmt=a.slice(1);
}
io.stdout.writeText(formatDate(refDate,fmt,utc)+'\n');
return 0;
},
async sleep(args,state,io){
if(!args.length){
io.stderr.writeText('sleep: missing operand\n');
return 1;
}
let totalMs=0;
for(const raw of args){
const m=/^([0-9]+(?:\.[0-9]+)?)([smhd]?)$/.exec(raw);
if(!m){
io.stderr.writeText(`sleep: invalid time interval '${raw}'\n`);
return 1;
}
const n=parseFloat(m[1]);
const mult=m[2]==='m'?60000:m[2]==='h'?3600000:m[2]==='d'?86400000:1000;
totalMs+=n*mult;
}
const remaining=state.guard.deadline?Math.max(0,state.guard.deadline-host.now()):totalMs;
const waitMs=Math.min(totalMs,remaining);
await host.sleep(waitMs,state.guard.signal);
state.guard.check();
return 0;
},
async sh(args,state,io){
let idx=0;
let cmdStr=null;
while(idx<args.length){
if(args[idx]==='-c'){cmdStr=args[++idx]??'';idx++;break;}
if(args[idx]==='-e'||args[idx]==='-u'){idx++;continue;}
break;
}
const sub=state.cloneForSubshell();
if(cmdStr!==null){
if(idx<args.length){
sub.scriptName=args[idx++];
sub.positionalArgs=args.slice(idx);
}
try{
return await evalShellScript(cmdStr,sub,io);
}catch(e){
if(e instanceof ExitSignal)return e.code;
throw e;
}
}
if(idx<args.length){
const scriptPath=normalizePath(args[idx],state.cwd,state.home);
const content=utf8Decode(await state.vfs.readFile(scriptPath));
sub.scriptName=args[idx];
sub.positionalArgs=args.slice(idx+1);
try{
return await evalShellScript(content,sub,io);
}catch(e){
if(e instanceof ExitSignal)return e.code;
throw e;
}
}
const stdinScript=utf8Decode(io.stdin);
if(!stdinScript)return 0;
try{
return await evalShellScript(stdinScript,sub,{stdin:EMPTY_BYTES,stdout:io.stdout,stderr:io.stderr});
}catch(e){
if(e instanceof ExitSignal)return e.code;
throw e;
}
},
async bash(args,state,io){
return await this.sh(args,state,io);
},
async help(args,state,io){
if(args.length){
let code=0;
for(const name of args){
const doc=getCommandHelp(name);
if(doc){
io.stdout.writeText(doc+'\n');
}else if(Object.prototype.hasOwnProperty.call(state.builtins,name)||Object.prototype.hasOwnProperty.call(state.commands,name)){
io.stdout.writeText(`${name}: built-in LiteShell command (run 'help' for full command list)\n`);
}else if(state.getPhoneCommandSet().has(name)){
io.stdout.writeText(`${name}: Minis phone command (run '${name} --help')\n`);
}else{
io.stderr.writeText(`help: no help topics match '${name}'\n`);
code=1;
}
}
return code;
}
const built=Object.keys(state.builtins).sort().join(' ');
const cmds=Object.keys(state.commands).sort().join(' ');
const phone=Array.from(state.getPhoneCommandSet()).sort().join(' ');
io.stdout.writeText(
`LiteShell — Pure-JSCore Lightweight Shell (run 'help <cmd>' or '<cmd> --help' for exact flags/syntax)\n`+
`Builtins: ${built}\n`+
`Commands: ${cmds}\n`+
(phone?`Phone:    ${phone}\n`:'')
);
return 0;
},
};
}

// ==== src/commands/fs.js ====
function humanSize(bytes){
if(bytes<1024)return String(bytes);
const units=['K','M','G','T'];
let v=bytes/1024;
let u=0;
while(v>=1024&&u<units.length-1){v/=1024;u++;}
return(v<10?v.toFixed(1):String(Math.round(v)))+units[u];
}
function fmtLsDate(ms){
if(!ms)return'Jan 01 00:00';
const d=new Date(ms);
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const mo=months[d.getMonth()];
const day=String(d.getDate()).padStart(2,' ');
const hh=String(d.getHours()).padStart(2,'0');
const mm=String(d.getMinutes()).padStart(2,'0');
return`${mo} ${day} ${hh}:${mm}`;
}
function createFsCommands(){
return{
async ls(args,state,io){
let long=false,all=false,almostAll=false,human=false,recursive=false,
reverse=false,sortSize=false,sortTime=false,dirOnly=false;
const targets=[];
let endOpts=false;
for(const a of args){
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&a.startsWith('--'))return badOpt(io,'ls',a);
if(!endOpts&&a.startsWith('-')&&a.length>1){
for(const c of a.slice(1)){
if(c==='l')long=true;
else if(c==='a')all=true;
else if(c==='A')almostAll=true;
else if(c==='h')human=true;
else if(c==='R')recursive=true;
else if(c==='r')reverse=true;
else if(c==='S')sortSize=true;
else if(c==='t')sortTime=true;
else if(c==='d')dirOnly=true;
else if(c==='1'){}
else return badOpt(io,'ls','-'+c);
}
}else{
targets.push(a);
}
}
if(!targets.length)targets.push('.');
let code=0;
const formatEntry=(e,displayName)=>{
if(!long)return displayName;
const perm=e.isDir?'drwxr-xr-x':'-rw-r--r--';
const sz=(human?humanSize(e.size||0):String(e.size||0)).padStart(8,' ');
return`${perm} 1 minis minis ${sz} ${fmtLsDate(e.mtimeMs)} ${displayName}`;
};
const listDir=async(dirPath,label,showHeader)=>{
await state.guard.tick();
let entries;
try{
entries=await state.vfs.readdir(dirPath);
}catch(e){
io.stderr.writeText(`ls: ${e.message}\n`);
code=1;
return;
}
if(all){
entries.push({name:'.',isDir:true,size:0,mtimeMs:0});
entries.push({name:'..',isDir:true,size:0,mtimeMs:0});
}else if(!almostAll){
entries=entries.filter(e=>!e.name.startsWith('.'));
}
entries.sort((a,b)=>{
let cmp=0;
if(sortSize)cmp=(b.size||0)-(a.size||0);
else if(sortTime)cmp=(b.mtimeMs||0)-(a.mtimeMs||0);
if(cmp===0)cmp=a.name.localeCompare(b.name);
return reverse?-cmp:cmp;
});
if(showHeader)io.stdout.writeText(`${label}:\n`);
for(const e of entries){
io.stdout.writeText(formatEntry(e,e.name)+'\n');
}
if(recursive){
for(const e of entries){
if(e.isDir&&e.name!=='.'&&e.name!=='..'){
const subPath=dirPath==='/'?'/'+e.name:dirPath+'/'+e.name;
const subLabel=label==='/'?'/'+e.name:label.replace(/\/$/,'')+'/'+e.name;
io.stdout.writeText('\n');
await listDir(subPath,subLabel,true);
}
}
}
};
for(let idx=0;idx<targets.length;idx++){
const raw=targets[idx];
const norm=normalizePath(raw,state.cwd,state.home);
const st=await state.vfs.stat(norm);
if(!st){
io.stderr.writeText(`ls: cannot access '${raw}': No such file or directory\n`);
code=1;
continue;
}
if(!st.isDir||dirOnly){
io.stdout.writeText(formatEntry(st,raw)+'\n');
}else{
if(idx>0)io.stdout.writeText('\n');
await listDir(norm,raw,targets.length>1||recursive);
}
}
return code;
},
async cat(args,state,io){
let numberAll=false,numberNonBlank=false,squeeze=false;
const files=[];
let endOpts=false;
for(const a of args){
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&a.startsWith('-')&&a.length>1){
for(const c of a.slice(1)){
if(c==='n')numberAll=true;
else if(c==='b')numberNonBlank=true;
else if(c==='s')squeeze=true;
}
}else files.push(a);
}
if(!files.length)files.push('-');
let code=0;
let lineNo=1;
let prevBlank=false;
for(const f of files){
await state.guard.tick();
let data;
if(f==='-'){
data=io.stdin;
}else{
try{
data=await state.vfs.readFile(f,state.cwd,state.home);
}catch(e){
io.stderr.writeText(`cat: ${e.message}\n`);
code=1;
continue;
}
}
if(!numberAll&&!numberNonBlank&&!squeeze){
io.stdout.write(data);
}else{
const text=utf8Decode(data);
const lines=text.split('\n');
const hasTrailing=text.endsWith('\n');
const count=hasTrailing?lines.length-1:lines.length;
let out='';
for(let i=0;i<count;i++){
const l=lines[i];
const blank=l.length===0;
if(squeeze&&blank&&prevBlank)continue;
prevBlank=blank;
if(numberNonBlank){
out+=(blank?'':String(lineNo++).padStart(6,' ')+'\t')+l+(i<count-1||hasTrailing?'\n':'');
}else if(numberAll){
out+=String(lineNo++).padStart(6,' ')+'\t'+l+(i<count-1||hasTrailing?'\n':'');
}else{
out+=l+(i<count-1||hasTrailing?'\n':'');
}
}
io.stdout.writeText(out);
}
}
return code;
},
async head(args,state,io){
let numLines=10,numBytes=null,quiet=false;
const files=[];
for(let i=0;i<args.length;i++){
const a=args[i];
if(a==='-n')numLines=parseInt(args[++i]||'10',10);
else if(a.startsWith('-n'))numLines=parseInt(a.slice(2),10);
else if(a==='-c')numBytes=parseInt(args[++i]||'0',10);
else if(a.startsWith('-c'))numBytes=parseInt(a.slice(2),10);
else if(a==='-q')quiet=true;
else if(/^-[0-9]+$/.test(a))numLines=parseInt(a.slice(1),10);
else files.push(a);
}
if(!files.length)files.push('-');
let code=0;
for(let idx=0;idx<files.length;idx++){
const f=files[idx];
let data;
try{
data=f==='-'?io.stdin:await state.vfs.readFile(f,state.cwd,state.home);
}catch(e){
io.stderr.writeText(`head: ${e.message}\n`);
code=1;
continue;
}
if(files.length>1&&!quiet){
io.stdout.writeText(`${idx>0?'\n':''}==> ${f} <==\n`);
}
if(numBytes!==null){
const end=numBytes<0?Math.max(0,data.length+numBytes):Math.min(data.length,numBytes);
io.stdout.write(data.subarray(0,end));
}else{
const text=utf8Decode(data);
const parts=text.split('\n');
const hasNl=text.endsWith('\n');
const total=hasNl?parts.length-1:parts.length;
const take=numLines<0?Math.max(0,total+numLines):Math.min(total,numLines);
if(take>0){
io.stdout.writeText(parts.slice(0,take).join('\n')+(take<total||hasNl?'\n':''));
}
}
}
return code;
},
async tail(args,state,io){
let lineSpec='10',byteSpec=null,quiet=false;
const files=[];
for(let i=0;i<args.length;i++){
const a=args[i];
if(a==='-n')lineSpec=args[++i]||'10';
else if(a.startsWith('-n'))lineSpec=a.slice(2);
else if(a==='-c')byteSpec=args[++i]||'0';
else if(a.startsWith('-c'))byteSpec=a.slice(2);
else if(a==='-q')quiet=true;
else if(/^-[0-9]+$/.test(a))lineSpec=a.slice(1);
else files.push(a);
}
if(!files.length)files.push('-');
let code=0;
for(let idx=0;idx<files.length;idx++){
const f=files[idx];
let data;
try{
data=f==='-'?io.stdin:await state.vfs.readFile(f,state.cwd,state.home);
}catch(e){
io.stderr.writeText(`tail: ${e.message}\n`);
code=1;
continue;
}
if(files.length>1&&!quiet){
io.stdout.writeText(`${idx>0?'\n':''}==> ${f} <==\n`);
}
if(byteSpec!==null){
const n=parseInt(byteSpec,10)||0;
const start=byteSpec.startsWith('+')?Math.max(0,n-1):Math.max(0,data.length-Math.abs(n));
io.stdout.write(data.subarray(start));
}else{
const text=utf8Decode(data);
const parts=text.split('\n');
const hasNl=text.endsWith('\n');
const total=hasNl?parts.length-1:parts.length;
const n=parseInt(lineSpec,10)||0;
const start=lineSpec.startsWith('+')?Math.max(0,n-1):Math.max(0,total-Math.abs(n));
if(start<total){
io.stdout.writeText(parts.slice(start,total).join('\n')+(hasNl?'\n':''));
}
}
}
return code;
},
async mkdir(args,state,io){
let recursive=false;
const dirs=[];
for(let i=0;i<args.length;i++){
if(args[i]==='-p'||args[i]==='--parents')recursive=true;
else if(args[i]==='-m')i++;
else if(!args[i].startsWith('-'))dirs.push(args[i]);
}
if(!dirs.length){
io.stderr.writeText('mkdir: missing operand\n');
return 1;
}
let code=0;
for(const d of dirs){
try{
await state.vfs.mkdir(d,{recursive,cwd:state.cwd,home:state.home});
}catch(e){
io.stderr.writeText(`mkdir: ${e.message}\n`);
code=1;
}
}
return code;
},
async touch(args,state,io){
const files=args.filter(a=>!a.startsWith('-'));
if(!files.length){
io.stderr.writeText('touch: missing file operand\n');
return 1;
}
let code=0;
for(const f of files){
try{
const norm=normalizePath(f,state.cwd,state.home);
const st=await state.vfs.stat(norm);
if(!st)await state.vfs.writeFile(norm,EMPTY_BYTES);
else if(!st.isDir&&!state.vfs.isReadOnlyPath(norm)){
const data=await state.vfs.readFile(norm);
await state.vfs.writeFile(norm,data);
}
}catch(e){
io.stderr.writeText(`touch: ${e.message}\n`);
code=1;
}
}
return code;
},
async rm(args,state,io){
let recursive=false,force=false;
const targets=[];
let endOpts=false;
for(const a of args){
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&a.startsWith('-')&&a.length>1){
for(const c of a.slice(1)){
if(c==='r'||c==='R')recursive=true;
else if(c==='f')force=true;
else if(c==='d')recursive=true;
}
}else targets.push(a);
}
if(!targets.length){
if(force)return 0;
io.stderr.writeText('rm: missing operand\n');
return 1;
}
let code=0;
for(const t of targets){
try{
await state.vfs.remove(t,{recursive,force,cwd:state.cwd,home:state.home});
}catch(e){
io.stderr.writeText(`rm: ${e.message}\n`);
code=1;
}
}
return code;
},
async rmdir(args,state,io){
const dirs=args.filter(a=>!a.startsWith('-'));
let code=0;
for(const d of dirs){
try{
const norm=normalizePath(d,state.cwd,state.home);
const st=await state.vfs.stat(norm);
if(!st)throw new Error(`${d}: No such file or directory`);
if(!st.isDir)throw new Error(`${d}: Not a directory`);
const children=await state.vfs.readdir(norm);
if(children.length)throw new Error(`${d}: Directory not empty`);
await state.vfs.remove(norm,{recursive:true});
}catch(e){
io.stderr.writeText(`rmdir: ${e.message}\n`);
code=1;
}
}
return code;
},
async cp(args,state,io){
let recursive=false;
const paths=[];
for(const a of args){
if(a.startsWith('-')&&a.length>1){
if(/[rRa]/.test(a))recursive=true;
}else paths.push(a);
}
if(paths.length<2){
io.stderr.writeText('cp: missing destination file operand\n');
return 1;
}
const dstRaw=paths[paths.length-1];
const srcs=paths.slice(0,-1);
const dstNorm=normalizePath(dstRaw,state.cwd,state.home);
const dstSt=await state.vfs.stat(dstNorm);
if(srcs.length>1&&(!dstSt||!dstSt.isDir)){
io.stderr.writeText(`cp: target '${dstRaw}' is not a directory\n`);
return 1;
}
let code=0;
for(const s of srcs){
try{
const finalDst=dstSt&&dstSt.isDir?dstNorm+'/'+basenamePath(s):dstNorm;
await state.vfs.copy(s,finalDst,{recursive,cwd:state.cwd,home:state.home});
}catch(e){
io.stderr.writeText(`cp: ${e.message}\n`);
code=1;
}
}
return code;
},
async mv(args,state,io){
const paths=args.filter(a=>!a.startsWith('-'));
if(paths.length<2){
io.stderr.writeText('mv: missing destination file operand\n');
return 1;
}
const dstRaw=paths[paths.length-1];
const srcs=paths.slice(0,-1);
const dstNorm=normalizePath(dstRaw,state.cwd,state.home);
const dstSt=await state.vfs.stat(dstNorm);
if(srcs.length>1&&(!dstSt||!dstSt.isDir)){
io.stderr.writeText(`mv: target '${dstRaw}' is not a directory\n`);
return 1;
}
let code=0;
for(const s of srcs){
try{
const finalDst=dstSt&&dstSt.isDir?dstNorm+'/'+basenamePath(s):dstNorm;
await state.vfs.rename(s,finalDst,{cwd:state.cwd,home:state.home});
}catch(e){
io.stderr.writeText(`mv: ${e.message}\n`);
code=1;
}
}
return code;
},
async stat(args,state,io){
let fmt=null;
const targets=[];
for(let i=0;i<args.length;i++){
if(args[i]==='-c'||args[i]==='--format')fmt=args[++i]||'';
else if(!args[i].startsWith('-'))targets.push(args[i]);
}
let code=0;
for(const t of targets){
const norm=normalizePath(t,state.cwd,state.home);
const st=await state.vfs.stat(norm);
if(!st){
io.stderr.writeText(`stat: cannot stat '${t}': No such file or directory\n`);
code=1;
continue;
}
if(fmt!==null){
const line=fmt.replace(/%(.)/g,(m,k)=>{
if(k==='s')return String(st.size||0);
if(k==='n')return t;
if(k==='F')return st.isDir?'directory':'regular file';
if(k==='Y')return String(Math.floor((st.mtimeMs||0)/1000));
if(k==='a')return st.isDir?'755':'644';
return m;
});
io.stdout.writeText(line+'\n');
}else{
io.stdout.writeText(
`  File: ${t}\n  Size: ${st.size||0}\tType: ${st.isDir?'directory':'regular file'}\n  Modify: ${new Date(st.mtimeMs||0).toISOString()}\n`
);
}
}
return code;
},
async tee(args,state,io){
let append=false;
const files=[];
for(const a of args){
if(a==='-a'||a==='--append')append=true;
else if(!a.startsWith('-'))files.push(a);
}
io.stdout.write(io.stdin);
let code=0;
for(const f of files){
try{
await state.vfs.writeFile(f,io.stdin,{append,cwd:state.cwd,home:state.home});
}catch(e){
io.stderr.writeText(`tee: ${e.message}\n`);
code=1;
}
}
return code;
},
async find(args,state,io){
const roots=[];
let i=0;
while(i<args.length&&!args[i].startsWith('-')&&args[i]!=='!'&&args[i]!=='('){
roots.push(args[i++]);
}
if(!roots.length)roots.push('.');
let maxDepth=Infinity,minDepth=0,print0=false;
const preds=[];
const predSpecs=[];
let canPushdown=true;
let execCmd=null;
let nextNot=false;
while(i<args.length){
const a=args[i++];
if(a==='!'||a==='-not'){nextNot=!nextNot;continue;}
if(a==='-maxdepth'){maxDepth=parseInt(args[i++]||'0',10);continue;}
if(a==='-mindepth'){minDepth=parseInt(args[i++]||'0',10);continue;}
if(a==='-print')continue;
if(a==='-print0'){print0=true;continue;}
if(a==='-name'||a==='-iname'){
const pat=args[i++]||'';
const re=globToRegExp(a==='-iname'?pat.toLowerCase():pat);
const neg=nextNot;nextNot=false;
predSpecs.push({type:a.slice(1),val:pat,neg});
preds.push((rel,name)=>{
const hit=re.test(a==='-iname'?name.toLowerCase():name);
return neg?!hit:hit;
});
}else if(a==='-path'||a==='-ipath'){
const pat=args[i++]||'';
const re=globToRegExp(a==='-ipath'?pat.toLowerCase():pat);
const neg=nextNot;nextNot=false;
predSpecs.push({type:a.slice(1),val:pat,neg});
preds.push((rel)=>{
const hit=re.test(a==='-ipath'?rel.toLowerCase():rel);
return neg?!hit:hit;
});
}else if(a==='-type'){
const t=args[i++]||'';
const neg=nextNot;nextNot=false;
predSpecs.push({type:'type',val:t,neg});
preds.push((_,__,st)=>{
const hit=t==='d'?st.isDir:t==='f'?!st.isDir:false;
return neg?!hit:hit;
});
}else if(a==='-empty'){
const neg=nextNot;nextNot=false;
predSpecs.push({type:'empty',val:'',neg});
preds.push(async(_,__,st,fullPath)=>{
let empty=false;
if(st.isDir){
try{empty=(await state.vfs.readdir(fullPath)).length===0;}catch{empty=false;}
}else{
empty=(st.size||0)===0;
}
return neg?!empty:empty;
});
}else if(a==='-size'){
const spec=args[i++]||'0';
const m=/^([+-]?)([0-9]+)([cbkMG]?)$/.exec(spec);
const neg=nextNot;nextNot=false;
predSpecs.push({type:'size',val:spec,neg});
if(m){
const sign=m[1],num=parseInt(m[2],10),unit=m[3]||'b';
const mult=unit==='c'?1:unit==='k'?1024:unit==='M'?1048576:unit==='G'?1073741824:512;
const target=num*mult;
preds.push((_,__,st)=>{
const sz=st.size||0;
const hit=sign==='+'?sz>target:sign==='-'?sz<target:sz===target;
return neg?!hit:hit;
});
}
}else if(a==='-exec'){
const cmdParts=[];
while(i<args.length&&args[i]!==';'&&args[i]!=='+')cmdParts.push(args[i++]);
i++;
execCmd=cmdParts;
canPushdown=false;
}else if(a==='-a'||a==='-and'){
continue;
}else{
return badOpt(io,'find',a);
}
}
let code=0;
const walk=async(fullPath,dispPath,depth,allowRemote)=>{
await state.guard.tick();
const st=await state.vfs.stat(fullPath);
if(!st){
io.stderr.writeText(`find: '${dispPath}': No such file or directory\n`);
code=1;
return;
}
if(depth>=minDepth){
const name=basenamePath(fullPath);
let ok=true;
for(const p of preds){
if(!(await p(dispPath,name,st,fullPath))){ok=false;break;}
}
if(ok){
if(execCmd){
const line=execCmd.map(tok=>host.shellQuote(tok.replace(/\{\}/g,dispPath))).join(' ');
await evalShellScript(line,state.cloneForSubshell(),{stdin:EMPTY_BYTES,stdout:io.stdout,stderr:io.stderr});
}else{
io.stdout.writeText(dispPath+(print0?'\0':'\n'));
}
}
}
if(st.isDir&&depth<maxDepth){
let entries;
try{entries=await state.vfs.readdir(fullPath);}catch{return;}
entries.sort((a,b)=>a.name.localeCompare(b.name));
for(const e of entries){
const childFull=fullPath==='/'?'/'+e.name:fullPath+'/'+e.name;
if(!allowRemote&&childFull==='/remote')continue;
const childDisp=dispPath==='/'?'/'+e.name:dispPath.replace(/\/$/,'')+'/'+e.name;
await walk(childFull,childDisp,depth+1,allowRemote);
}
}
};
const rfs=state.vfs.remoteFs;
for(const r of roots){
const rootNorm=normalizePath(r,state.cwd,state.home);
const allowRemote=rootNorm==='/remote'||rootNorm.startsWith('/remote/');
if(allowRemote&&canPushdown&&rfs&&rfs.configured&&typeof rfs.findRemote==='function'){
const rootRel=rootNorm==='/remote'?'/':rootNorm.slice('/remote'.length);
try{
const res=await rfs.findRemote(rootRel,r,{maxDepth,minDepth,print0,predSpecs},io);
if(res&&!res.fallback){
if(res.code)code=res.code;
continue;
}
}catch(e){
if(e&&e.name==='AbortExecError')throw e;
io.stderr.writeText(`find: ${e.message}\n`);
code=1;
continue;
}
}
await walk(rootNorm,r,0,allowRemote);
}
return code;
},
async dirname(args,state,io){
if(!args.length){io.stderr.writeText('dirname: missing operand\n');return 1;}
for(const a of args){
const clean=a.replace(/\/+$/,'')||'/';
const idx=clean.lastIndexOf('/');
io.stdout.writeText((idx<0?'.':idx===0?'/':clean.slice(0,idx))+'\n');
}
return 0;
},
async basename(args,state,io){
if(!args.length){io.stderr.writeText('basename: missing operand\n');return 1;}
io.stdout.writeText(basenamePath(args[0],args[1])+'\n');
return 0;
},
async realpath(args,state,io){
if(!args.length){io.stderr.writeText('realpath: missing operand\n');return 1;}
for(const a of args){
io.stdout.writeText(normalizePath(a,state.cwd,state.home)+'\n');
}
return 0;
},
async mktemp(args,state,io){
let isDir=false;
let baseDir='/tmp';
let template=null;
for(let i=0;i<args.length;i++){
if(args[i]==='-d')isDir=true;
else if(args[i]==='-p')baseDir=args[++i]||'/tmp';
else if(!args[i].startsWith('-'))template=args[i];
}
const suffix=host.uuid().replace(/-/g,'').slice(0,10);
const target=template
?normalizePath(template.replace(/X{3,}/,suffix),state.cwd,state.home)
:normalizePath(`${baseDir}/tmp.${suffix}`,state.cwd,state.home);
if(isDir)await state.vfs.mkdir(target,{recursive:true});
else await state.vfs.writeFile(target,EMPTY_BYTES);
io.stdout.writeText(target+'\n');
return 0;
},
async du(args,state,io){
let summary=false,human=false;
const targets=[];
for(const a of args){
if(a.startsWith('-')){
if(a.includes('s'))summary=true;
if(a.includes('h'))human=true;
}else targets.push(a);
}
if(!targets.length)targets.push('.');
const calc=async(fullPath,disp,allowRemote)=>{
await state.guard.tick();
const st=await state.vfs.stat(fullPath);
if(!st)return 0;
if(!st.isDir)return st.size||0;
let sum=0;
let entries=[];
try{entries=await state.vfs.readdir(fullPath);}catch{}
for(const e of entries){
const cf=fullPath==='/'?'/'+e.name:fullPath+'/'+e.name;
if(!allowRemote&&cf==='/remote')continue;
const cd=disp.replace(/\/$/,'')+'/'+e.name;
sum+=await calc(cf,cd,allowRemote);
}
if(!summary){
const val=human?humanSize(sum):String(Math.ceil(sum/1024));
io.stdout.writeText(`${val}\t${disp}\n`);
}
return sum;
};
for(const t of targets){
const norm=normalizePath(t,state.cwd,state.home);
const allowRemote=norm==='/remote'||norm.startsWith('/remote/');
const sum=await calc(norm,t,allowRemote);
if(summary){
const val=human?humanSize(sum):String(Math.ceil(sum/1024));
io.stdout.writeText(`${val}\t${t}\n`);
}
}
return 0;
},
async df(args,state,io){
const human=args.some(a=>a.includes('h'));
const used=state.vfs.memfs.usedBytes;
const total=state.vfs.memfs.maxBytes;
const avail=Math.max(0,total-used);
const pct=Math.round((used/total)*100);
const fmt=(b)=>human?humanSize(b):String(Math.ceil(b/1024));
io.stdout.writeText('Filesystem      Size  Used Avail Use% Mounted on\n');
io.stdout.writeText(`memfs          ${fmt(total).padStart(5)} ${fmt(used).padStart(5)} ${fmt(avail).padStart(5)} ${String(pct).padStart(3)}% /tmp\n`);
if(state.vfs.filesAllowed){
io.stdout.writeText('webdav             -     -     -    - /var/minis\n');
}
if(state.vfs.remoteFs&&state.vfs.remoteFs.configured){
io.stdout.writeText('ssh                -     -     -    - /remote\n');
}
return 0;
},
};
}

// ==== src/commands/text.js ====
function escapeRegex(s){
return String(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
}
function unescapeEcho(str){
let out='';
for(let i=0;i<str.length;i++){
if(str[i]==='\\'&&i+1<str.length){
const c=str[++i];
if(c==='n')out+='\n';
else if(c==='r')out+='\r';
else if(c==='t')out+='\t';
else if(c==='b')out+='\b';
else if(c==='f')out+='\f';
else if(c==='v')out+='\v';
else if(c==='a')out+='\x07';
else if(c==='e'||c==='E')out+='\x1b';
else if(c==='\\')out+='\\';
else if(c==='c')return{text:out,stop:true};
else if(c==='x'){
const h=str.slice(i+1,i+3).match(/^[0-9a-fA-F]{1,2}/);
if(h){out+=String.fromCharCode(parseInt(h[0],16));i+=h[0].length;}
else out+='\\x';
}else if(c==='0'){
const o=str.slice(i+1,i+4).match(/^[0-7]{1,3}/);
if(o){out+=String.fromCharCode(parseInt(o[0],8)&255);i+=o[0].length;}
else out+='\0';
}else out+='\\'+c;
}else out+=str[i];
}
return{text:out,stop:false};
}
function formatPrintf(fmt,values){
let vi=0;
const nextVal=()=>(vi<values.length?values[vi++]:'');
const apply=(f)=>{
let out='';
for(let i=0;i<f.length;i++){
if(f[i]==='\\'&&i+1<f.length){
const c=f[++i];
if(c==='n')out+='\n';
else if(c==='r')out+='\r';
else if(c==='t')out+='\t';
else if(c==='\\')out+='\\';
else if(c==='"')out+='"';
else out+='\\'+c;
continue;
}
if(f[i]!=='%'){out+=f[i];continue;}
if(f[i+1]==='%'){out+='%';i++;continue;}
const m=/^%([-+ 0]*)(\d*)(?:\.(\d*))?([sdifuxXocb])/.exec(f.slice(i));
if(!m){out+=f[i];continue;}
i+=m[0].length-1;
const flags=m[1],width=m[2]?parseInt(m[2],10):0,prec=m[3]!==undefined?parseInt(m[3]||'0',10):null,spec=m[4];
const raw=nextVal();
let s;
if(spec==='s'){
s=String(raw);
if(prec!==null)s=s.slice(0,prec);
}else if(spec==='b'){
s=unescapeEcho(String(raw)).text;
}else if(spec==='c'){
s=String(raw).slice(0,1);
}else if(spec==='d'||spec==='i'){
const n=Math.trunc(Number(raw)||0);
s=String(n);
if(flags.includes('+')&&n>=0)s='+'+s;
}else if(spec==='u'){
s=String((Math.trunc(Number(raw)||0))>>>0);
}else if(spec==='x'||spec==='X'){
s=((Math.trunc(Number(raw)||0))>>>0).toString(16);
if(spec==='X')s=s.toUpperCase();
}else if(spec==='o'){
s=((Math.trunc(Number(raw)||0))>>>0).toString(8);
}else if(spec==='f'){
s=(Number(raw)||0).toFixed(prec!==null?prec:6);
}
if(width>s.length){
const pad=flags.includes('0')&&!flags.includes('-')&&spec!=='s'?'0':' ';
s=flags.includes('-')?s.padEnd(width,' '):s.padStart(width,pad);
}
out+=s;
}
return out;
};
let total=apply(fmt);
while(vi<values.length&&vi>0){
const before=vi;
total+=apply(fmt);
if(vi===before)break;
}
return total;
}
async function runSearch({isRg,defaultFixed=false},args,state,io){
let ignoreCase=false,smartCase=false,fixed=defaultFixed,word=false,invert=false;
let lineNum=isRg,noLineNum=false,filesOnly=false,filesMode=false,countOnly=false;
let onlyMatch=false,quiet=false,recursive=isRg,hidden=false,noIgnore=false;
let jsonOut=false,forceFilename=false,noFilename=false;
let afterCtx=0,beforeCtx=0,maxCount=Infinity;
const patterns=[],globs=[],targets=[];
let endOpts=false;
const cmdName=isRg?'rg':'grep';
for(let i=0;i<args.length;i++){
const a=args[i];
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&a.startsWith('--')){
if(a==='--ignore-case')ignoreCase=true;
else if(a==='--smart-case')smartCase=true;
else if(a==='--fixed-strings')fixed=true;
else if(a==='--word-regexp')word=true;
else if(a==='--invert-match')invert=true;
else if(a==='--line-number'){lineNum=true;noLineNum=false;}
else if(a==='--no-line-number'){noLineNum=true;lineNum=false;}
else if(a==='--files-with-matches')filesOnly=true;
else if(a==='--files')filesMode=true;
else if(a==='--count')countOnly=true;
else if(a==='--only-matching')onlyMatch=true;
else if(a==='--quiet'||a==='--silent')quiet=true;
else if(a==='--hidden')hidden=true;
else if(a==='--no-ignore')noIgnore=true;
else if(a==='--json')jsonOut=true;
else if(a==='--with-filename')forceFilename=true;
else if(a==='--no-filename')noFilename=true;
else if(a==='--no-heading'||a.startsWith('--color=')){}
else if(a==='--color'){i++;}
else if(a==='--glob')globs.push(args[++i]||'');
else if(a.startsWith('--glob='))globs.push(a.slice(7));
else if(a==='--max-count')maxCount=parseInt(args[++i]||'0',10)||Infinity;
else if(a.startsWith('--max-count='))maxCount=parseInt(a.slice(12),10)||Infinity;
else if(a==='--regexp')patterns.push(args[++i]||'');
else if(a.startsWith('--regexp='))patterns.push(a.slice(9));
else return badOpt(io,cmdName,a,2);
continue;
}
if(!endOpts&&a.startsWith('-')&&a.length>1){
const rest=a.slice(1);
for(let k=0;k<rest.length;k++){
const c=rest[k];
if(c==='i')ignoreCase=true;
else if(c==='S')smartCase=true;
else if(c==='F')fixed=true;
else if(c==='E'||c==='P'){}
else if(c==='w')word=true;
else if(c==='v')invert=true;
else if(c==='n'){lineNum=true;noLineNum=false;}
else if(c==='N'){noLineNum=true;lineNum=false;}
else if(c==='l')filesOnly=true;
else if(c==='c')countOnly=true;
else if(c==='o')onlyMatch=true;
else if(c==='q')quiet=true;
else if(c==='r'||c==='R')recursive=true;
else if(c==='H')forceFilename=true;
else if(c==='h')noFilename=true;
else if(c==='e'){patterns.push(rest.slice(k+1)||args[++i]||'');break;}
else if(c==='g'){globs.push(rest.slice(k+1)||args[++i]||'');break;}
else if(c==='m'){maxCount=parseInt(rest.slice(k+1)||args[++i]||'0',10)||Infinity;break;}
else if(c==='A'){afterCtx=parseInt(rest.slice(k+1)||args[++i]||'0',10)||0;break;}
else if(c==='B'){beforeCtx=parseInt(rest.slice(k+1)||args[++i]||'0',10)||0;break;}
else if(c==='C'){const n=parseInt(rest.slice(k+1)||args[++i]||'0',10)||0;afterCtx=n;beforeCtx=n;break;}
else return badOpt(io,cmdName,'-'+c,2);
}
}else{
if(!filesMode&&!patterns.length)patterns.push(a);
else targets.push(a);
}
}
if(!filesMode&&!patterns.length){
io.stderr.writeText(`${isRg?'rg':'grep'}: missing pattern\n`);
return 2;
}
let re=null;
if(!filesMode){
const combined=patterns.map(p=>(fixed?escapeRegex(p):p)).join('|');
const expr=word?`\\b(?:${combined})\\b`:combined;
const effIgnore=ignoreCase||(smartCase&&!/[A-Z]/.test(patterns.join('')));
try{
re=new RegExp(expr,effIgnore?'gi':'g');
}catch(e){
io.stderr.writeText(`${isRg?'rg':'grep'}: invalid regex: ${e.message}\n`);
return 2;
}
}
const includeGlobs=[],excludeGlobs=[];
for(const g of globs){
if(g.startsWith('!'))excludeGlobs.push(globToRegExp(g.slice(1)));
else includeGlobs.push(globToRegExp(g));
}
const ignoreDirs=new Set(['.git','node_modules','.DS_Store']);
const useStdin=!filesMode&&targets.length===0&&(io.stdin.length>0||!isRg);
const filesToScan=[];
let hadError=false;
const collect=async(fullPath,dispPath,allowRemote)=>{
await state.guard.tick();
const st=await state.vfs.stat(fullPath);
if(!st){
io.stderr.writeText(`${isRg?'rg':'grep'}: ${dispPath}: No such file or directory\n`);
hadError=true;
return;
}
if(st.isDir){
if(!recursive){
io.stderr.writeText(`${isRg?'rg':'grep'}: ${dispPath}: Is a directory\n`);
hadError=true;
return;
}
let entries;
try{entries=await state.vfs.readdir(fullPath);}catch{return;}
entries.sort((a,b)=>a.name.localeCompare(b.name));
for(const e of entries){
if(isRg&&!hidden&&e.name.startsWith('.'))continue;
if(isRg&&!noIgnore&&e.isDir&&ignoreDirs.has(e.name))continue;
const cf=fullPath==='/'?'/'+e.name:fullPath+'/'+e.name;
if(!allowRemote&&cf==='/remote')continue;
const cd=dispPath==='.'?e.name:(dispPath==='/'?'/'+e.name:dispPath.replace(/\/$/,'')+'/'+e.name);
if(e.isDir){
await collect(cf,cd,allowRemote);
}else{
if(excludeGlobs.some(gr=>gr.test(e.name)||gr.test(cd)))continue;
if(includeGlobs.length&&!includeGlobs.some(gr=>gr.test(e.name)||gr.test(cd)))continue;
filesToScan.push({full:cf,disp:cd});
}
}
}else{
filesToScan.push({full:fullPath,disp:dispPath});
}
};
if(!useStdin){
const roots=targets.length?targets:['.'];
const rfs=state.vfs.remoteFs;
if(!jsonOut&&recursive&&rfs&&rfs.configured&&typeof rfs.searchRemote==='function'){
const rootPairs=roots.filter(r=>r!=='-').map(r=>({raw:r,norm:normalizePath(r,state.cwd,state.home)}));
const allRemote=rootPairs.length===roots.length&&rootPairs.length>0&&rootPairs.every(p=>p.norm==='/remote'||p.norm.startsWith('/remote/'));
if(allRemote){
let remoteMatched=false;
let remoteErr=false;
let didFallback=false;
for(const p of rootPairs){
const rootRel=p.norm==='/remote'?'/':p.norm.slice('/remote'.length);
try{
const res=await rfs.searchRemote(rootRel,p.raw,{
isRg,patterns,fixed,ignoreCase,smartCase,word,invert,
lineNum,noLineNum,filesOnly,filesMode,countOnly,onlyMatch,
quiet,hidden,noIgnore,globs,afterCtx,beforeCtx,maxCount,
forceFilename,noFilename,multiTarget:rootPairs.length>1,
},io);
if(res&&res.fallback){didFallback=true;break;}
if(res&&res.matched){
remoteMatched=true;
if(quiet)return 0;
}
if(res&&res.hadError)remoteErr=true;
}catch(e){
if(e&&e.name==='AbortExecError')throw e;
io.stderr.writeText(`${isRg?'rg':'grep'}: ${e.message}\n`);
remoteErr=true;
}
}
if(!didFallback){
return remoteMatched?0:(remoteErr?2:1);
}
}
}
for(const r of roots){
if(r==='-'){
filesToScan.push({full:null,disp:'(standard input)'});
}else{
const rootNorm=normalizePath(r,state.cwd,state.home);
const allowRemote=rootNorm==='/remote'||rootNorm.startsWith('/remote/');
await collect(rootNorm,r,allowRemote);
}
}
}else{
filesToScan.push({full:null,disp:'(standard input)'});
}
if(filesMode){
for(const f of filesToScan)io.stdout.writeText(f.disp+'\n');
return filesToScan.length?0:1;
}
const showFilename=forceFilename||(!noFilename&&(filesToScan.length>1||(isRg&&!useStdin&&targets.length!==1)||(isRg&&filesToScan.length===1&&filesToScan[0].full&&(targets.length===0||(await state.vfs.stat(normalizePath(targets[0],state.cwd,state.home)))?.isDir))));
let anyMatch=false;
for(const item of filesToScan){
await state.guard.tick();
let bytes;
if(item.full===null)bytes=io.stdin;
else{
try{bytes=await state.vfs.readFile(item.full);}catch(e){
io.stderr.writeText(`${isRg?'rg':'grep'}: ${e.message}\n`);
hadError=true;
continue;
}
}
if(isRg&&looksBinary(bytes))continue;
const text=utf8Decode(bytes);
const lines=splitLinesPreserve(text);
const matchedIdx=new Set();
const matchInfo=new Map();
let count=0;
for(let li=0;li<lines.length;li++){
if((li&255)===0)await state.guard.tick();
const line=lines[li];
re.lastIndex=0;
const matches=[];
let m;
if(onlyMatch&&!invert){
while((m=re.exec(line))!==null){
matches.push(m[0]);
if(m[0].length===0)re.lastIndex++;
}
}else{
const hit=re.test(line);
if(hit)matches.push(line);
}
const isMatch=invert?matches.length===0:matches.length>0;
if(isMatch){
count++;
anyMatch=true;
if(quiet)return 0;
if(filesOnly){
io.stdout.writeText(item.disp+'\n');
break;
}
matchedIdx.add(li);
matchInfo.set(li,matches);
if(count>=maxCount)break;
}
}
if(filesOnly)continue;
if(countOnly){
if(count>0||!isRg){
io.stdout.writeText((showFilename?`${item.disp}:`:'')+count+'\n');
}
continue;
}
if(!matchedIdx.size)continue;
const emit=new Set();
for(const idx of matchedIdx){
const lo=Math.max(0,idx-beforeCtx);
const hi=Math.min(lines.length-1,idx+afterCtx);
for(let j=lo;j<=hi;j++)emit.add(j);
}
const sorted=Array.from(emit).sort((a,b)=>a-b);
for(let s=0;s<sorted.length;s++){
const li=sorted[s];
if(s>0&&sorted[s]>sorted[s-1]+1&&(beforeCtx>0||afterCtx>0)){
io.stdout.writeText('--\n');
}
const isDirect=matchedIdx.has(li);
const sep=isDirect?':':'-';
const prefix=(showFilename?`${item.disp}${sep}`:'')+(lineNum&&!noLineNum?`${li+1}${sep}`:'');
if(jsonOut&&isDirect){
io.stdout.writeText(JSON.stringify({
type:'match',
data:{path:{text:item.disp},lines:{text:lines[li]+'\n'},line_number:li+1},
})+'\n');
}else if(onlyMatch&&isDirect&&!invert){
for(const sub of matchInfo.get(li))io.stdout.writeText(prefix+sub+'\n');
}else{
io.stdout.writeText(prefix+lines[li]+'\n');
}
}
}
return anyMatch?0:(hadError?2:1);
}
function parseSedCommands(script){
const cmds=[];
let i=0;
const n=script.length;
const skipWs=()=>{while(i<n&&/[ \t;\n]/.test(script[i]))i++;};
const readAddr=()=>{
skipWs();
if(i>=n)return null;
if(script[i]==='$'){i++;return{t:'last'};}
if(/[0-9]/.test(script[i])){
let j=i;
while(j<n&&/[0-9]/.test(script[j]))j++;
const num=parseInt(script.slice(i,j),10);
i=j;
return{t:'num',v:num};
}
if(script[i]==='/'){
let j=i+1,pat='';
while(j<n&&script[j]!=='/'){
if(script[j]==='\\'&&j+1<n){pat+=script[j]+script[j+1];j+=2;}
else pat+=script[j++];
}
i=j+1;
try{return{t:'re',v:new RegExp(pat)};}
catch(e){throw new Error(`sed: invalid address regex '${pat}': ${e.message}`);}
}
return null;
};
const readDelim=(delim)=>{
let out='';
while(i<n&&script[i]!==delim){
if(script[i]==='\\'&&i+1<n){
const nx=script[i+1];
if(nx===delim){out+=delim;i+=2;}
else if(nx==='n'){out+='\n';i+=2;}
else if(nx==='t'){out+='\t';i+=2;}
else{out+='\\'+nx;i+=2;}
}else out+=script[i++];
}
if(i<n&&script[i]===delim)i++;
return out;
};
while(i<n){
skipWs();
if(i>=n)break;
if(script[i]==='#'){while(i<n&&script[i]!=='\n')i++;continue;}
const a1=readAddr();
let a2=null;
skipWs();
if(script[i]===','){i++;a2=readAddr();}
skipWs();
let negate=false;
if(script[i]==='!'){negate=true;i++;skipWs();}
if(i>=n)break;
const op=script[i++];
if(op==='s'){
const delim=script[i++];
const pat=readDelim(delim);
const rep=readDelim(delim);
let flags='';
while(i<n&&/[gipI0-9]/.test(script[i]))flags+=script[i++];
cmds.push({a1,a2,negate,op:'s',pat,rep,flags,active:false});
}else if(op==='y'){
const delim=script[i++];
const from=readDelim(delim);
const to=readDelim(delim);
cmds.push({a1,a2,negate,op:'y',from,to,active:false});
}else if(op==='p'||op==='d'||op==='q'||op==='='){
cmds.push({a1,a2,negate,op,active:false});
}else if(op==='a'||op==='i'||op==='c'){
if(script[i]==='\\')i++;
if(script[i]==='\n')i++;
let end=script.indexOf('\n',i);
if(end<0)end=n;
const text=script.slice(i,end);
i=end+1;
cmds.push({a1,a2,negate,op,text,active:false});
}else{
throw new Error(`sed: unsupported command '${op}' (run 'sed --help' or use 'js -e')`);
}
}
return cmds;
}
function sedMatchAddr(addr,line,lineNo,isLast){
if(!addr)return true;
if(addr.t==='num')return lineNo===addr.v;
if(addr.t==='last')return isLast;
if(addr.t==='re')return addr.v.test(line);
return false;
}
function applySedReplacement(rep,match,groups){
let out='';
for(let i=0;i<rep.length;i++){
if(rep[i]==='&')out+=match;
else if(rep[i]==='\\'&&i+1<rep.length){
const nx=rep[++i];
if(nx>='1'&&nx<='9')out+=groups[parseInt(nx,10)-1]??'';
else if(nx==='n')out+='\n';
else if(nx==='t')out+='\t';
else out+=nx;
}else out+=rep[i];
}
return out;
}
function parseAwkProgram(src){
const rules=[];
let i=0;
const n=src.length;
const skipWs=()=>{while(i<n&&/[\s;]/.test(src[i]))i++;};
while(i<n){
skipWs();
if(i>=n)break;
let pat='';
while(i<n&&src[i]!=='{'){
if(src[i]==='"'){
pat+=src[i++];
while(i<n&&src[i]!=='"'){
if(src[i]==='\\')pat+=src[i++];
pat+=src[i++];
}
if(i<n)pat+=src[i++];
}else if(src[i]==='/'){
pat+=src[i++];
while(i<n&&src[i]!=='/'){
if(src[i]==='\\')pat+=src[i++];
pat+=src[i++];
}
if(i<n)pat+=src[i++];
}else pat+=src[i++];
}
pat=pat.trim();
let body='{ print $0 }';
if(i<n&&src[i]==='{'){
let depth=0,start=i;
while(i<n){
if(src[i]==='"'){
i++;
while(i<n&&src[i]!=='"'){if(src[i]==='\\')i++;i++;}
}else if(src[i]==='{')depth++;
else if(src[i]==='}'){depth--;if(depth===0){i++;break;}}
i++;
}
body=src.slice(start+1,i-1);
}
rules.push({pat,body});
}
return rules;
}
function splitAwkFields(line,fs){
if(fs===' '){
const trimmed=line.trim();
return trimmed?trimmed.split(/[ \t]+/):[];
}
if(fs.length===1)return line.split(fs);
return line.split(new RegExp(fs));
}
function evalAwkExpr(expr,env){
const s=expr.trim();
if(!s)return'';
if(/^"(?:[^"\\]|\\.)*"$/.test(s)){
return unescapeEcho(s.slice(1,-1)).text;
}
if(/^-?[0-9]+(?:\.[0-9]+)?$/.test(s))return Number(s);
if(/^\/.*\/$/.test(s))return new RegExp(s.slice(1,-1)).test(env.fields[0]||'')?1:0;
const splitTop=(str,ops)=>{
let depth=0,inStr=false;
for(let i=str.length-1;i>=0;i--){
const c=str[i];
if(c==='"'&&str[i-1]!=='\\'){inStr=!inStr;continue;}
if(inStr)continue;
if(c===')'||c===']')depth++;
else if(c==='('||c==='[')depth--;
else if(depth===0){
for(const op of ops){
if(str.slice(i-op.length+1,i+1)===op){
const left=str.slice(0,i-op.length+1).trim();
const right=str.slice(i+1).trim();
if(left&&right)return{op,left,right};
}
}
}
}
return null;
};
let sp;
if((sp=splitTop(s,['||'])))return(evalAwkExpr(sp.left,env)||evalAwkExpr(sp.right,env))?1:0;
if((sp=splitTop(s,['&&'])))return(evalAwkExpr(sp.left,env)&&evalAwkExpr(sp.right,env))?1:0;
if((sp=splitTop(s,['!~','~']))){
const lhs=String(evalAwkExpr(sp.left,env));
const rhsRaw=sp.right.trim();
const re=/^\/.*\/$/.test(rhsRaw)?new RegExp(rhsRaw.slice(1,-1)):new RegExp(String(evalAwkExpr(rhsRaw,env)));
const ok=re.test(lhs);
return(sp.op==='~'?ok:!ok)?1:0;
}
if((sp=splitTop(s,['==','!=','<=','>=','<','>']))){
const a=evalAwkExpr(sp.left,env),b=evalAwkExpr(sp.right,env);
const numBoth=typeof a==='number'&&typeof b==='number';
const cmpA=numBoth?a:String(a),cmpB=numBoth?b:String(b);
if(sp.op==='==')return cmpA===cmpB?1:0;
if(sp.op==='!=')return cmpA!==cmpB?1:0;
if(sp.op==='<')return cmpA<cmpB?1:0;
if(sp.op==='<=')return cmpA<=cmpB?1:0;
if(sp.op==='>')return cmpA>cmpB?1:0;
return cmpA>=cmpB?1:0;
}
if((sp=splitTop(s,['+','-']))){
const a=Number(evalAwkExpr(sp.left,env))||0,b=Number(evalAwkExpr(sp.right,env))||0;
return sp.op==='+'?a+b:a-b;
}
if((sp=splitTop(s,['*','/','%']))){
const a=Number(evalAwkExpr(sp.left,env))||0,b=Number(evalAwkExpr(sp.right,env))||0;
return sp.op==='*'?a*b:sp.op==='/'?(b?a/b:0):(b?a%b:0);
}
if(s.startsWith('!'))return evalAwkExpr(s.slice(1),env)?0:1;
if(s.startsWith('(')&&s.endsWith(')'))return evalAwkExpr(s.slice(1,-1),env);
if(s.startsWith('$')){
const idx=Math.trunc(Number(evalAwkExpr(s.slice(1),env))||0);
return idx>=0&&idx<env.fields.length?env.fields[idx]:'';
}
const fnM=/^([A-Za-z_][A-Za-z0-9_]*)\(([\s\S]*)\)$/.exec(s);
if(fnM){
const fn=fnM[1];
const argList=splitAwkArgs(fnM[2]).map(a=>evalAwkExpr(a,env));
if(fn==='length')return String(argList.length?argList[0]:env.fields[0]||'').length;
if(fn==='tolower')return String(argList[0]??'').toLowerCase();
if(fn==='toupper')return String(argList[0]??'').toUpperCase();
if(fn==='int')return Math.trunc(Number(argList[0])||0);
if(fn==='index')return String(argList[0]??'').indexOf(String(argList[1]??''))+1;
if(fn==='substr'){
const str=String(argList[0]??''),st=Math.max(1,Math.trunc(Number(argList[1])||1))-1;
return argList.length>=3?str.slice(st,st+Math.max(0,Math.trunc(Number(argList[2])||0))):str.slice(st);
}
if(fn==='sprintf')return formatPrintf(String(argList[0]??''),argList.slice(1));
if(fn==='gsub'||fn==='sub'){
const rawArgs=splitAwkArgs(fnM[2]);
const patRaw=rawArgs[0].trim();
const pat=/^\/.*\/$/.test(patRaw)?patRaw.slice(1,-1):String(evalAwkExpr(patRaw,env));
const rep=String(evalAwkExpr(rawArgs[1]||'""',env));
const targetName=(rawArgs[2]||'$0').trim();
const targetVal=String(evalAwkExpr(targetName,env));
let count=0;
const replaced=targetVal.replace(new RegExp(pat,fn==='gsub'?'g':''),()=>{count++;return rep;});
if(targetName==='$0')env.setLine(replaced);
else if(/^[A-Za-z_][A-Za-z0-9_]*$/.test(targetName))env.vars[targetName]=replaced;
return count;
}
}
const arrM=/^([A-Za-z_][A-Za-z0-9_]*)\[([\s\S]+)\]$/.exec(s);
if(arrM){
const arr=env.arrays[arrM[1]]||{};
const k=String(evalAwkExpr(arrM[2],env));
return Object.prototype.hasOwnProperty.call(arr,k)?arr[k]:'';
}
if(/^[A-Za-z_][A-Za-z0-9_]*$/.test(s)){
return Object.prototype.hasOwnProperty.call(env.vars,s)?env.vars[s]:'';
}
return s;
}
function splitAwkArgs(str){
const out=[];
let cur='',depth=0,inStr=false;
for(let i=0;i<str.length;i++){
const c=str[i];
if(c==='"'&&str[i-1]!=='\\'){inStr=!inStr;cur+=c;continue;}
if(!inStr){
if(c==='('||c==='[')depth++;
else if(c===')'||c===']')depth--;
else if(c===','&&depth===0){out.push(cur.trim());cur='';continue;}
}
cur+=c;
}
if(cur.trim())out.push(cur.trim());
return out;
}
function splitAwkStmts(body){
const out=[];
let cur='',depth=0,inStr=false;
for(let i=0;i<body.length;i++){
const c=body[i];
if(c==='"'&&body[i-1]!=='\\'){inStr=!inStr;cur+=c;continue;}
if(!inStr){
if(c==='('||c==='{')depth++;
else if(c===')'||c==='}')depth--;
else if((c===';'||c==='\n')&&depth===0){
if(cur.trim())out.push(cur.trim());
cur='';
continue;
}
}
cur+=c;
}
if(cur.trim())out.push(cur.trim());
return out;
}
function execAwkBlock(body,env,io){
for(const stmt of splitAwkStmts(body)){
const st=stmt.trim();
if(!st)continue;
const forIn=/^for\s*\(\s*([A-Za-z_]\w*)\s+in\s+([A-Za-z_]\w*)\s*\)\s*(?:\{([\s\S]*)\}|([\s\S]+))$/.exec(st);
if(forIn){
const kVar=forIn[1],arr=env.arrays[forIn[2]]||{},inner=forIn[3]??forIn[4];
for(const k of Object.keys(arr)){
env.vars[kVar]=k;
execAwkBlock(inner,env,io);
}
continue;
}
const ifM=/^if\s*\(([^)]+)\)\s*([\s\S]+)$/.exec(st);
if(ifM){
if(evalAwkExpr(ifM[1],env)){
const inner=ifM[2].trim();
execAwkBlock(inner.startsWith('{')&&inner.endsWith('}')?inner.slice(1,-1):inner,env,io);
}
continue;
}
if(st==='print'){
io.stdout.writeText((env.fields[0]??'')+env.vars.ORS);
continue;
}
if(/^print\s+/.test(st)){
const rest=st.replace(/^print\s+/,'');
const parts=splitAwkArgs(rest).map(a=>String(evalAwkExpr(a,env)));
io.stdout.writeText(parts.join(env.vars.OFS)+env.vars.ORS);
continue;
}
if(/^printf\s+/.test(st)){
const rest=st.replace(/^printf\s+/,'');
const parts=splitAwkArgs(rest).map(a=>evalAwkExpr(a,env));
io.stdout.writeText(formatPrintf(String(parts[0]??''),parts.slice(1)));
continue;
}
const arrOp=/^([A-Za-z_]\w*)\[([^\]]+)\]\s*(\+\+|--|\+=|-=|=)\s*([\s\S]*)$/.exec(st);
if(arrOp){
const name=arrOp[1],key=String(evalAwkExpr(arrOp[2],env)),op=arrOp[3],rhs=arrOp[4];
if(!env.arrays[name])env.arrays[name]={};
const cur=Number(env.arrays[name][key])||0;
if(op==='++')env.arrays[name][key]=cur+1;
else if(op==='--')env.arrays[name][key]=cur-1;
else if(op==='+=')env.arrays[name][key]=cur+(Number(evalAwkExpr(rhs,env))||0);
else if(op==='-=')env.arrays[name][key]=cur-(Number(evalAwkExpr(rhs,env))||0);
else env.arrays[name][key]=evalAwkExpr(rhs,env);
continue;
}
const varOp=/^([A-Za-z_]\w*)\s*(\+\+|--|\+=|-=|\*=|\/=|=)\s*([\s\S]*)$/.exec(st);
if(varOp){
const name=varOp[1],op=varOp[2],rhs=varOp[3];
const cur=Number(env.vars[name])||0;
if(op==='++')env.vars[name]=cur+1;
else if(op==='--')env.vars[name]=cur-1;
else if(op==='+=')env.vars[name]=cur+(Number(evalAwkExpr(rhs,env))||0);
else if(op==='-=')env.vars[name]=cur-(Number(evalAwkExpr(rhs,env))||0);
else if(op==='*=')env.vars[name]=cur*(Number(evalAwkExpr(rhs,env))||0);
else if(op==='/=')env.vars[name]=cur/(Number(evalAwkExpr(rhs,env))||1);
else env.vars[name]=evalAwkExpr(rhs,env);
continue;
}
evalAwkExpr(st,env);
}
}
function expandTrSet(spec){
let s=spec
.replace(/\[:lower:\]/g,'a-z')
.replace(/\[:upper:\]/g,'A-Z')
.replace(/\[:digit:\]/g,'0-9')
.replace(/\[:alnum:\]/g,'0-9A-Za-z')
.replace(/\[:alpha:\]/g,'A-Za-z')
.replace(/\[:space:\]/g,' \t\n\r\v\f')
.replace(/\[:blank:\]/g,' \t');
s=unescapeEcho(s).text;
const out=[];
for(let i=0;i<s.length;i++){
if(i+2<s.length&&s[i+1]==='-'){
const a=s.charCodeAt(i),b=s.charCodeAt(i+2);
for(let c=a;c<=b;c++)out.push(String.fromCharCode(c));
i+=2;
}else{
out.push(s[i]);
}
}
return out;
}
function computeLineDiff(aLines,bLines,{ignoreCase=false,ignoreSpace=false}={}){
const norm=(l)=>{
let r=l;
if(ignoreSpace)r=r.replace(/\s+/g,' ').trim();
if(ignoreCase)r=r.toLowerCase();
return r;
};
const aNorm=aLines.map(norm),bNorm=bLines.map(norm);
const m=aLines.length,n=bLines.length;
if(m*n>2000000){
const ops=[];
for(let i=0;i<Math.max(m,n);i++){
if(i<m&&i<n&&aNorm[i]===bNorm[i])ops.push({t:' ',l:aLines[i]});
else{
if(i<m)ops.push({t:'-',l:aLines[i]});
if(i<n)ops.push({t:'+',l:bLines[i]});
}
}
return ops;
}
const dp=new Int32Array((m+1)*(n+1));
const w=n+1;
for(let i=m-1;i>=0;i--){
for(let j=n-1;j>=0;j--){
dp[i*w+j]=aNorm[i]===bNorm[j]
?dp[(i+1)*w+(j+1)]+1
:Math.max(dp[(i+1)*w+j],dp[i*w+(j+1)]);
}
}
const ops=[];
let i=0,j=0;
while(i<m&&j<n){
if(aNorm[i]===bNorm[j]){ops.push({t:' ',l:aLines[i]});i++;j++;}
else if(dp[(i+1)*w+j]>=dp[i*w+(j+1)]){ops.push({t:'-',l:aLines[i++]});}
else{ops.push({t:'+',l:bLines[j++]});}
}
while(i<m)ops.push({t:'-',l:aLines[i++]});
while(j<n)ops.push({t:'+',l:bLines[j++]});
return ops;
}
function createTextCommands(){
return{
async echo(args,state,io){
let noNl=false,interp=false;
let idx=0;
while(idx<args.length&&/^-[neE]+$/.test(args[idx])){
for(const c of args[idx].slice(1)){
if(c==='n')noNl=true;
else if(c==='e')interp=true;
else if(c==='E')interp=false;
}
idx++;
}
const joined=args.slice(idx).join(' ');
if(interp){
const res=unescapeEcho(joined);
io.stdout.writeText(res.text+(noNl||res.stop?'':'\n'));
}else{
io.stdout.writeText(joined+(noNl?'':'\n'));
}
return 0;
},
async printf(args,state,io){
if(!args.length)return 0;
io.stdout.writeText(formatPrintf(args[0],args.slice(1)));
return 0;
},
async rg(args,state,io){
return await runSearch({isRg:true},args,state,io);
},
async grep(args,state,io){
return await runSearch({isRg:false},args,state,io);
},
async egrep(args,state,io){
return await runSearch({isRg:false},args,state,io);
},
async fgrep(args,state,io){
return await runSearch({isRg:false,defaultFixed:true},args,state,io);
},
async sed(args,state,io){
let quiet=false,inPlace=false,endOpts=false;
const scripts=[],files=[];
for(let i=0;i<args.length;i++){
const a=args[i];
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&(a==='-n'||a==='--quiet'||a==='--silent'))quiet=true;
else if(!endOpts&&(a==='-E'||a==='-r'||a==='--regexp-extended')){}
else if(!endOpts&&(a==='-i'||a.startsWith('-i')))inPlace=true;
else if(!endOpts&&a==='-e')scripts.push(args[++i]||'');
else if(!endOpts&&a.startsWith('-e'))scripts.push(a.slice(2));
else if(!endOpts&&a.startsWith('-')&&a.length>1)return badOpt(io,'sed',a,1,true);
else{
if(!scripts.length)scripts.push(a);
else files.push(a);
}
}
if(!scripts.length){io.stderr.writeText('sed: missing script\n');return 1;}
let cmds;
try{
cmds=parseSedCommands(scripts.join('\n'));
}catch(e){
io.stderr.writeText(e.message+'\n');
return 1;
}
const runOnText=async(text)=>{
const lines=splitLinesPreserve(text);
const out=[];
for(const c of cmds)c.active=false;
for(let idx=0;idx<lines.length;idx++){
if((idx&255)===0)await state.guard.tick();
const lineNo=idx+1;
const isLast=idx===lines.length-1;
let pat=lines[idx];
let deleted=false;
let quit=false;
const afterAppend=[];
for(const c of cmds){
let matches=false;
if(!c.a1)matches=true;
else if(!c.a2)matches=sedMatchAddr(c.a1,pat,lineNo,isLast);
else{
if(!c.active&&sedMatchAddr(c.a1,pat,lineNo,isLast))c.active=true;
if(c.active){
matches=true;
if(sedMatchAddr(c.a2,pat,lineNo,isLast))c.active=false;
}
}
if(c.negate)matches=!matches;
if(!matches)continue;
if(c.op==='d'){deleted=true;break;}
if(c.op==='p')out.push(pat);
if(c.op==='=')out.push(String(lineNo));
if(c.op==='i')out.push(c.text);
if(c.op==='a')afterAppend.push(c.text);
if(c.op==='c'){out.push(c.text);deleted=true;break;}
if(c.op==='q'){quit=true;break;}
if(c.op==='y'){
let nextP='';
for(const ch of pat){
const pIdx=c.from.indexOf(ch);
nextP+=pIdx>=0&&pIdx<c.to.length?c.to[pIdx]:ch;
}
pat=nextP;
}
if(c.op==='s'){
const gFlag=c.flags.includes('g')?'g':'';
const iFlag=(c.flags.includes('i')||c.flags.includes('I'))?'i':'';
let re;
try{re=new RegExp(c.pat,gFlag+iFlag);}
catch(e){throw new Error(`sed: invalid regex '${c.pat}': ${e.message}`);}
let didSub=false;
pat=pat.replace(re,(...mArgs)=>{
didSub=true;
return applySedReplacement(c.rep,mArgs[0],mArgs.slice(1,-2));
});
if(didSub&&c.flags.includes('p'))out.push(pat);
}
}
if(!deleted&&!quiet)out.push(pat);
for(const a of afterAppend)out.push(a);
if(quit)break;
}
return out.length?out.join('\n')+'\n':'';
};
const targets=files.length?files:['-'];
for(const f of targets){
let data;
try{
data=f==='-'?io.stdin:await state.vfs.readFile(f,state.cwd,state.home);
}catch(e){
io.stderr.writeText(`sed: ${e.message}\n`);
return 1;
}
let res;
try{
res=await runOnText(utf8Decode(data));
}catch(e){
io.stderr.writeText(`${e.message}\n`);
return 1;
}
if(inPlace&&f!=='-'){
try{
await state.vfs.writeFile(f,utf8Encode(res),{cwd:state.cwd,home:state.home});
}catch(e){
io.stderr.writeText(`sed: ${e.message}\n`);
return 1;
}
}else{
io.stdout.writeText(res);
}
}
return 0;
},
async awk(args,state,io){
let fs=' ',endOpts=false;
const initVars=Object.create(null);
let prog=null;
const files=[];
for(let i=0;i<args.length;i++){
const a=args[i];
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&a==='-F')fs=args[++i]??' ';
else if(!endOpts&&a.startsWith('-F'))fs=a.slice(2);
else if(!endOpts&&(a==='-v'||a.startsWith('-v'))){
const kv=a.length>2?a.slice(2):(args[++i]||'');
const eq=kv.indexOf('=');
if(eq>0)initVars[kv.slice(0,eq)]=kv.slice(eq+1);
}else if(!endOpts&&a.startsWith('-')&&a.length>1)return badOpt(io,'awk',a,1,true);
else{
if(prog===null)prog=a;
else files.push(a);
}
}
if(prog===null){io.stderr.writeText('awk: missing program\n');return 1;}
try{
const rules=parseAwkProgram(prog);
const env={
vars:Object.assign(Object.create(null),{FS:fs,OFS:' ',RS:'\n',ORS:'\n',NR:0,FNR:0,NF:0},initVars),
arrays:Object.create(null),
fields:[''],
setLine(l){
const parts=splitAwkFields(l,this.vars.FS);
this.fields=[l,...parts];
this.vars.NF=parts.length;
},
};
for(const r of rules){
if(r.pat==='BEGIN')execAwkBlock(r.body,env,io);
}
const hasMain=rules.some(r=>r.pat!=='BEGIN'&&r.pat!=='END');
if(hasMain||files.length){
const targets=files.length?files:['-'];
for(const f of targets){
let data;
try{
data=f==='-'?io.stdin:await state.vfs.readFile(f,state.cwd,state.home);
}catch(e){
io.stderr.writeText(`awk: ${e.message}\n`);
return 1;
}
env.vars.FNR=0;
const lines=splitLinesPreserve(utf8Decode(data));
for(let li=0;li<lines.length;li++){
if((li&255)===0)await state.guard.tick();
env.vars.NR++;
env.vars.FNR++;
env.setLine(lines[li]);
for(const r of rules){
if(r.pat==='BEGIN'||r.pat==='END')continue;
if(!r.pat||evalAwkExpr(r.pat,env)){
execAwkBlock(r.body,env,io);
}
}
}
}
}
for(const r of rules){
if(r.pat==='END')execAwkBlock(r.body,env,io);
}
return 0;
}catch(e){
if(e&&e.name==='AbortExecError')throw e;
io.stderr.writeText(`awk: ${e&&e.message?e.message:String(e)}\n`);
return 1;
}
},
async wc(args,state,io){
let showL=false,showW=false,showC=false,showM=false,endOpts=false;
const files=[];
for(const a of args){
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&a.startsWith('--'))return badOpt(io,'wc',a);
if(!endOpts&&a.startsWith('-')&&a.length>1){
for(const c of a.slice(1)){
if(c==='l')showL=true;
else if(c==='w')showW=true;
else if(c==='c')showC=true;
else if(c==='m')showM=true;
else return badOpt(io,'wc','-'+c);
}
}else files.push(a);
}
if(!showL&&!showW&&!showC&&!showM){showL=showW=showC=true;}
const targets=files.length?files:['-'];
let totL=0,totW=0,totC=0,totM=0,code=0;
const fmtRow=(l,w,c,m,name)=>{
const cols=[];
if(showL)cols.push(String(l));
if(showW)cols.push(String(w));
if(showM)cols.push(String(m));
if(showC)cols.push(String(c));
return(cols.length===1?cols[0]:cols.map(x=>x.padStart(7,' ')).join(' '))+(name?' '+name:'')+'\n';
};
for(const f of targets){
let data;
try{data=f==='-'?io.stdin:await state.vfs.readFile(f,state.cwd,state.home);}
catch(e){io.stderr.writeText(`wc: ${e.message}\n`);code=1;continue;}
const text=utf8Decode(data);
let lines=0;
for(let i=0;i<data.length;i++)if(data[i]===10)lines++;
const words=text.trim()?text.trim().split(/\s+/).length:0;
const chars=Array.from(text).length;
totL+=lines;totW+=words;totC+=data.length;totM+=chars;
io.stdout.writeText(fmtRow(lines,words,data.length,chars,files.length?f:''));
}
if(files.length>1)io.stdout.writeText(fmtRow(totL,totW,totC,totM,'total'));
return code;
},
async sort(args,state,io){
let reverse=false,numeric=false,unique=false,ignoreCase=false,endOpts=false;
let keyIdx=null,delim=null;
const files=[];
for(let i=0;i<args.length;i++){
const a=args[i];
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&a==='-k')keyIdx=parseInt(args[++i]||'1',10);
else if(!endOpts&&a.startsWith('-k'))keyIdx=parseInt(a.slice(2),10);
else if(!endOpts&&a==='-t')delim=args[++i]||'\t';
else if(!endOpts&&a.startsWith('-t'))delim=a.slice(2);
else if(!endOpts&&a==='--reverse')reverse=true;
else if(!endOpts&&a==='--numeric-sort')numeric=true;
else if(!endOpts&&a==='--unique')unique=true;
else if(!endOpts&&a==='--ignore-case')ignoreCase=true;
else if(!endOpts&&a.startsWith('--'))return badOpt(io,'sort',a);
else if(!endOpts&&a.startsWith('-')&&a.length>1){
for(const c of a.slice(1)){
if(c==='r')reverse=true;
else if(c==='n')numeric=true;
else if(c==='u')unique=true;
else if(c==='f')ignoreCase=true;
else return badOpt(io,'sort','-'+c);
}
}else files.push(a);
}
const targets=files.length?files:['-'];
let lines=[];
for(const f of targets){
let data;
try{data=f==='-'?io.stdin:await state.vfs.readFile(f,state.cwd,state.home);}
catch(e){io.stderr.writeText(`sort: ${e.message}\n`);return 1;}
lines.push(...splitLinesPreserve(utf8Decode(data)));
}
const getKey=(l)=>{
if(!keyIdx)return l;
const parts=delim!==null?l.split(delim):l.trim().split(/\s+/);
return parts[keyIdx-1]??'';
};
lines.sort((a,b)=>{
let ka=getKey(a),kb=getKey(b);
let cmp;
if(numeric)cmp=(parseFloat(ka)||0)-(parseFloat(kb)||0);
else{
if(ignoreCase){ka=ka.toLowerCase();kb=kb.toLowerCase();}
cmp=ka<kb?-1:ka>kb?1:0;
}
return reverse?-cmp:cmp;
});
if(unique){
const out=[];
for(const l of lines){
const prev=out[out.length-1];
const same=prev!==undefined&&(ignoreCase?prev.toLowerCase()===l.toLowerCase():prev===l);
if(!same)out.push(l);
}
lines=out;
}
if(lines.length)io.stdout.writeText(lines.join('\n')+'\n');
return 0;
},
async uniq(args,state,io){
let count=false,dupOnly=false,uniqOnly=false,ignoreCase=false,endOpts=false;
const files=[];
for(const a of args){
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&a.startsWith('--'))return badOpt(io,'uniq',a);
if(!endOpts&&a.startsWith('-')&&a.length>1){
for(const c of a.slice(1)){
if(c==='c')count=true;
else if(c==='d')dupOnly=true;
else if(c==='u')uniqOnly=true;
else if(c==='i')ignoreCase=true;
else return badOpt(io,'uniq','-'+c);
}
}else files.push(a);
}
const f=files[0]||'-';
let data;
try{data=f==='-'?io.stdin:await state.vfs.readFile(f,state.cwd,state.home);}
catch(e){io.stderr.writeText(`uniq: ${e.message}\n`);return 1;}
const lines=splitLinesPreserve(utf8Decode(data));
const groups=[];
for(const l of lines){
const key=ignoreCase?l.toLowerCase():l;
if(groups.length&&groups[groups.length-1].key===key)groups[groups.length-1].n++;
else groups.push({key,line:l,n:1});
}
const out=[];
for(const g of groups){
if(dupOnly&&g.n<2)continue;
if(uniqOnly&&g.n>1)continue;
out.push(count?`${String(g.n).padStart(7,' ')} ${g.line}`:g.line);
}
if(out.length)io.stdout.writeText(out.join('\n')+'\n');
return 0;
},
async cut(args,state,io){
let delim='\t',fieldSpec=null,charSpec=null,endOpts=false;
const files=[];
for(let i=0;i<args.length;i++){
const a=args[i];
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&a==='-d')delim=args[++i]??'\t';
else if(!endOpts&&a.startsWith('-d'))delim=a.slice(2);
else if(!endOpts&&a==='-f')fieldSpec=args[++i]||'';
else if(!endOpts&&a.startsWith('-f'))fieldSpec=a.slice(2);
else if(!endOpts&&(a==='-c'||a==='-b'))charSpec=args[++i]||'';
else if(!endOpts&&(a.startsWith('-c')||a.startsWith('-b')))charSpec=a.slice(2);
else if(!endOpts&&a.startsWith('-')&&a.length>1)return badOpt(io,'cut',a);
else files.push(a);
}
const parseRanges=(spec)=>spec.split(',').map(part=>{
if(part.includes('-')){
const[s,e]=part.split('-');
return[s?parseInt(s,10):1,e?parseInt(e,10):Infinity];
}
const n=parseInt(part,10);
return[n,n];
});
const ranges=parseRanges(fieldSpec||charSpec||'1');
const targets=files.length?files:['-'];
for(const f of targets){
let data;
try{data=f==='-'?io.stdin:await state.vfs.readFile(f,state.cwd,state.home);}
catch(e){io.stderr.writeText(`cut: ${e.message}\n`);return 1;}
for(const l of splitLinesPreserve(utf8Decode(data))){
if(charSpec!==null){
let out='';
for(let idx=0;idx<l.length;idx++){
const p=idx+1;
if(ranges.some(([s,e])=>p>=s&&p<=e))out+=l[idx];
}
io.stdout.writeText(out+'\n');
}else{
if(!l.includes(delim)){io.stdout.writeText(l+'\n');continue;}
const cols=l.split(delim);
const picked=[];
for(let idx=0;idx<cols.length;idx++){
const p=idx+1;
if(ranges.some(([s,e])=>p>=s&&p<=e))picked.push(cols[idx]);
}
io.stdout.writeText(picked.join(delim)+'\n');
}
}
}
return 0;
},
async tr(args,state,io){
let del=false,squeeze=false,complement=false,endOpts=false;
const sets=[];
for(const a of args){
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&a.startsWith('--'))return badOpt(io,'tr',a);
if(!endOpts&&a.startsWith('-')&&a.length>1){
for(const c of a.slice(1)){
if(c==='d')del=true;
else if(c==='s')squeeze=true;
else if(c==='c'||c==='C')complement=true;
else return badOpt(io,'tr','-'+c);
}
}else sets.push(a);
}
if(!sets.length){io.stderr.writeText('tr: missing operand\n');return 1;}
const s1=expandTrSet(sets[0]);
const s2=sets[1]?expandTrSet(sets[1]):[];
const set1=new Set(s1);
const map=new Map();
for(let i=0;i<s1.length;i++)map.set(s1[i],s2[Math.min(i,s2.length-1)]??'');
const text=utf8Decode(io.stdin);
let out='';
let lastSqueezed=null;
const sqSet=new Set(squeeze?(sets[1]?s2:s1):[]);
for(let i=0;i<text.length;i++){
let ch=text[i];
const in1=set1.has(ch);
const hit=complement?!in1:in1;
if(del){
if(hit)continue;
}else if(sets[1]&&hit){
ch=complement?(s2[s2.length-1]??ch):map.get(ch);
}
if(squeeze&&sqSet.has(ch)&&ch===lastSqueezed)continue;
lastSqueezed=ch;
out+=ch;
}
io.stdout.writeText(out);
return 0;
},
async diff(args,state,io){
let unified=false,brief=false,ignoreCase=false,ignoreSpace=false,endOpts=false;
const files=[];
for(const a of args){
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&a.startsWith('--'))return badOpt(io,'diff',a,2);
if(!endOpts&&a.startsWith('-')&&a.length>1){
for(const c of a.slice(1)){
if(c==='u')unified=true;
else if(c==='q')brief=true;
else if(c==='i')ignoreCase=true;
else if(c==='w'||c==='b')ignoreSpace=true;
else return badOpt(io,'diff','-'+c,2);
}
}else files.push(a);
}
if(files.length<2){io.stderr.writeText('diff: missing operand\n');return 2;}
let aData,bData;
try{
aData=files[0]==='-'?io.stdin:await state.vfs.readFile(files[0],state.cwd,state.home);
bData=files[1]==='-'?io.stdin:await state.vfs.readFile(files[1],state.cwd,state.home);
}catch(e){
io.stderr.writeText(`diff: ${e.message}\n`);
return 2;
}
const aLines=splitLinesPreserve(utf8Decode(aData));
const bLines=splitLinesPreserve(utf8Decode(bData));
const ops=computeLineDiff(aLines,bLines,{ignoreCase,ignoreSpace});
const changed=ops.some(o=>o.t!==' ');
if(!changed)return 0;
if(brief){
io.stdout.writeText(`Files ${files[0]} and ${files[1]} differ\n`);
return 1;
}
if(unified){
io.stdout.writeText(`--- ${files[0]}\n+++ ${files[1]}\n@@ -1,${aLines.length} +1,${bLines.length} @@\n`);
for(const o of ops)io.stdout.writeText(o.t+o.l+'\n');
}else{
for(const o of ops){
if(o.t==='-')io.stdout.writeText('< '+o.l+'\n');
else if(o.t==='+')io.stdout.writeText('> '+o.l+'\n');
}
}
return 1;
},
async seq(args,state,io){
let sep='\n';
const nums=[];
for(let i=0;i<args.length;i++){
if(args[i]==='-s')sep=args[++i]??'\n';
else nums.push(Number(args[i]));
}
let first=1,step=1,last=1;
if(nums.length===1)last=nums[0];
else if(nums.length===2){first=nums[0];last=nums[1];}
else if(nums.length>=3){first=nums[0];step=nums[1];last=nums[2];}
if(step===0||Number.isNaN(first)||Number.isNaN(last))return 1;
const out=[];
const limit=100000;
for(let v=first,cnt=0;(step>0?v<=last:v>=last)&&cnt<limit;v+=step,cnt++){
if((cnt&255)===0)await state.guard.tick();
out.push(String(Number(v.toFixed(10))));
}
if(out.length)io.stdout.writeText(out.join(sep)+'\n');
return 0;
},
async xargs(args,state,io){
let maxArgs=Infinity,replaceStr=null,nullDelim=false,delim=null;
let i=0;
while(i<args.length&&args[i].startsWith('-')&&args[i].length>1){
const a=args[i++];
if(a==='--')break;
if(a==='-n')maxArgs=Math.max(1,parseInt(args[i++]||'1',10));
else if(a.startsWith('-n'))maxArgs=Math.max(1,parseInt(a.slice(2),10));
else if(a==='-I'){replaceStr=args[i++]||'{}';maxArgs=1;}
else if(a.startsWith('-I')){replaceStr=a.slice(2);maxArgs=1;}
else if(a==='-0')nullDelim=true;
else if(a==='-d')delim=args[i++]||'\n';
else if(a.startsWith('-d'))delim=a.slice(2);
else if(a==='-r'||a==='--no-run-if-empty'){}
else return badOpt(io,'xargs',a);
}
const cmdParts=i<args.length?args.slice(i):['echo'];
const raw=utf8Decode(io.stdin);
let items;
if(nullDelim)items=raw.split('\0').filter(Boolean);
else if(delim!==null)items=raw.split(delim).filter(Boolean);
else if(replaceStr!==null)items=splitLinesPreserve(raw).filter(Boolean);
else items=raw.trim()?raw.trim().split(/\s+/):[];
if(!items.length)return 0;
let code=0;
for(let k=0;k<items.length;k+=maxArgs){
await state.guard.tick();
const batch=items.slice(k,k+maxArgs);
let line;
if(replaceStr!==null){
line=cmdParts.map(p=>host.shellQuote(p.split(replaceStr).join(batch[0]))).join(' ');
}else{
line=[...cmdParts,...batch].map(host.shellQuote).join(' ');
}
const c=await evalShellScript(line,state.cloneForSubshell(),{stdin:EMPTY_BYTES,stdout:io.stdout,stderr:io.stderr});
if(c!==0)code=c;
}
return code;
},
async nl(args,state,io){
const f=args.find(a=>!a.startsWith('-'))||'-';
const data=f==='-'?io.stdin:await state.vfs.readFile(f,state.cwd,state.home);
let n=1;
for(const l of splitLinesPreserve(utf8Decode(data))){
io.stdout.writeText(l.length?`${String(n++).padStart(6,' ')}\t${l}\n`:`\n`);
}
return 0;
},
async rev(args,state,io){
const f=args.find(a=>!a.startsWith('-'))||'-';
const data=f==='-'?io.stdin:await state.vfs.readFile(f,state.cwd,state.home);
for(const l of splitLinesPreserve(utf8Decode(data))){
io.stdout.writeText(Array.from(l).reverse().join('')+'\n');
}
return 0;
},
async paste(args,state,io){
let delim='\t',serial=false;
const files=[];
for(let i=0;i<args.length;i++){
if(args[i]==='-d')delim=args[++i]??'\t';
else if(args[i]==='-s')serial=true;
else if(!args[i].startsWith('-')||args[i]==='-')files.push(args[i]);
}
if(!files.length)files.push('-');
const cols=[];
for(const f of files){
const data=f==='-'?io.stdin:await state.vfs.readFile(f,state.cwd,state.home);
cols.push(splitLinesPreserve(utf8Decode(data)));
}
if(serial){
for(const c of cols)io.stdout.writeText(c.join(delim)+'\n');
}else{
const maxLen=Math.max(0,...cols.map(c=>c.length));
for(let r=0;r<maxLen;r++){
io.stdout.writeText(cols.map(c=>c[r]??'').join(delim)+'\n');
}
}
return 0;
},
async yes(args,state,io){
const line=(args.length?args.join(' '):'y')+'\n';
for(let i=0;i<100000;i++){
await state.guard.tick();
io.stdout.writeText(line);
}
return 0;
},
};
}

// ==== src/commands/data.js ====
const MAX_JQ_RANGE=100000;
const SHA256_K=new Uint32Array([
0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2,
]);
function sha256Bytes(bytes){
if(host.crypto&&typeof host.crypto.sha256==='function'&&isValidUtf8(bytes)){
return host.crypto.sha256(utf8Decode(bytes));
}
const len=bytes.length;
const bitLenHi=Math.floor((len*8)/0x100000000);
const bitLenLo=(len*8)>>>0;
const padLen=((len+9+63)&~63);
const buf=new Uint8Array(padLen);
buf.set(bytes);
buf[len]=0x80;
const dv=new DataView(buf.buffer);
dv.setUint32(padLen-8,bitLenHi,false);
dv.setUint32(padLen-4,bitLenLo,false);
let h0=0x6a09e667,h1=0xbb67ae85,h2=0x3c6ef372,h3=0xa54ff53a;
let h4=0x510e527f,h5=0x9b05688c,h6=0x1f83d9ab,h7=0x5be0cd19;
const w=new Uint32Array(64);
for(let off=0;off<padLen;off+=64){
for(let i=0;i<16;i++)w[i]=dv.getUint32(off+i*4,false);
for(let i=16;i<64;i++){
const s0=((w[i-15]>>>7)|(w[i-15]<<25))^((w[i-15]>>>18)|(w[i-15]<<14))^(w[i-15]>>>3);
const s1=((w[i-2]>>>17)|(w[i-2]<<15))^((w[i-2]>>>19)|(w[i-2]<<13))^(w[i-2]>>>10);
w[i]=(w[i-16]+s0+w[i-7]+s1)>>>0;
}
let a=h0,b=h1,c=h2,d=h3,e=h4,f=h5,g=h6,h=h7;
for(let i=0;i<64;i++){
const S1=((e>>>6)|(e<<26))^((e>>>11)|(e<<21))^((e>>>25)|(e<<7));
const ch=(e&f)^(~e&g);
const t1=(h+S1+ch+SHA256_K[i]+w[i])>>>0;
const S0=((a>>>2)|(a<<30))^((a>>>13)|(a<<19))^((a>>>22)|(a<<10));
const maj=(a&b)^(a&c)^(b&c);
const t2=(S0+maj)>>>0;
h=g;g=f;f=e;e=(d+t1)>>>0;
d=c;c=b;b=a;a=(t1+t2)>>>0;
}
h0=(h0+a)>>>0;h1=(h1+b)>>>0;h2=(h2+c)>>>0;h3=(h3+d)>>>0;
h4=(h4+e)>>>0;h5=(h5+f)>>>0;h6=(h6+g)>>>0;h7=(h7+h)>>>0;
}
return[h0,h1,h2,h3,h4,h5,h6,h7].map(x=>x.toString(16).padStart(8,'0')).join('');
}
function jqTokenize(src){
const toks=[];
let i=0;
const n=src.length;
while(i<n){
const c=src[i];
if(/\s/.test(c)){i++;continue;}
if(c==='#'){while(i<n&&src[i]!=='\n')i++;continue;}
if(c==='"'){
let j=i+1,s='';
let parts=null;
while(j<n&&src[j]!=='"'){
if(src[j]==='\\'&&j+1<n){
const nx=src[++j];
if(nx==='('){
if(!parts)parts=[];
if(s){parts.push({lit:s});s='';}
j++;
let depth=1,exprStart=j;
while(j<n&&depth>0){
const ec=src[j];
if(ec==='"'){
j++;
while(j<n&&src[j]!=='"'){
if(src[j]==='\\'&&j+1<n)j+=2;
else j++;
}
if(j<n)j++;
}else if(ec==='('){depth++;j++;}
else if(ec===')'){depth--;if(depth>0)j++;}
else j++;
}
if(depth!==0)throw new Error('jq: unterminated \\(...) string interpolation');
parts.push({expr:src.slice(exprStart,j)});
j++;
continue;
}
if(nx==='n')s+='\n';
else if(nx==='r')s+='\r';
else if(nx==='t')s+='\t';
else if(nx==='\\')s+='\\';
else if(nx==='"')s+='"';
else if(nx==='u'){s+=String.fromCharCode(parseInt(src.slice(j+1,j+5),16));j+=4;}
else s+=nx;
j++;
}else s+=src[j++];
}
if(j>=n)throw new Error('jq: unterminated string');
if(parts){
if(s)parts.push({lit:s});
toks.push({t:'istr',parts});
}else{
toks.push({t:'str',v:s});
}
i=j+1;
continue;
}
if(/[0-9]/.test(c)){
let j=i;
while(j<n&&/[0-9.eE+-]/.test(src[j])){
if((src[j]==='+'||src[j]==='-')&&src[j-1]!=='e'&&src[j-1]!=='E')break;
j++;
}
toks.push({t:'num',v:Number(src.slice(i,j))});
i=j;
continue;
}
const two=src.slice(i,i+2);
if(['==','!=','<=','>=','//','..'].includes(two)){
toks.push({t:'op',v:two});
i+=2;
continue;
}
if('.,|:;()[]{}?+-*/%<>'.includes(c)){
toks.push({t:'op',v:c});
i++;
continue;
}
if(c==='@'){
let j=i+1;
while(j<n&&/[A-Za-z0-9_]/.test(src[j]))j++;
if(j===i+1)throw new Error("jq: expected format name after '@'");
toks.push({t:'fmt',v:src.slice(i+1,j)});
i=j;
continue;
}
if(c==='$'){
let j=i+1;
while(j<n&&/[A-Za-z0-9_]/.test(src[j]))j++;
toks.push({t:'var',v:src.slice(i+1,j)});
i=j;
continue;
}
if(/[A-Za-z_]/.test(c)){
let j=i;
while(j<n&&/[A-Za-z0-9_]/.test(src[j]))j++;
toks.push({t:'id',v:src.slice(i,j)});
i=j;
continue;
}
throw new Error(`jq: unexpected character '${c}' (run 'jq --help' or use 'js -e')`);
}
toks.push({t:'eof',v:''});
return toks;
}
function jqParse(src){
const toks=jqTokenize(src);
let pos=0;
const pk=(off=0)=>toks[Math.min(pos+off,toks.length-1)];
const next=()=>toks[pos++];
const eatOp=(v)=>pk().t==='op'&&pk().v===v?(pos++,true):false;
const eatId=(v)=>pk().t==='id'&&pk().v===v?(pos++,true):false;
function parsePipe(){
let left=parseComma();
if(eatId('as')){
if(pk().t!=='var'||!pk().v)throw new Error("jq: expected $var after 'as'");
const varName=next().v;
if(!eatOp('|'))throw new Error(`jq: expected '|' after 'as $${varName}'`);
const body=parsePipe();
return{k:'as',expr:left,name:varName,body};
}
if(eatOp('|')){
const right=parsePipe();
return{k:'pipe',a:left,b:right};
}
return left;
}
function parseComma(){
let items=[parseAlt()];
while(eatOp(','))items.push(parseAlt());
return items.length===1?items[0]:{k:'comma',items};
}
function parseAlt(){
let left=parseOr();
while(eatOp('//'))left={k:'alt',a:left,b:parseOr()};
return left;
}
function parseOr(){
let left=parseAnd();
while(eatId('or'))left={k:'bin',op:'or',a:left,b:parseAnd()};
return left;
}
function parseAnd(){
let left=parseCmp();
while(eatId('and'))left={k:'bin',op:'and',a:left,b:parseCmp()};
return left;
}
function parseCmp(){
let left=parseAdd();
while(pk().t==='op'&&['==','!=','<','<=','>','>='].includes(pk().v)){
const op=next().v;
left={k:'bin',op,a:left,b:parseAdd()};
}
return left;
}
function parseAdd(){
let left=parseMul();
while(pk().t==='op'&&(pk().v==='+'||pk().v==='-')){
const op=next().v;
left={k:'bin',op,a:left,b:parseMul()};
}
return left;
}
function parseMul(){
let left=parseUnary();
while(pk().t==='op'&&['*','/','%'].includes(pk().v)){
const op=next().v;
left={k:'bin',op,a:left,b:parseUnary()};
}
return left;
}
function parseUnary(){
if(eatOp('-'))return{k:'neg',a:parseUnary()};
return parsePostfix();
}
function parsePostfix(){
let node=parsePrimary();
for(;;){
if(eatOp('.')){
if(pk().t==='id'||pk().t==='str'){
const key=next().v;
const opt=eatOp('?');
node={k:'field',base:node,key,opt};
}else{
throw new Error('jq: expected field name after .');
}
}else if(eatOp('[')){
if(eatOp(']')){
node={k:'iter',base:node,opt:eatOp('?')};
}else{
let start=null,end=null,isSlice=false;
if(eatOp(':')){
isSlice=true;
if(pk().v!==']')end=parsePipe();
}else{
start=parsePipe();
if(eatOp(':')){
isSlice=true;
if(pk().v!==']')end=parsePipe();
}
}
if(!eatOp(']'))throw new Error("jq: expected ']'");
const opt=eatOp('?');
node=isSlice?{k:'slice',base:node,start,end,opt}:{k:'index',base:node,idx:start,opt};
}
}else if(eatOp('?')){
node={k:'try',a:node,handler:null};
}else{
break;
}
}
return node;
}
function parsePrimary(){
const t=pk();
if(eatOp('..'))return{k:'recurse'};
if(eatOp('.')){
if(pk().t==='id'||pk().t==='str'){
const key=next().v;
return{k:'field',base:{k:'id'},key,opt:eatOp('?')};
}
return{k:'id'};
}
if(eatOp('(')){
const e=parsePipe();
if(!eatOp(')'))throw new Error("jq: expected ')'");
return e;
}
if(eatOp('[')){
if(eatOp(']'))return{k:'arr',inner:null};
const inner=parsePipe();
if(!eatOp(']'))throw new Error("jq: expected ']'");
return{k:'arr',inner};
}
if(eatOp('{')){
const entries=[];
if(!eatOp('}')){
for(;;){
let keyNode,valNode;
if(pk().t==='id'&&(pk(1).v===','||pk(1).v==='}')){
const name=next().v;
keyNode={k:'lit',v:name};
valNode={k:'field',base:{k:'id'},key:name,opt:false};
}else if(pk().t==='var'&&(pk(1).v===','||pk(1).v==='}')){
const name=next().v;
keyNode={k:'lit',v:name};
valNode={k:'var',name};
}else if(eatOp('(')){
keyNode=parsePipe();
if(!eatOp(')'))throw new Error("jq: expected ')' in object key");
if(!eatOp(':'))throw new Error("jq: expected ':' in object");
valNode=parseAlt();
}else if(pk().t==='id'||pk().t==='str'){
const name=next().v;
keyNode={k:'lit',v:name};
if(!eatOp(':'))throw new Error("jq: expected ':' in object");
valNode=parseAlt();
}else{
throw new Error('jq: invalid object key');
}
entries.push({keyNode,valNode});
if(eatOp(','))continue;
if(!eatOp('}'))throw new Error("jq: expected '}'");
break;
}
}
return{k:'obj',entries};
}
if(t.t==='str'||t.t==='num'){next();return{k:'lit',v:t.v};}
if(t.t==='istr'){
next();
return{
k:'istr',
parts:t.parts.map(p=>(p.expr!==undefined?{expr:jqParse(p.expr)}:{lit:p.lit})),
};
}
if(t.t==='fmt'){next();return{k:'fmt',name:t.v};}
if(t.t==='var'){next();return{k:'var',name:t.v};}
if(t.t==='id'){
const name=next().v;
if(name==='true')return{k:'lit',v:true};
if(name==='false')return{k:'lit',v:false};
if(name==='null')return{k:'lit',v:null};
if(name==='try'){
const inner=parseAlt();
const handler=eatId('catch')?parseAlt():null;
return{k:'try',a:inner,handler};
}
if(name==='if'){
const branches=[];
const cond=parsePipe();
if(!eatId('then'))throw new Error("jq: expected 'then'");
const body=parsePipe();
branches.push({cond,body});
while(eatId('elif')){
const ec=parsePipe();
if(!eatId('then'))throw new Error("jq: expected 'then'");
branches.push({cond:ec,body:parsePipe()});
}
let elseBody={k:'id'};
if(eatId('else'))elseBody=parsePipe();
if(!eatId('end'))throw new Error("jq: expected 'end'");
return{k:'if',branches,elseBody};
}
let fnArgs=[];
if(eatOp('(')){
if(!eatOp(')')){
for(;;){
fnArgs.push(parsePipe());
if(eatOp(';'))continue;
if(!eatOp(')'))throw new Error("jq: expected ')'");
break;
}
}
}
return{k:'call',name,args:fnArgs};
}
throw new Error(`jq: unexpected token '${t.v||t.t}' (run 'jq --help' or use 'js -e')`);
}
const ast=parsePipe();
if(pk().t!=='eof'){
throw new Error(`jq: unexpected trailing token '${pk().v}' (run 'jq --help' or use 'js -e')`);
}
return ast;
}
function jqTruthy(v){return v!==false&&v!==null&&v!==undefined;}
function jqType(v){
if(v===null)return'null';
if(Array.isArray(v))return'array';
return typeof v;
}
function jqDeepEqual(a,b){
if(a===b)return true;
if(typeof a!==typeof b||a===null||b===null)return false;
if(Array.isArray(a)){
if(!Array.isArray(b)||a.length!==b.length)return false;
return a.every((x,i)=>jqDeepEqual(x,b[i]));
}
if(typeof a==='object'){
const ka=Object.keys(a),kb=Object.keys(b);
if(ka.length!==kb.length)return false;
return ka.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&jqDeepEqual(a[k],b[k]));
}
return false;
}
function jqCompare(a,b){
const rank=v=>v===null?0:v===false?1:v===true?2:typeof v==='number'?3:typeof v==='string'?4:Array.isArray(v)?5:6;
const ra=rank(a),rb=rank(b);
if(ra!==rb)return ra-rb;
if(typeof a==='number')return a-b;
if(typeof a==='string')return a<b?-1:a>b?1:0;
if(Array.isArray(a)){
for(let i=0;i<Math.min(a.length,b.length);i++){
const c=jqCompare(a[i],b[i]);
if(c!==0)return c;
}
return a.length-b.length;
}
return 0;
}
function jqContains(a,b){
if(typeof a==='string'&&typeof b==='string')return a.includes(b);
if(Array.isArray(a)&&Array.isArray(b))return b.every(bv=>a.some(av=>jqContains(av,bv)));
if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){
return Object.keys(b).every(k=>Object.prototype.hasOwnProperty.call(a,k)&&jqContains(a[k],b[k]));
}
return jqDeepEqual(a,b);
}
function jqClone(v){
if(v===null||typeof v!=='object')return v;
if(Array.isArray(v))return v.map(jqClone);
const o={};
for(const k of Object.keys(v)){
Object.defineProperty(o,k,{value:jqClone(v[k]),writable:true,enumerable:true,configurable:true});
}
return o;
}
function jqSortKeys(v){
if(v===null||typeof v!=='object')return v;
if(Array.isArray(v))return v.map(jqSortKeys);
const o={};
for(const k of Object.keys(v).sort()){
Object.defineProperty(o,k,{value:jqSortKeys(v[k]),writable:true,enumerable:true,configurable:true});
}
return o;
}
function jqFormatValue(name,v){
const asStr=(x)=>(typeof x==='string'?x:JSON.stringify(x));
switch(name){
case'text':return asStr(v);
case'json':return JSON.stringify(v);
case'uri':return encodeURIComponent(asStr(v));
case'base64':return toBase64(utf8Encode(asStr(v)));
case'base64d':return utf8Decode(fromBase64(String(v)));
case'csv':{
if(!Array.isArray(v))throw new Error(`jq: @csv requires an array, got ${jqType(v)}`);
return v.map(x=>{
if(x===null||x===undefined)return'';
if(typeof x==='number'||typeof x==='boolean')return String(x);
return'"'+String(x).replace(/"/g,'""')+'"';
}).join(',');
}
case'tsv':{
if(!Array.isArray(v))throw new Error(`jq: @tsv requires an array, got ${jqType(v)}`);
return v.map(x=>{
if(x===null||x===undefined)return'';
return String(x).replace(/\\/g,'\\\\').replace(/\t/g,'\\t').replace(/\n/g,'\\n').replace(/\r/g,'\\r');
}).join('\t');
}
default:throw new Error(`jq: unsupported format '@${name}' (run 'jq --help')`);
}
}
function jqExtractPath(node,input,vars){
if(node.k==='id')return[[]];
if(node.k==='comma'){
const out=[];
for(const it of node.items)out.push(...jqExtractPath(it,input,vars));
return out;
}
if(node.k==='field'){
return jqExtractPath(node.base,input,vars).map(p=>[...p,node.key]);
}
if(node.k==='index'){
const bases=jqExtractPath(node.base,input,vars);
const idxs=jqEval(node.idx,input,vars);
const out=[];
for(const b of bases)for(const idx of idxs)out.push([...b,idx]);
return out;
}
throw new Error("jq: del() supports field/index paths like del(.a.b) or del(.[0]) (run 'jq --help')");
}
function jqDeletePaths(root,paths){
const copy=jqClone(root);
const sorted=paths.slice().sort((a,b)=>{
const la=a[a.length-1],lb=b[b.length-1];
if(typeof la==='number'&&typeof lb==='number')return lb-la;
return 0;
});
for(const segs of sorted){
if(!segs.length)return null;
let cur=copy;
for(let i=0;i<segs.length-1;i++){
if(cur===null||typeof cur!=='object'){cur=null;break;}
const seg=segs[i];
cur=Array.isArray(cur)?cur[seg<0?cur.length+seg:seg]:(Object.prototype.hasOwnProperty.call(cur,seg)?cur[seg]:null);
}
if(cur===null||typeof cur!=='object')continue;
const leaf=segs[segs.length-1];
if(Array.isArray(cur)&&typeof leaf==='number'){
const idx=leaf<0?cur.length+leaf:leaf;
if(idx>=0&&idx<cur.length)cur.splice(idx,1);
}else if(!Array.isArray(cur)&&Object.prototype.hasOwnProperty.call(cur,leaf)){
delete cur[leaf];
}
}
return copy;
}
function jqEval(node,input,vars){
switch(node.k){
case'id':return[input];
case'lit':return[node.v];
case'var':
if(!Object.prototype.hasOwnProperty.call(vars,node.name))throw new Error(`jq: $${node.name} is not defined`);
return[vars[node.name]];
case'as':{
const out=[];
for(const bound of jqEval(node.expr,input,vars)){
const nextVars=Object.assign(Object.create(null),vars);
nextVars[node.name]=bound;
for(const r of jqEval(node.body,input,nextVars))out.push(r);
}
return out;
}
case'istr':{
let acc=[''];
for(const part of node.parts){
if(part.lit!==undefined){
acc=acc.map(s=>s+part.lit);
}else{
const vals=jqEval(part.expr,input,vars);
const next=[];
for(const s of acc){
for(const v of vals){
next.push(s+(typeof v==='string'?v:JSON.stringify(v)));
}
}
acc=next;
}
}
return acc;
}
case'fmt':return[jqFormatValue(node.name,input)];
case'pipe':{
const out=[];
for(const mid of jqEval(node.a,input,vars)){
for(const r of jqEval(node.b,mid,vars))out.push(r);
}
return out;
}
case'comma':{
const out=[];
for(const it of node.items)for(const r of jqEval(it,input,vars))out.push(r);
return out;
}
case'try':{
try{
return jqEval(node.a,input,vars);
}catch(e){
if(node.handler){
const msg=e&&e.message?e.message.replace(/^jq:\s*/,''):String(e);
return jqEval(node.handler,msg,vars);
}
return[];
}
}
case'alt':{
const left=jqEval(node.a,input,vars).filter(jqTruthy);
return left.length?left:jqEval(node.b,input,vars);
}
case'neg':return jqEval(node.a,input,vars).map(v=>-v);
case'field':{
const out=[];
for(const base of jqEval(node.base,input,vars)){
if(base===null||base===undefined)out.push(null);
else if(typeof base==='object'&&!Array.isArray(base)){
out.push(Object.prototype.hasOwnProperty.call(base,node.key)?base[node.key]:null);
}else if(!node.opt){
throw new Error(`jq: cannot index ${jqType(base)} with string "${node.key}"`);
}
}
return out;
}
case'iter':{
const out=[];
for(const base of jqEval(node.base,input,vars)){
if(Array.isArray(base)){for(const x of base)out.push(x);}
else if(base&&typeof base==='object'){for(const k of Object.keys(base))out.push(base[k]);}
else if(!node.opt)throw new Error(`jq: cannot iterate over ${jqType(base)}`);
}
return out;
}
case'index':{
const out=[];
for(const base of jqEval(node.base,input,vars)){
for(const idx of jqEval(node.idx,input,vars)){
if(base===null)out.push(null);
else if(Array.isArray(base)&&typeof idx==='number'){
const ii=idx<0?base.length+idx:idx;
out.push(ii>=0&&ii<base.length?base[ii]:null);
}else if(typeof base==='object'&&!Array.isArray(base)&&typeof idx==='string'){
out.push(Object.prototype.hasOwnProperty.call(base,idx)?base[idx]:null);
}else if(!node.opt)throw new Error(`jq: cannot index ${jqType(base)} with ${jqType(idx)}`);
}
}
return out;
}
case'slice':{
const out=[];
for(const base of jqEval(node.base,input,vars)){
const s=node.start?jqEval(node.start,input,vars)[0]:0;
const e=node.end?jqEval(node.end,input,vars)[0]:undefined;
if(Array.isArray(base)||typeof base==='string')out.push(base.slice(s,e));
else if(base===null)out.push(null);
else if(!node.opt)throw new Error(`jq: cannot slice ${jqType(base)}`);
}
return out;
}
case'arr':return[node.inner?jqEval(node.inner,input,vars):[]];
case'obj':{
let objs=[{}];
for(const e of node.entries){
const keys=jqEval(e.keyNode,input,vars);
const vals=jqEval(e.valNode,input,vars);
const nextObjs=[];
for(const o of objs){
for(const k of keys){
for(const v of vals){
const copy=Object.assign({},o);
Object.defineProperty(copy,String(k),{value:v,writable:true,enumerable:true,configurable:true});
nextObjs.push(copy);
}
}
}
objs=nextObjs;
}
return objs;
}
case'if':{
for(const br of node.branches){
const c=jqEval(br.cond,input,vars)[0];
if(jqTruthy(c))return jqEval(br.body,input,vars);
}
return jqEval(node.elseBody,input,vars);
}
case'recurse':{
const out=[];
const walk=(v)=>{
out.push(v);
if(Array.isArray(v))v.forEach(walk);
else if(v&&typeof v==='object')Object.values(v).forEach(walk);
};
walk(input);
return out;
}
case'bin':{
const lefts=jqEval(node.a,input,vars);
const rights=jqEval(node.b,input,vars);
const out=[];
for(const a of lefts){
for(const b of rights){
switch(node.op){
case'and':out.push(jqTruthy(a)&&jqTruthy(b));break;
case'or':out.push(jqTruthy(a)||jqTruthy(b));break;
case'==':out.push(jqDeepEqual(a,b));break;
case'!=':out.push(!jqDeepEqual(a,b));break;
case'<':out.push(jqCompare(a,b)<0);break;
case'<=':out.push(jqCompare(a,b)<=0);break;
case'>':out.push(jqCompare(a,b)>0);break;
case'>=':out.push(jqCompare(a,b)>=0);break;
case'+':
if(a===null)out.push(b);
else if(b===null)out.push(a);
else if(typeof a==='number'&&typeof b==='number')out.push(a+b);
else if(typeof a==='string'&&typeof b==='string')out.push(a+b);
else if(Array.isArray(a)&&Array.isArray(b))out.push(a.concat(b));
else if(typeof a==='object'&&typeof b==='object')out.push(Object.assign({},a,b));
else throw new Error(`jq: cannot add ${jqType(a)} and ${jqType(b)}`);
break;
case'-':
if(typeof a==='number'&&typeof b==='number')out.push(a-b);
else if(Array.isArray(a)&&Array.isArray(b))out.push(a.filter(x=>!b.some(y=>jqDeepEqual(x,y))));
else throw new Error(`jq: cannot subtract ${jqType(b)} from ${jqType(a)}`);
break;
case'*':out.push(a*b);break;
case'/':
if(typeof a==='string'&&typeof b==='string')out.push(a.split(b));
else{if(b===0)throw new Error('jq: division by zero');out.push(a/b);}
break;
case'%':out.push(a%b);break;
}
}
}
return out;
}
case'call':{
const nm=node.name;
const a0=node.args[0];
switch(nm){
case'empty':return[];
case'not':return[!jqTruthy(input)];
case'type':return[jqType(input)];
case'length':
if(input===null)return[0];
if(typeof input==='string'||Array.isArray(input))return[input.length];
if(typeof input==='object')return[Object.keys(input).length];
if(typeof input==='number')return[Math.abs(input)];
throw new Error(`jq: length not supported on ${jqType(input)}`);
case'keys':return[Array.isArray(input)?input.map((_,i)=>i):Object.keys(input).sort()];
case'keys_unsorted':return[Array.isArray(input)?input.map((_,i)=>i):Object.keys(input)];
case'values':return jqTruthy(input)?[input]:[];
case'select':return jqTruthy(jqEval(a0,input,vars)[0])?[input]:[];
case'map':{
if(!Array.isArray(input))throw new Error('jq: map requires an array');
const res=[];
for(const el of input)for(const r of jqEval(a0,el,vars))res.push(r);
return[res];
}
case'has':{
const k=jqEval(a0,input,vars)[0];
if(Array.isArray(input))return[typeof k==='number'&&k>=0&&k<input.length];
return[Boolean(input&&typeof input==='object'&&Object.prototype.hasOwnProperty.call(input,k))];
}
case'in':{
const obj=jqEval(a0,input,vars)[0];
if(Array.isArray(obj))return[typeof input==='number'&&input>=0&&input<obj.length];
return[Boolean(obj&&typeof obj==='object'&&Object.prototype.hasOwnProperty.call(obj,input))];
}
case'contains':return[jqContains(input,jqEval(a0,input,vars)[0])];
case'startswith':return[typeof input==='string'&&input.startsWith(String(jqEval(a0,input,vars)[0]))];
case'endswith':return[typeof input==='string'&&input.endsWith(String(jqEval(a0,input,vars)[0]))];
case'ltrimstr':{const p=String(jqEval(a0,input,vars)[0]);return[typeof input==='string'&&input.startsWith(p)?input.slice(p.length):input];}
case'rtrimstr':{const s=String(jqEval(a0,input,vars)[0]);return[typeof input==='string'&&input.endsWith(s)?input.slice(0,-s.length):input];}
case'test':{
const pat=String(jqEval(a0,input,vars)[0]);
const flags=node.args[1]?String(jqEval(node.args[1],input,vars)[0]):'';
return[new RegExp(pat,flags).test(String(input))];
}
case'split':return[String(input).split(String(jqEval(a0,input,vars)[0]))];
case'join':return[Array.isArray(input)?input.map(x=>x===null?'':String(x)).join(String(jqEval(a0,input,vars)[0])):''];
case'sort':return[Array.isArray(input)?input.slice().sort(jqCompare):input];
case'sort_by':return[Array.isArray(input)?input.slice().sort((x,y)=>jqCompare(jqEval(a0,x,vars)[0],jqEval(a0,y,vars)[0])):input];
case'reverse':return[Array.isArray(input)?input.slice().reverse():typeof input==='string'?input.split('').reverse().join(''):input];
case'unique':{
if(!Array.isArray(input))throw new Error('jq: unique requires an array');
const sorted=input.slice().sort(jqCompare);
const u=[];
for(const x of sorted)if(!u.length||!jqDeepEqual(u[u.length-1],x))u.push(x);
return[u];
}
case'unique_by':{
if(!Array.isArray(input))throw new Error('jq: unique_by requires an array');
const seen=[];
const out=[];
for(const x of input.slice().sort((a,b)=>jqCompare(jqEval(a0,a,vars)[0],jqEval(a0,b,vars)[0]))){
const k=jqEval(a0,x,vars)[0];
if(!seen.some(s=>jqDeepEqual(s,k))){seen.push(k);out.push(x);}
}
return[out];
}
case'group_by':{
if(!Array.isArray(input))throw new Error('jq: group_by requires an array');
const sorted=input.slice().sort((a,b)=>jqCompare(jqEval(a0,a,vars)[0],jqEval(a0,b,vars)[0]));
const groups=[];
let lastK;
for(const x of sorted){
const k=jqEval(a0,x,vars)[0];
if(!groups.length||!jqDeepEqual(lastK,k)){groups.push([x]);lastK=k;}
else groups[groups.length-1].push(x);
}
return[groups];
}
case'flatten':{
const depth=a0?Number(jqEval(a0,input,vars)[0]):Infinity;
return[Array.isArray(input)?input.flat(depth):input];
}
case'add':{
if(!Array.isArray(input)||!input.length)return[null];
let acc=input[0];
for(let i=1;i<input.length;i++){
const v=input[i];
if(typeof acc==='number'&&typeof v==='number')acc+=v;
else if(typeof acc==='string'&&typeof v==='string')acc+=v;
else if(Array.isArray(acc)&&Array.isArray(v))acc=acc.concat(v);
else if(acc&&v&&typeof acc==='object')acc=Object.assign({},acc,v);
}
return[acc];
}
case'min':return[Array.isArray(input)&&input.length?input.slice().sort(jqCompare)[0]:null];
case'max':return[Array.isArray(input)&&input.length?input.slice().sort(jqCompare)[input.length-1]:null];
case'min_by':return[Array.isArray(input)&&input.length?input.slice().sort((x,y)=>jqCompare(jqEval(a0,x,vars)[0],jqEval(a0,y,vars)[0]))[0]:null];
case'max_by':{
if(!Array.isArray(input)||!input.length)return[null];
const s=input.slice().sort((x,y)=>jqCompare(jqEval(a0,x,vars)[0],jqEval(a0,y,vars)[0]));
return[s[s.length-1]];
}
case'any':{
if(!Array.isArray(input))throw new Error('jq: any requires an array');
return[a0?input.some(el=>jqTruthy(jqEval(a0,el,vars)[0])):input.some(jqTruthy)];
}
case'all':{
if(!Array.isArray(input))throw new Error('jq: all requires an array');
return[a0?input.every(el=>jqTruthy(jqEval(a0,el,vars)[0])):input.every(jqTruthy)];
}
case'range':{
let start=0,end=0,step=1;
if(node.args.length===1){
end=Number(jqEval(a0,input,vars)[0]);
}else if(node.args.length===2){
start=Number(jqEval(a0,input,vars)[0]);
end=Number(jqEval(node.args[1],input,vars)[0]);
}else if(node.args.length>=3){
start=Number(jqEval(a0,input,vars)[0]);
end=Number(jqEval(node.args[1],input,vars)[0]);
step=Number(jqEval(node.args[2],input,vars)[0]);
}
if(!Number.isFinite(start)||!Number.isFinite(end)||!Number.isFinite(step)||step===0)return[];
const out=[];
for(let v=start;(step>0?v<end:v>end);v+=step){
if(out.length>=MAX_JQ_RANGE)throw new Error(`jq: range() exceeded ${MAX_JQ_RANGE} element safety limit`);
out.push(v);
}
return out;
}
case'del':{
if(!a0)throw new Error('jq: del() requires a path expression');
const paths=jqExtractPath(a0,input,vars);
return[jqDeletePaths(input,paths)];
}
case'sub':
case'gsub':{
const pat=String(jqEval(a0,input,vars)[0]);
const rep=String(jqEval(node.args[1],input,vars)[0]);
const flg=(node.args[2]?String(jqEval(node.args[2],input,vars)[0]):'')+(nm==='gsub'?'g':'');
let re;
try{re=new RegExp(pat,Array.from(new Set(flg)).join(''));}
catch(e){throw new Error(`jq: invalid regex '${pat}': ${e.message}`);}
return[String(input).replace(re,rep)];
}
case'tojson':return[JSON.stringify(input)];
case'fromjson':{
try{return[JSON.parse(String(input))];}
catch(e){throw new Error(`jq: fromjson parse error: ${e.message}`);}
}
case'error':{
const msg=a0?jqEval(a0,input,vars)[0]:input;
throw new Error(`jq: ${typeof msg==='string'?msg:JSON.stringify(msg)}`);
}
case'to_entries':
if(!input||typeof input!=='object')throw new Error('jq: to_entries requires object');
return[Object.keys(input).map(k=>({key:k,value:input[k]}))];
case'from_entries':{
const o={};
for(const it of input){
Object.defineProperty(o,String(it.key??it.name??it.k),{value:it.value??it.v,writable:true,enumerable:true,configurable:true});
}
return[o];
}
case'with_entries':{
const entries=Object.keys(input).map(k=>({key:k,value:input[k]}));
const o={};
for(const e of entries){
for(const r of jqEval(a0,e,vars)){
Object.defineProperty(o,String(r.key??r.name),{value:r.value,writable:true,enumerable:true,configurable:true});
}
}
return[o];
}
case'tostring':return[typeof input==='string'?input:JSON.stringify(input)];
case'tonumber':{
const num=Number(input);
if(Number.isNaN(num))throw new Error(`jq: cannot convert ${JSON.stringify(input)} to number`);
return[num];
}
case'ascii_downcase':return[String(input).toLowerCase()];
case'ascii_upcase':return[String(input).toUpperCase()];
case'floor':return[Math.floor(Number(input))];
case'ceil':return[Math.ceil(Number(input))];
case'round':return[Math.round(Number(input))];
default:throw new Error(`jq: unknown function '${nm}' (run 'jq --help' or use 'js -e')`);
}
}
default:throw new Error(`jq: unsupported node ${node.k}`);
}
}
function parseJsonStream(text){
const trimmed=text.trim();
if(!trimmed)return[];
try{
return[JSON.parse(trimmed)];
}catch{
const items=[];
for(const line of trimmed.split(/\r?\n/)){
const t=line.trim();
if(!t)continue;
items.push(JSON.parse(t));
}
return items;
}
}
function createDataCommands(){
return{
async jq(args,state,io){
let raw=false,compact=false,exitStatus=false,slurp=false,nullInput=false,sortKeys=false;
const vars=Object.create(null);
const rest=[];
let endOpts=false;
for(let i=0;i<args.length;i++){
const a=args[i];
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&(a==='-r'||a==='--raw-output'))raw=true;
else if(!endOpts&&(a==='-c'||a==='--compact-output'))compact=true;
else if(!endOpts&&(a==='-e'||a==='--exit-status'))exitStatus=true;
else if(!endOpts&&(a==='-s'||a==='--slurp'))slurp=true;
else if(!endOpts&&(a==='-n'||a==='--null-input'))nullInput=true;
else if(!endOpts&&(a==='-S'||a==='--sort-keys'))sortKeys=true;
else if(!endOpts&&(a==='-M'||a==='--monochrome-output')){}
else if(!endOpts&&a==='--arg'){
if(i+2>=args.length){io.stderr.writeText("jq: --arg requires NAME and VALUE (run 'jq --help')\n");return 2;}
vars[args[++i]]=args[++i];
}else if(!endOpts&&a==='--argjson'){
if(i+2>=args.length){io.stderr.writeText("jq: --argjson requires NAME and JSON (run 'jq --help')\n");return 2;}
const k=args[++i],v=args[++i];
try{vars[k]=JSON.parse(v);}catch(e){io.stderr.writeText(`jq: invalid --argjson: ${e.message}\n`);return 2;}
}else if(!endOpts&&a.startsWith('--'))return badOpt(io,'jq',a,2,true);
else if(!endOpts&&a.startsWith('-')&&a.length>1){
for(const ch of a.slice(1)){
if(ch==='r')raw=true;
else if(ch==='c')compact=true;
else if(ch==='e')exitStatus=true;
else if(ch==='s')slurp=true;
else if(ch==='n')nullInput=true;
else if(ch==='S')sortKeys=true;
else if(ch==='M'){}
else return badOpt(io,'jq','-'+ch,2,true);
}
}else{
rest.push(a);
if(rest.length===1)endOpts=true;
}
}
const filterStr=rest.length?rest[0]:'.';
const files=rest.slice(1);
let ast;
try{
ast=jqParse(filterStr);
}catch(e){
io.stderr.writeText(e.message+'\n');
return 3;
}
let inputs=[];
if(nullInput){
inputs=[null];
}else{
const sources=files.length?files:['-'];
for(const f of sources){
let text;
try{
text=utf8Decode(f==='-'?io.stdin:await state.vfs.readFile(f,state.cwd,state.home));
}catch(e){
io.stderr.writeText(`jq: ${e.message}\n`);
return 2;
}
try{
inputs.push(...parseJsonStream(text));
}catch(e){
io.stderr.writeText(`jq: parse error: ${e.message}\n`);
return 4;
}
}
if(slurp)inputs=[inputs];
}
let lastVal=undefined;
try{
for(const inp of inputs){
await state.guard.tick();
const results=jqEval(ast,inp,vars);
for(const rawV of results){
const v=sortKeys?jqSortKeys(rawV):rawV;
lastVal=v;
if(raw&&typeof v==='string')io.stdout.writeText(v+'\n');
else io.stdout.writeText((compact?JSON.stringify(v):JSON.stringify(v,null,2))+'\n');
}
}
}catch(e){
io.stderr.writeText(e.message+'\n');
return 5;
}
if(exitStatus&&(lastVal===undefined||lastVal===false||lastVal===null))return 1;
return 0;
},
async base64(args,state,io){
let decode=false,wrap=76;
const files=[];
let endOpts=false;
for(let i=0;i<args.length;i++){
const a=args[i];
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&(a==='-d'||a==='--decode'||a==='-D'))decode=true;
else if(!endOpts&&(a==='-i'||a==='--ignore-garbage')){}
else if(!endOpts&&(a==='-w'||a==='--wrap'))wrap=parseInt(args[++i]||'76',10);
else if(!endOpts&&a.startsWith('-w'))wrap=parseInt(a.slice(2),10);
else if(!endOpts&&a.startsWith('-')&&a.length>1)return badOpt(io,'base64',a);
else files.push(a);
}
const f=files[0]||'-';
let data;
try{
data=f==='-'?io.stdin:await state.vfs.readFile(f,state.cwd,state.home);
}catch(e){
io.stderr.writeText(`base64: ${e.message}\n`);
return 1;
}
if(decode){
const cleaned=utf8Decode(data).replace(/\s+/g,'');
try{
io.stdout.write(fromBase64(cleaned));
}catch{
io.stderr.writeText('base64: invalid input\n');
return 1;
}
}else{
const b64=toBase64(data);
if(wrap>0&&b64.length>wrap){
let out='';
for(let i=0;i<b64.length;i+=wrap)out+=b64.slice(i,i+wrap)+'\n';
io.stdout.writeText(out);
}else{
io.stdout.writeText(b64+(b64.length?'\n':''));
}
}
return 0;
},
async sha256sum(args,state,io){
const files=[];
let endOpts=false;
for(const a of args){
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&a.startsWith('-')&&a.length>1)return badOpt(io,'sha256sum',a);
files.push(a);
}
if(!files.length)files.push('-');
let code=0;
for(const f of files){
let data;
try{
data=f==='-'?io.stdin:await state.vfs.readFile(f,state.cwd,state.home);
}catch(e){
io.stderr.writeText(`sha256sum: ${e.message}\n`);
code=1;
continue;
}
const digest=sha256Bytes(data);
io.stdout.writeText(`${digest}  ${f}\n`);
}
return code;
},
};
}

// ==== src/commands/net.js ====
const MAX_CURL_BYTES=64*1024*1024;
function validateUrl(raw){
let u=String(raw||'').trim();
if(!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(u))u='http://'+u;
let parsed;
try{parsed=new URL(u);}catch{throw new Error(`malformed URL: ${raw}`);}
if(parsed.protocol!=='http:'&&parsed.protocol!=='https:'){
throw new Error(`protocol '${parsed.protocol}' is not allowed (only http/https)`);
}
return parsed.toString();
}
function createNetCommands(){
return{
async curl(args,state,io){
const netAllowed=state.phone&&state.phone.network?state.phone.network.allowed:true;
const allowByDefault=state.config.allowFetchWithoutPhoneNetwork!==false;
if(!netAllowed&&!allowByDefault){
io.stderr.writeText('curl: Phone Network is disabled for this computer\n');
return 7;
}
let method=null;
const headers={};
const dataParts=[];
let rawBinaryBody=null;
let outFile=null,remoteName=false,silent=false,showError=false;
let failHttp=false,includeHeaders=false,headOnly=false,dumpHeader=null;
let writeOut=null,getQuery=false,timeoutMs=30000;
let url=null;
let endOpts=false;
for(let i=0;i<args.length;i++){
const a=args[i];
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&(a==='-X'||a==='--request'))method=(args[++i]||'GET').toUpperCase();
else if(!endOpts&&(a==='-H'||a==='--header')){
const h=args[++i]||'';
if(/[\r\n\0]/.test(h)){io.stderr.writeText('curl: invalid characters in header\n');return 2;}
const idx=h.indexOf(':');
if(idx>0)headers[h.slice(0,idx).trim()]=h.slice(idx+1).trim();
}else if(!endOpts&&(a==='-d'||a==='--data'||a==='--data-raw'||a==='--data-binary'||a==='--data-urlencode')){
const val=args[++i]??'';
if(a==='--data-urlencode'){
const eq=val.indexOf('=');
if(eq>=0)dataParts.push(`${val.slice(0,eq)}=${encodeURIComponent(val.slice(eq+1))}`);
else dataParts.push(encodeURIComponent(val));
}else if(a!=='--data-raw'&&val.startsWith('@')){
const fpath=val.slice(1);
try{
const fbytes=fpath==='-'?io.stdin:await state.vfs.readFile(fpath,state.cwd,state.home);
if(a==='--data-binary')rawBinaryBody=fbytes;
else dataParts.push(utf8Decode(fbytes));
}catch(e){
io.stderr.writeText(`curl: ${e.message}\n`);
return 26;
}
}else{
dataParts.push(val);
}
}else if(!endOpts&&(a==='-u'||a==='--user')){
const creds=args[++i]||'';
headers['Authorization']='Basic '+toBase64(utf8Encode(creds));
}else if(!endOpts&&(a==='-A'||a==='--user-agent')){
headers['User-Agent']=args[++i]||'';
}else if(!endOpts&&(a==='-o'||a==='--output')){
outFile=args[++i]||'';
}else if(!endOpts&&(a==='-O'||a==='--remote-name')){
remoteName=true;
}else if(!endOpts&&(a==='-D'||a==='--dump-header')){
dumpHeader=args[++i]||'';
}else if(!endOpts&&(a==='-w'||a==='--write-out')){
writeOut=args[++i]||'';
}else if(!endOpts&&(a==='-m'||a==='--max-time'||a==='--connect-timeout')){
const sec=parseFloat(args[++i]||'30');
if(Number.isFinite(sec)&&sec>0)timeoutMs=Math.round(sec*1000);
}else if(!endOpts&&(a==='-L'||a==='--location'||a==='-k'||a==='--insecure'||a==='--compressed')){
}else if(!endOpts&&(a==='-G'||a==='--get')){
getQuery=true;
}else if(!endOpts&&(a==='-I'||a==='--head')){
headOnly=true;
method='HEAD';
includeHeaders=true;
}else if(!endOpts&&a==='--silent')silent=true;
else if(!endOpts&&a==='--show-error')showError=true;
else if(!endOpts&&a==='--fail')failHttp=true;
else if(!endOpts&&a==='--include')includeHeaders=true;
else if(!endOpts&&a.startsWith('--'))return badOpt(io,'curl',a,2);
else if(!endOpts&&a.startsWith('-')&&a.length>1){
for(const c of a.slice(1)){
if(c==='s')silent=true;
else if(c==='S')showError=true;
else if(c==='f')failHttp=true;
else if(c==='i')includeHeaders=true;
else if(c==='I'){headOnly=true;method='HEAD';includeHeaders=true;}
else if(c==='L'||c==='k'){}
else if(c==='O')remoteName=true;
else if(c==='G')getQuery=true;
else return badOpt(io,'curl','-'+c,2);
}
}else if(!url){
url=a;
}
}
if(!url){
io.stderr.writeText('curl: no URL specified\n');
return 2;
}
let finalUrl;
try{
finalUrl=validateUrl(url);
}catch(e){
io.stderr.writeText(`curl: ${e.message}\n`);
return 3;
}
let body=undefined;
if(getQuery&&dataParts.length){
const sep=finalUrl.includes('?')?'&':'?';
finalUrl+=sep+dataParts.join('&');
}else if(rawBinaryBody!==null){
if(!method)method='POST';
body=rawBinaryBody;
}else if(dataParts.length){
if(!method)method='POST';
const joined=dataParts.join('&');
body=joined;
const hasCT=Object.keys(headers).some(k=>k.toLowerCase()==='content-type');
if(!hasCT)headers['Content-Type']='application/x-www-form-urlencoded';
}
if(!method)method='GET';
if(remoteName&&!outFile){
try{
const pn=new URL(finalUrl).pathname;
outFile=basenamePath(pn)||'index.html';
}catch{
outFile='index.html';
}
}
const startMs=host.now();
let res;
try{
res=await fetchWithTimeout(finalUrl,{
method,
headers,
body,
timeout:timeoutMs,
signal:state.guard.signal,
bytes:true,
stream:true,
},timeoutMs,state.guard.signal);
}catch(e){
if(!silent||showError)io.stderr.writeText(`curl: ${e.message}\n`);
return e.name==='TimeoutError'?28:7;
}
const hdrLines=[`HTTP/1.1 ${res.status}`];
if(res.headers&&typeof res.headers==='object'){
for(const[k,v]of Object.entries(res.headers))hdrLines.push(`${k}: ${v}`);
}
const headerBlock=hdrLines.join('\r\n')+'\r\n\r\n';
if(dumpHeader){
try{
await state.vfs.writeFile(dumpHeader,utf8Encode(headerBlock),{cwd:state.cwd,home:state.home});
}catch(e){
io.stderr.writeText(`curl: ${e.message}\n`);
return 23;
}
}
const chunks=[];
let bodySize=0;
if(!headOnly){
if(typeof res.chunks==='function'){
for await(const rawChunk of res.chunks()){
state.guard.check();
const chunk=toBytes(rawChunk);
bodySize+=chunk.length;
if(bodySize>MAX_CURL_BYTES){
io.stderr.writeText('curl: response exceeded 64 MB safety limit\n');
return 23;
}
chunks.push(chunk);
}
}else if(res.bytes){
const b=toBytes(res.bytes);
chunks.push(b);
bodySize=b.length;
}else if(typeof res.readText==='function'){
const b=utf8Encode(await res.readText());
chunks.push(b);
bodySize=b.length;
}else if(res.text!==undefined){
const b=utf8Encode(res.text);
chunks.push(b);
bodySize=b.length;
}
}
const payload=concatBytes(chunks);
if(failHttp&&res.status>=400){
if(!silent||showError)io.stderr.writeText(`curl: The requested URL returned error: ${res.status}\n`);
return 22;
}
if(outFile){
const content=includeHeaders?concatBytes([utf8Encode(headerBlock),payload]):payload;
try{
await state.vfs.writeFile(outFile,content,{cwd:state.cwd,home:state.home});
}catch(e){
io.stderr.writeText(`curl: ${e.message}\n`);
return 23;
}
}else{
if(includeHeaders)io.stdout.writeText(headerBlock);
if(payload.length)io.stdout.write(payload);
}
if(writeOut!==null){
const elapsed=((host.now()-startMs)/1000).toFixed(3);
const formatted=writeOut
.replace(/\\n/g,'\n')
.replace(/\\t/g,'\t')
.replace(/%\{http_code\}/g,String(res.status))
.replace(/%\{size_download\}/g,String(bodySize))
.replace(/%\{time_total\}/g,elapsed)
.replace(/%\{url_effective\}/g,finalUrl);
io.stdout.writeText(formatted);
}
return 0;
},
};
}

// ==== src/commands/js.js ====
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
function formatJsVal(v){
if(typeof v==='string')return v;
if(v===undefined)return'undefined';
if(v===null||typeof v==='number'||typeof v==='boolean')return String(v);
try{return JSON.stringify(v,null,2);}catch{return String(v);}
}
function createJsCommands(){
async function runJs(args,state,io){
let evalCode=null;
let printExpr=false;
let file=null;
let scriptArgs=[];
for(let i=0;i<args.length;i++){
const a=args[i];
if(a==='--'){
file=args[i+1]??null;
scriptArgs=args.slice(i+2);
break;
}else if(a==='-e'||a==='--eval'){
evalCode=args[++i]??'';
scriptArgs=args.slice(i+1);
break;
}else if(a==='-p'||a==='--print'){
printExpr=true;
evalCode=args[++i]??'';
scriptArgs=args.slice(i+1);
break;
}else if(a==='-v'||a==='--version'){
io.stdout.writeText('LiteShell-JS 1.2.1 (JSCore)\n');
return 0;
}else if(!a.startsWith('-')||a==='-'){
file=a;
scriptArgs=args.slice(i+1);
break;
}else{
return badOpt(io,'js',a);
}
}
let source=evalCode;
if(source===null){
if(file&&file!=='-'){
try{
source=utf8Decode(await state.vfs.readFile(file,state.cwd,state.home));
}catch(e){
io.stderr.writeText(`js: ${e.message}\n`);
return 1;
}
if(source.startsWith('#!')){
const nl=source.indexOf('\n');
source=nl>=0?source.slice(nl+1):'';
}
}else{
source=utf8Decode(io.stdin);
}
}
if(source==null||!source.trim())return 0;
state.guard.check();
const stdinBytes=new Uint8Array(io.stdin);
const stdinText=utf8Decode(stdinBytes);
const envCopy=Object.freeze(Object.assign(Object.create(null),state.env));
const argsCopy=Object.freeze(scriptArgs.slice());
const sandboxConsole=Object.freeze({
log:(...a)=>io.stdout.writeText(a.map(formatJsVal).join(' ')+'\n'),
info:(...a)=>io.stdout.writeText(a.map(formatJsVal).join(' ')+'\n'),
warn:(...a)=>io.stderr.writeText(a.map(formatJsVal).join(' ')+'\n'),
error:(...a)=>io.stderr.writeText(a.map(formatJsVal).join(' ')+'\n'),
});
const sandboxFs=Object.freeze({
async readFile(p,encoding='utf8'){
state.guard.check();
const bytes=await state.vfs.readFile(p,state.cwd,state.home);
return encoding===null||encoding==='bytes'?bytes:utf8Decode(bytes);
},
async writeFile(p,data,opts={}){
state.guard.check();
const bytes=isUint8Array(data)?toBytes(data):utf8Encode(String(data));
await state.vfs.writeFile(p,bytes,{append:Boolean(opts.append),cwd:state.cwd,home:state.home});
},
async readdir(p='.'){
state.guard.check();
return await state.vfs.readdir(p,state.cwd,state.home);
},
async stat(p){
state.guard.check();
return await state.vfs.stat(p,state.cwd,state.home);
},
async exists(p){
state.guard.check();
return Boolean(await state.vfs.stat(p,state.cwd,state.home));
},
async mkdir(p,opts={recursive:true}){
state.guard.check();
await state.vfs.mkdir(p,{recursive:opts.recursive!==false,cwd:state.cwd,home:state.home});
},
async rm(p,opts={}){
state.guard.check();
await state.vfs.remove(p,{recursive:Boolean(opts.recursive),force:Boolean(opts.force),cwd:state.cwd,home:state.home});
},
resolve(p){
return normalizePath(p,state.cwd,state.home);
},
});
const sandboxFetch=async(url,opts={})=>{
state.guard.check();
const netAllowed=state.phone&&state.phone.network?state.phone.network.allowed:true;
const allowByDefault=state.config.allowFetchWithoutPhoneNetwork!==false;
if(!netAllowed&&!allowByDefault){
throw new Error('Phone Network is disabled for this computer');
}
const parsed=new URL(String(url));
if(parsed.protocol!=='http:'&&parsed.protocol!=='https:'){
throw new Error(`disallowed URL protocol: ${parsed.protocol}`);
}
const tMs=Math.min(Number(opts.timeout)||30000,120000);
return await fetchWithTimeout(parsed.toString(),{
method:opts.method||'GET',
headers:opts.headers||{},
body:opts.body,
timeout:tMs,
signal:state.guard.signal,
bytes:Boolean(opts.bytes),
},tMs,state.guard.signal);
};
const sandboxSleep=async(ms)=>{
await host.sleep(Math.max(0,Number(ms)||0),state.guard.signal);
state.guard.check();
};
const paramNames=[
'host','ComputerProvider','registerComputerProvider',
'globalThis','self','window','global','Function',
'stdin','stdinBytes','args','env','cwd',
'console','print','fs','fetch','sleep','process',
];
const body=printExpr
?`'use strict';\nconst __res = (\n${source}\n);\nif (__res !== undefined) console.log(__res);`
:`'use strict';\n${source}`;
let fn;
try{
fn=new AsyncFunction(...paramNames,body);
}catch(e){
io.stderr.writeText(`js: syntax error: ${e.message}\n`);
return 1;
}
const sandboxProcess=Object.freeze({
argv:['js',file||'-e',...scriptArgs],
env:envCopy,
cwd:()=>state.cwd,
});
const safeGlobal=Object.freeze({
console:sandboxConsole,
JSON,Math,Date,RegExp,Array,Object,Map,Set,Number,String,Boolean,Promise,Uint8Array,URL,
});
try{
await fn(
undefined,undefined,undefined,
safeGlobal,safeGlobal,undefined,safeGlobal,undefined,
stdinText,stdinBytes,argsCopy,envCopy,state.cwd,
sandboxConsole,sandboxConsole.log,sandboxFs,sandboxFetch,sandboxSleep,sandboxProcess,
);
state.guard.check();
return 0;
}catch(e){
if(e&&e.name==='AbortExecError')throw e;
io.stderr.writeText(`js: ${e&&e.message?e.message:String(e)}\n`);
return 1;
}
}
return{
js:runJs,
node:runJs,
};
}

// ==== src/runtime/ssh.js ====
const MAX_REMOTE_FILE_BYTES=32*1024*1024;
const MAX_REMOTE_SEARCH_BYTES=8*1024*1024;
const ATOMIC_APPEND_THRESHOLD=4*1024*1024;
const PROTECTED_REMOTE_DIRS=new Set([
'/','/etc','/bin','/sbin','/usr','/var','/lib','/lib64',
'/boot','/dev','/proc','/sys','/System','/Applications',
'/Library','/Users','/home','/root',
]);
const PROTECTED_CASE_PATTERN='/|/etc|/bin|/sbin|/usr|/var|/lib|/lib64|/boot|/dev|/proc|/sys|/System|/Applications|/Library|/Users|/home|/root';
function q(s){
return host.shellQuote(String(s));
}
function assertCleanPath(p){
if(String(p).includes('\0')){
throw new VfsError('EINVAL',String(p),'Invalid NUL byte in path');
}
}
function buildJailPreamble(rootReal,remoteTarget,{allowMissingLeaf=false}={}){
return(
`R=${q(rootReal)}; P=${q(remoteTarget)}; `+
`rdir() { (cd -P -- "$1" 2>/dev/null && pwd -P); }; `+
`in_root() { case "$1" in "$R"|"$R"/*) return 0;; *) [ "$R" = "/" ] && return 0 || return 1;; esac; }; `+
`if [ -d "$P" ] && [ ! -L "$P" ]; then `+
`  REAL=$(rdir "$P") || exit 44; `+
`elif [ -L "$P" ]; then `+
`  D=$(dirname -- "$P"); B=$(basename -- "$P"); `+
`  RD=$(rdir "$D") || exit 44; `+
`  in_root "$RD" || exit 77; `+
`  LT=$(readlink -f -- "$P" 2>/dev/null); `+
`  if [ -z "$LT" ]; then `+
`    RAW=$(readlink -- "$P" 2>/dev/null) || exit 77; `+
`    case "$RAW" in /*) LT="$RAW" ;; *) LT="$RD/$RAW" ;; esac; `+
`    TD=$(rdir "$(dirname -- "$LT")") || exit 77; `+
`    TB=$(basename -- "$LT"); `+
`    LT=$([ "$TD" = "/" ] && printf '/%s' "$TB" || printf '%s/%s' "$TD" "$TB"); `+
`  fi; `+
`  REAL="$LT"; `+
`else `+
`  D=$(dirname -- "$P"); B=$(basename -- "$P"); `+
`  RD=$(rdir "$D") || exit 44; `+
`  in_root "$RD" || exit 77; `+
`  if [ "$RD" = "/" ]; then REAL="/$B"; else REAL="$RD/$B"; fi; `+
`  ${allowMissingLeaf?'':'[ -e "$REAL" ] || exit 44; '}`+
`fi; `+
`in_root "$REAL" || exit 77; `
);
}
const WRITE_JAIL_SCRIPT_HEAD=
'b64d(){ printf %s "$1"|base64 -d 2>/dev/null||printf %s "$1"|base64 -D;}; '+
'R=$(b64d "$1"); P=$(b64d "$2"); TN="$3"; '+
'rdir(){ (cd -P -- "$1" 2>/dev/null && pwd -P);}; '+
'in_root(){ case "$1" in "$R"|"$R"/*) return 0;; *) [ "$R" = "/" ] && return 0 || return 1;; esac;}; '+
'if [ -d "$P" ] && [ ! -L "$P" ]; then REAL=$(rdir "$P") || exit 44; '+
'elif [ -L "$P" ]; then '+
'D=$(dirname -- "$P"); B=$(basename -- "$P"); RD=$(rdir "$D") || exit 44; in_root "$RD" || exit 77; '+
'LT=$(readlink -f -- "$P" 2>/dev/null); '+
'if [ -z "$LT" ]; then '+
'RAW=$(readlink -- "$P" 2>/dev/null) || exit 77; '+
'case "$RAW" in /*) LT="$RAW";; *) LT="$RD/$RAW";; esac; '+
'TD=$(rdir "$(dirname -- "$LT")") || exit 77; TB=$(basename -- "$LT"); '+
'LT=$([ "$TD" = "/" ] && printf "/%s" "$TB" || printf "%s/%s" "$TD" "$TB"); '+
'fi; REAL="$LT"; '+
'else '+
'D=$(dirname -- "$P"); B=$(basename -- "$P"); RD=$(rdir "$D") || exit 44; in_root "$RD" || exit 77; '+
'if [ "$RD" = "/" ]; then REAL="/$B"; else REAL="$RD/$B"; fi; '+
'fi; '+
'in_root "$REAL" || exit 77; [ ! -d "$REAL" ] || exit 21; '+
'T="$(dirname -- "$REAL")/$TN"; '+
'cln(){ rm -f -- "$T";}; '+
'pm(){ if [ -e "$REAL" ]; then chmod --reference="$REAL" "$T" 2>/dev/null || { M=$(stat -c %a "$REAL" 2>/dev/null || stat -f %Lp "$REAL" 2>/dev/null); [ -n "$M" ] && chmod "$M" "$T" 2>/dev/null || true;}; else chmod 644 "$T" 2>/dev/null || true; fi;}; ';
const WRITE_OVERWRITE_SCRIPT=
WRITE_JAIL_SCRIPT_HEAD+
'umask 077; trap cln EXIT INT TERM HUP; cat > "$T" || exit 1; pm; mv -f -- "$T" "$REAL" && trap - EXIT INT TERM HUP';
const WRITE_APPEND_SCRIPT=
WRITE_JAIL_SCRIPT_HEAD+
`SZ=$([ -e "$REAL" ] && wc -c < "$REAL" 2>/dev/null | tr -d " " || echo 0); `+
`if [ "\${SZ:-0}" -le ${ATOMIC_APPEND_THRESHOLD} ]; then `+
'umask 077; trap cln EXIT INT TERM HUP; '+
'if [ -e "$REAL" ]; then cp -- "$REAL" "$T" || exit 1; else : > "$T" || exit 1; fi; '+
'cat >> "$T" || exit 1; pm; mv -f -- "$T" "$REAL" && trap - EXIT INT TERM HUP; '+
'else cat >> "$REAL" || exit 1; fi';
function mapRemoteExitError(code,displayPath,stderr,fallbackMsg){
const errText=(stderr||'').trim();
if(code===44)return new VfsError('ENOENT',displayPath,'No such file or directory');
if(code===77)return new VfsError('EACCES',displayPath,'Path escapes configured SSH root');
if(code===20)return new VfsError('ENOTDIR',displayPath,'Not a directory');
if(code===21)return new VfsError('EISDIR',displayPath,'Is a directory');
if(code===16)return new VfsError('EBUSY',displayPath,'Refusing to modify protected system directory');
if(code===17)return new VfsError('EEXIST',displayPath,'File exists');
if(code===27)return new VfsError('EFBIG',displayPath,`Remote file exceeds ${Math.round(MAX_REMOTE_FILE_BYTES/1048576)} MB limit`);
if(code===13)return new VfsError('EACCES',displayPath,errText||'Permission denied');
return new VfsError('EIO',displayPath,errText||`${fallbackMsg} (exit ${code})`);
}
class SSHManager{
constructor(){
this._computerId='';
this._connPromise=null;
}
async getConnection(computerId){
const id=String(computerId||'').trim();
if(!id){
throw new Error('no SSH computer configured (select one in Settings → Computers → LiteShell SSH)');
}
if(!host.ssh||typeof host.ssh.connect!=='function'){
throw new Error('host.ssh is unavailable in this Minis build');
}
if(this._connPromise&&this._computerId===id){
const alive=await this._connPromise.then(c=>(c&&typeof c.alive==='function'?c.alive():false),()=>false);
if(alive)return await this._connPromise;
await this._connPromise.then(c=>c&&c.close()).catch(()=>{});
this._connPromise=null;
}else if(this._connPromise&&this._computerId!==id){
const old=this._connPromise;
this._connPromise=null;
await old.then(c=>c&&c.close()).catch(()=>{});
}
this._computerId=id;
const p=host.ssh.connect({computer:id});
this._connPromise=p;
try{
return await p;
}catch(e){
if(this._connPromise===p)this._connPromise=null;
throw e;
}
}
async close(){
const p=this._connPromise;
this._connPromise=null;
this._computerId='';
if(p){
await p.then(c=>c&&c.close()).catch(()=>{});
}
}
}
class RemoteFS{
constructor({sshManager,computerId,sshRoot='~',readOnly=false,guard}){
this.sshManager=sshManager;
this.computerId=String(computerId||'').trim();
this.sshRootSpec=String(sshRoot||'~').trim()||'~';
this.readOnly=Boolean(readOnly);
this.guard=guard;
this._rootReal=null;
this._statCache=new Map();
this._dirCache=new Map();
}
get configured(){
return Boolean(this.computerId);
}
get maxFileBytes(){
return MAX_REMOTE_FILE_BYTES;
}
_assertWritable(displayPath){
if(this.readOnly){
throw new VfsError('EROFS',displayPath,'SSH remote is configured as read-only');
}
}
_invalidateCache(remoteRel){
this._statCache.delete(remoteRel);
this._dirCache.delete(remoteRel);
this._dirCache.delete(dirnamePath(remoteRel));
const prefix=remoteRel==='/'?'/':remoteRel+'/';
for(const k of this._statCache.keys())if(k.startsWith(prefix))this._statCache.delete(k);
for(const k of this._dirCache.keys())if(k.startsWith(prefix))this._dirCache.delete(k);
}
async _conn(){
this.guard.check();
return await this.sshManager.getConnection(this.computerId);
}
async _runPosix(script){
const conn=await this._conn();
return await conn.run('/bin/sh -s',{stdin:script+'\n',signal:this.guard.signal});
}
async resolveRoot(){
if(this._rootReal!==null)return this._rootReal;
assertCleanPath(this.sshRootSpec);
let script;
if(this.sshRootSpec==='~'){
script='cd && pwd -P';
}else if(this.sshRootSpec.startsWith('~/')){
script=`cd && cd -P -- ${q(this.sshRootSpec.slice(2))} && pwd -P`;
}else{
script=`cd -P -- ${q(this.sshRootSpec)} && pwd -P`;
}
const r=await this._runPosix(script);
if(r.exit!==0){
throw new VfsError('ENOENT','/remote',`SSH root '${this.sshRootSpec}' not accessible: ${(r.stderr||'').trim()}`);
}
const resolved=String(r.stdout||'').trim().split('\n')[0]||'/';
this._rootReal=resolved.length>1?resolved.replace(/\/+$/,''):'/';
return this._rootReal;
}
_toRemoteTarget(rootReal,remoteRel){
assertCleanPath(remoteRel);
if(remoteRel==='/'||remoteRel==='')return rootReal;
const clean=remoteRel.replace(/^\/+/,'');
return rootReal==='/'?'/'+clean:rootReal+'/'+clean;
}
_disp(remoteRel){
return remoteRel==='/'?'/remote':'/remote'+remoteRel;
}
async stat(remoteRel){
if(!this.configured){
return remoteRel==='/'?{isDir:true,size:0,mtimeMs:0}:null;
}
if(this._statCache.has(remoteRel))return this._statCache.get(remoteRel);
const root=await this.resolveRoot();
const target=this._toRemoteTarget(root,remoteRel);
const script=
buildJailPreamble(root,target)+
`[ -e "$REAL" ] || exit 44; `+
`if [ -d "$REAL" ]; then t=d; s=0; else t=f; s=$(wc -c < "$REAL" 2>/dev/null | tr -d ' '); fi; `+
`m=$(stat -c '%Y' "$REAL" 2>/dev/null || stat -f '%m' "$REAL" 2>/dev/null || echo 0); `+
`printf '%s %s %s\\n' "$t" "\${s:-0}" "\${m:-0}"`;
const r=await this._runPosix(script);
if(r.exit===44){
this._statCache.set(remoteRel,null);
return null;
}
if(r.exit!==0){
throw mapRemoteExitError(r.exit,this._disp(remoteRel),r.stderr,'remote stat failed');
}
const parts=String(r.stdout||'').trim().split(/\s+/);
const st={
isDir:parts[0]==='d',
size:parseInt(parts[1],10)||0,
mtimeMs:(parseInt(parts[2],10)||0)*1000,
};
this._statCache.set(remoteRel,st);
return st;
}
async readdir(remoteRel){
if(!this.configured){
throw new VfsError('EACCES',this._disp(remoteRel),'no SSH computer configured in settings');
}
if(this._dirCache.has(remoteRel))return this._dirCache.get(remoteRel).slice();
const root=await this.resolveRoot();
const target=this._toRemoteTarget(root,remoteRel);
const script=
buildJailPreamble(root,target)+
`[ -d "$REAL" ] || exit 20; `+
`cd -- "$REAL" || exit 13; `+
`for f in .[!.]* ..?* *; do `+
`  [ -e "$f" ] || [ -L "$f" ] || continue; `+
`  if [ -d "$f" ]; then t=d; s=0; else t=f; s=$(wc -c < "$f" 2>/dev/null | tr -d ' '); fi; `+
`  printf '%s\\t%s\\t%s\\036' "$t" "\${s:-0}" "$f"; `+
`done`;
const r=await this._runPosix(script);
if(r.exit!==0){
throw mapRemoteExitError(r.exit,this._disp(remoteRel),r.stderr,'remote readdir failed');
}
const entries=[];
const raw=String(r.stdout||'');
for(const rec of raw.split('\x1e')){
if(!rec)continue;
const t1=rec.indexOf('\t');
const t2=t1>=0?rec.indexOf('\t',t1+1):-1;
if(t1<0||t2<0)continue;
const isDir=rec.slice(0,t1)==='d';
const size=parseInt(rec.slice(t1+1,t2),10)||0;
const name=rec.slice(t2+1);
if(!name||name==='.'||name==='..')continue;
entries.push({name,isDir,size,mtimeMs:0});
}
this._dirCache.set(remoteRel,entries);
const base=remoteRel==='/'?'':remoteRel;
for(const e of entries){
this._statCache.set(base+'/'+e.name,{isDir:e.isDir,size:e.size,mtimeMs:e.mtimeMs});
}
return entries.slice();
}
async readFile(remoteRel){
if(!this.configured){
throw new VfsError('EACCES',this._disp(remoteRel),'no SSH computer configured in settings');
}
const root=await this.resolveRoot();
const target=this._toRemoteTarget(root,remoteRel);
const conn=await this._conn();
const script=
buildJailPreamble(root,target)+
`[ -e "$REAL" ] || exit 44; `+
`[ ! -d "$REAL" ] || exit 21; `+
`SZ=$(wc -c < "$REAL" 2>/dev/null | tr -d ' '); `+
`[ "\${SZ:-0}" -le ${MAX_REMOTE_FILE_BYTES} ] || exit 27; `+
`cat -- "$REAL"\n`;
const outChunks=[];
const errChunks=[];
let total=0;
let exitCode=null;
for await(const ev of conn.exec('/bin/sh -s',{stdin:script,signal:this.guard.signal,base64:true})){
this.guard.check();
if(ev.stdout!==undefined){
const b=ev.base64?fromBase64(ev.stdout):toBytes(ev.stdout);
total+=b.length;
if(total>MAX_REMOTE_FILE_BYTES){
throw new VfsError('EFBIG',this._disp(remoteRel),`Remote file exceeds ${Math.round(MAX_REMOTE_FILE_BYTES/1048576)} MB limit`);
}
outChunks.push(b);
}
if(ev.stderr!==undefined){
errChunks.push(ev.base64?fromBase64(ev.stderr):toBytes(ev.stderr));
}
if(ev.exit!==undefined)exitCode=ev.exit;
}
if(exitCode!==0){
const errText=utf8Decode(concatBytes(errChunks));
throw mapRemoteExitError(exitCode??1,this._disp(remoteRel),errText,'remote read failed');
}
return concatBytes(outChunks);
}
async writeFile(remoteRel,bytes,{append=false}={}){
if(!this.configured){
throw new VfsError('EACCES',this._disp(remoteRel),'no SSH computer configured in settings');
}
this._assertWritable(this._disp(remoteRel));
const data=toBytes(bytes);
if(data.length>MAX_REMOTE_FILE_BYTES){
throw new VfsError('EFBIG',this._disp(remoteRel),`Write exceeds ${Math.round(MAX_REMOTE_FILE_BYTES/1048576)} MB limit`);
}
const root=await this.resolveRoot();
const target=this._toRemoteTarget(root,remoteRel);
const conn=await this._conn();
const tmpName=`.liteshell.tmp.${host.uuid().replace(/[^a-zA-Z0-9]/g,'')}`;
const b64Root=toBase64(utf8Encode(root));
const b64Target=toBase64(utf8Encode(target));
const script=append?WRITE_APPEND_SCRIPT:WRITE_OVERWRITE_SCRIPT;
const cmd=`/bin/sh -c '${script}' _ ${b64Root} ${b64Target} ${tmpName}`;
const r=await conn.run(cmd,{stdin:data,signal:this.guard.signal});
if(r.exit!==0){
throw mapRemoteExitError(r.exit,this._disp(remoteRel),r.stderr,'remote write failed');
}
this._invalidateCache(remoteRel);
}
async mkdir(remoteRel,{recursive=false}={}){
if(!this.configured){
throw new VfsError('EACCES',this._disp(remoteRel),'no SSH computer configured in settings');
}
this._assertWritable(this._disp(remoteRel));
if(remoteRel==='/'){
if(recursive)return;
throw new VfsError('EEXIST','/remote','File exists');
}
const root=await this.resolveRoot();
const target=this._toRemoteTarget(root,remoteRel);
if(recursive){
const segs=remoteRel.split('/').filter(Boolean);
let cur=root==='/'?'':root;
for(const seg of segs){
cur+='/'+seg;
const stepScript=
buildJailPreamble(root,cur,{allowMissingLeaf:true})+
`if [ -e "$REAL" ]; then [ -d "$REAL" ] || exit 17; else mkdir -- "$REAL" || exit 1; fi`;
const r=await this._runPosix(stepScript);
if(r.exit!==0){
throw mapRemoteExitError(r.exit,this._disp(remoteRel),r.stderr,'remote mkdir failed');
}
}
this._invalidateCache(remoteRel);
return;
}
const script=
buildJailPreamble(root,target,{allowMissingLeaf:true})+
`if [ -e "$REAL" ]; then exit 17; fi; mkdir -- "$REAL"`;
const r=await this._runPosix(script);
if(r.exit!==0){
throw mapRemoteExitError(r.exit,this._disp(remoteRel),r.stderr,'remote mkdir failed');
}
this._invalidateCache(remoteRel);
}
async remove(remoteRel,{recursive=false,force=false}={}){
if(!this.configured){
throw new VfsError('EACCES',this._disp(remoteRel),'no SSH computer configured in settings');
}
this._assertWritable(this._disp(remoteRel));
if(remoteRel==='/'){
throw new VfsError('EBUSY','/remote','Cannot remove SSH mount root');
}
const root=await this.resolveRoot();
const target=this._toRemoteTarget(root,remoteRel);
if(PROTECTED_REMOTE_DIRS.has(target)){
throw new VfsError('EBUSY',this._disp(remoteRel),'Refusing to remove protected system directory');
}
const flagChars=(recursive?'r':'')+(force?'f':'');
const rmCmd=flagChars?`rm -${flagChars} -- "$REAL"`:`rm -- "$REAL"`;
const script=
buildJailPreamble(root,target,{allowMissingLeaf:force})+
`if [ ! -e "$REAL" ] && [ ! -L "$REAL" ]; then ${force?'exit 0':'exit 44'}; fi; `+
`if [ "$REAL" = "$R" ]; then exit 16; fi; `+
`case "$REAL" in ${PROTECTED_CASE_PATTERN}) exit 16 ;; esac; `+
`${recursive?'':'[ ! -d "$REAL" ] || exit 21; '}`+
rmCmd;
const r=await this._runPosix(script);
if(r.exit!==0){
throw mapRemoteExitError(r.exit,this._disp(remoteRel),r.stderr,'remote remove failed');
}
this._invalidateCache(remoteRel);
}
async rename(srcRel,dstRel){
if(!this.configured){
throw new VfsError('EACCES',this._disp(srcRel),'no SSH computer configured in settings');
}
this._assertWritable(this._disp(dstRel));
if(srcRel==='/'||dstRel==='/'){
throw new VfsError('EBUSY','/remote','Cannot move SSH mount root');
}
const root=await this.resolveRoot();
const srcTarget=this._toRemoteTarget(root,srcRel);
const dstTarget=this._toRemoteTarget(root,dstRel);
if(PROTECTED_REMOTE_DIRS.has(srcTarget)){
throw new VfsError('EBUSY',this._disp(srcRel),'Refusing to move protected system directory');
}
const script=
buildJailPreamble(root,srcTarget)+
`SRC="$REAL"; `+
`if [ "$SRC" = "$R" ]; then exit 16; fi; `+
`case "$SRC" in ${PROTECTED_CASE_PATTERN}) exit 16 ;; esac; `+
buildJailPreamble(root,dstTarget,{allowMissingLeaf:true})+
`mv -f -- "$SRC" "$REAL"`;
const r=await this._runPosix(script);
if(r.exit!==0){
throw mapRemoteExitError(r.exit,this._disp(dstRel),r.stderr,'remote move failed');
}
this._invalidateCache(srcRel);
this._invalidateCache(dstRel);
}
async copy(srcRel,dstRel,{recursive=false}={}){
if(!this.configured){
throw new VfsError('EACCES',this._disp(srcRel),'no SSH computer configured in settings');
}
this._assertWritable(this._disp(dstRel));
if(dstRel.startsWith(srcRel+'/')){
throw new VfsError('EINVAL',this._disp(dstRel),`Cannot copy directory '${this._disp(srcRel)}' into itself`);
}
const root=await this.resolveRoot();
const srcTarget=this._toRemoteTarget(root,srcRel);
const dstTarget=this._toRemoteTarget(root,dstRel);
const cpFlags=recursive?'-PR':'-P';
const script=
buildJailPreamble(root,srcTarget)+
`SRC="$REAL"; `+
`${recursive?'':'[ ! -d "$SRC" ] || exit 21; '}`+
buildJailPreamble(root,dstTarget,{allowMissingLeaf:true})+
`cp ${cpFlags} -- "$SRC" "$REAL"`;
const r=await this._runPosix(script);
if(r.exit!==0){
throw mapRemoteExitError(r.exit,this._disp(dstRel),r.stderr,'remote copy failed');
}
this._invalidateCache(dstRel);
}
_rewriteRemotePrefix(rawPath,actualStart,dispPath,rootReal){
if(rootReal!=='/'&&rawPath!==rootReal&&!rawPath.startsWith(rootReal+'/')){
return null;
}
const baseDisp=dispPath==='/'?'':dispPath.replace(/\/$/,'');
if(rawPath===actualStart)return dispPath;
if(actualStart==='/')return baseDisp+rawPath;
if(rawPath.startsWith(actualStart+'/')){
return baseDisp+rawPath.slice(actualStart.length);
}
return null;
}
async findRemote(rootRel,dispPath,{maxDepth=Infinity,minDepth=0,print0=false,predSpecs=[]},io){
if(!this.configured)return{fallback:true};
const root=await this.resolveRoot();
const target=this._toRemoteTarget(root,rootRel);
const findArgs=[];
if(Number.isFinite(minDepth)&&minDepth>0)findArgs.push('-mindepth',String(Math.floor(minDepth)));
if(Number.isFinite(maxDepth)&&maxDepth>=0)findArgs.push('-maxdepth',String(Math.floor(maxDepth)));
const dispNorm=dispPath.replace(/\/+$/,'')||'/';
for(const p of predSpecs){
assertCleanPath(p.val||'');
if(p.neg)findArgs.push('!');
if(p.type==='name'||p.type==='iname'){
findArgs.push('-'+p.type,q(p.val));
}else if(p.type==='path'||p.type==='ipath'){
let pat=String(p.val||'');
if(pat===dispNorm){
findArgs.push('-'+p.type,'"$REAL"');
}else if(pat.startsWith(dispNorm+'/')){
findArgs.push('-'+p.type,`"$REAL"${q(pat.slice(dispNorm.length))}`);
}else if(pat.startsWith('/remote/')){
findArgs.push('-'+p.type,`"$R"${q(pat.slice('/remote'.length))}`);
}else{
findArgs.push('-'+p.type,q(pat));
}
}else if(p.type==='type'){
if(p.val!=='f'&&p.val!=='d')return{fallback:true};
findArgs.push('-type',p.val);
}else if(p.type==='empty'){
findArgs.push('-empty');
}else if(p.type==='size'){
if(!/^[+-]?[0-9]+[cbkMG]?$/.test(p.val))return{fallback:true};
findArgs.push('-size',q(p.val));
}else{
return{fallback:true};
}
}
const script=
buildJailPreamble(root,target)+
`printf '%s\\0' "$REAL"; `+
`find -P "$REAL" ${findArgs.join(' ')} -print0\n`;
const conn=await this._conn();
let total=0;
let truncated=false;
let exitCode=null;
let actualStart=null;
let carry=EMPTY_BYTES;
const errChunks=[];
let emittedCount=0;
const handleRecord=(recBytes)=>{
const text=utf8Decode(recBytes);
if(actualStart===null){
actualStart=text;
return;
}
if(!text)return;
const mapped=this._rewriteRemotePrefix(text,actualStart,dispPath,root);
if(mapped!==null){
io.stdout.writeText(mapped+(print0?'\0':'\n'));
emittedCount++;
}
};
for await(const ev of conn.exec('/bin/sh -s',{stdin:script,signal:this.guard.signal,base64:true})){
this.guard.check();
if(ev.stdout!==undefined&&!truncated){
const b=ev.base64?fromBase64(ev.stdout):toBytes(ev.stdout);
total+=b.length;
if(total>MAX_REMOTE_SEARCH_BYTES){
truncated=true;
io.stderr.writeText('find: remote output truncated at 8 MB limit\n');
continue;
}
const buf=carry.length?concatBytes([carry,b]):b;
let start=0;
for(let k=0;k<buf.length;k++){
if(buf[k]===0){
handleRecord(buf.subarray(start,k));
start=k+1;
}
}
carry=start<buf.length?new Uint8Array(buf.subarray(start)):EMPTY_BYTES;
}
if(ev.stderr!==undefined){
errChunks.push(ev.base64?fromBase64(ev.stderr):toBytes(ev.stderr));
}
if(ev.exit!==undefined)exitCode=ev.exit;
}
if(carry.length&&!truncated)handleRecord(carry);
if(exitCode===77){
throw new VfsError('EACCES',dispPath,'Path escapes configured SSH root');
}
if(exitCode===44){
io.stderr.writeText(`find: '${dispPath}': No such file or directory\n`);
return{fallback:false,code:1};
}
const errText=utf8Decode(concatBytes(errChunks)).trim();
if(exitCode!==0&&emittedCount===0&&/unknown|unrecognized|invalid|illegal option|usage:/i.test(errText)){
return{fallback:true};
}
if(errText)io.stderr.writeText(errText+'\n');
return{fallback:false,code:exitCode===0?0:1};
}
async searchRemote(rootRel,dispPath,opts,io){
if(!this.configured)return{fallback:true};
const root=await this.resolveRoot();
const target=this._toRemoteTarget(root,rootRel);
for(const p of(opts.patterns||[]))assertCleanPath(p);
for(const g of(opts.globs||[]))assertCleanPath(g);
const rgFlags=['--no-follow','--color=never','--no-heading'];
if(opts.filesMode){
rgFlags.push('--files');
}else{
if(opts.ignoreCase)rgFlags.push('-i');
else if(opts.smartCase)rgFlags.push('-S');
if(opts.fixed)rgFlags.push('-F');
if(opts.word)rgFlags.push('-w');
if(opts.invert)rgFlags.push('-v');
if(opts.filesOnly)rgFlags.push('-l');
else if(opts.countOnly)rgFlags.push('-c');
if(opts.onlyMatch)rgFlags.push('-o');
if(opts.quiet)rgFlags.push('-q');
if(opts.lineNum&&!opts.noLineNum&&!opts.filesOnly&&!opts.countOnly)rgFlags.push('-n');
else if(opts.noLineNum)rgFlags.push('-N');
if(opts.forceFilename||opts.multiTarget)rgFlags.push('-H');
else if(opts.noFilename)rgFlags.push('--no-filename');
if(Number.isFinite(opts.maxCount))rgFlags.push('-m',String(opts.maxCount));
if(opts.afterCtx>0)rgFlags.push('-A',String(opts.afterCtx));
if(opts.beforeCtx>0)rgFlags.push('-B',String(opts.beforeCtx));
for(const p of opts.patterns)rgFlags.push('-e',q(p));
}
if(opts.hidden)rgFlags.push('--hidden');
if(opts.noIgnore)rgFlags.push('--no-ignore');
for(const g of opts.globs)rgFlags.push('-g',q(g));
const canGrep=!opts.filesMode&&opts.globs.length===0;
let grepBranch='exit 86';
if(canGrep){
const gFlags=['-r','-I'];
gFlags.push(opts.fixed?'-F':'-E');
const effIgnore=opts.ignoreCase||(opts.smartCase&&!/[A-Z]/.test(opts.patterns.join('')));
if(effIgnore)gFlags.push('-i');
if(opts.word)gFlags.push('-w');
if(opts.invert)gFlags.push('-v');
if(opts.filesOnly)gFlags.push('-l');
else if(opts.countOnly)gFlags.push('-c');
if(opts.onlyMatch)gFlags.push('-o');
if(opts.quiet)gFlags.push('-q');
if(opts.lineNum&&!opts.noLineNum&&!opts.filesOnly&&!opts.countOnly)gFlags.push('-n');
if(opts.forceFilename||opts.multiTarget)gFlags.push('-H');
else if(opts.noFilename)gFlags.push('-h');
if(Number.isFinite(opts.maxCount))gFlags.push('-m',String(opts.maxCount));
if(opts.afterCtx>0)gFlags.push('-A',String(opts.afterCtx));
if(opts.beforeCtx>0)gFlags.push('-B',String(opts.beforeCtx));
if(opts.isRg&&!opts.noIgnore){
gFlags.push('--exclude-dir=.git','--exclude-dir=node_modules');
}
if(opts.isRg&&!opts.hidden){
gFlags.push("--exclude='.*'");
if(!rootRel.split('/').some(seg=>seg.startsWith('.'))){
gFlags.push("--exclude-dir='.*'");
}
}
for(const p of opts.patterns)gFlags.push('-e',q(p));
grepBranch=`grep ${gFlags.join(' ')} -- "$REAL"`;
}
const headerMarker='__LITESHELL_ROOT__';
const script=
buildJailPreamble(root,target)+
`printf '${headerMarker}%s\\n' "$REAL"; `+
`if command -v rg >/dev/null 2>&1; then `+
`  rg ${rgFlags.join(' ')} -- "$REAL"; `+
`elif command -v grep >/dev/null 2>&1; then `+
`  ${grepBranch}; `+
`else exit 86; fi\n`;
const conn=await this._conn();
let total=0;
let truncated=false;
let exitCode=null;
let actualStart=null;
let textCarry='';
const errChunks=[];
let emitted=0;
const rewriteLine=(line)=>{
if(actualStart===null&&line.startsWith(headerMarker)){
actualStart=line.slice(headerMarker.length);
return null;
}
if(actualStart===null)return null;
if(line==='--')return'--';
const baseDisp=dispPath==='/'?'':dispPath.replace(/\/$/,'');
if(line===actualStart)return dispPath;
if(actualStart==='/'){
if(line.startsWith('/'))return baseDisp+line;
return line;
}
if(line.startsWith(actualStart+'/')){
return baseDisp+line.slice(actualStart.length);
}
if(line.startsWith(actualStart+':')||line.startsWith(actualStart+'-')){
return dispPath+line.slice(actualStart.length);
}
if(line.startsWith('/')&&root!=='/'&&!line.startsWith(root+'/')&&!line.startsWith(root+':')&&!line.startsWith(root+'-')){
return null;
}
return line;
};
const flushLines=(chunkStr,final=false)=>{
const combined=textCarry+chunkStr;
const parts=combined.split('\n');
textCarry=final?'':parts.pop();
for(const ln of parts){
if(final&&ln===''&&parts.length===1)continue;
const out=rewriteLine(ln);
if(out!==null){
io.stdout.writeText(out+'\n');
emitted++;
}
}
};
for await(const ev of conn.exec('/bin/sh -s',{stdin:script,signal:this.guard.signal,base64:true})){
this.guard.check();
if(ev.stdout!==undefined&&!truncated){
const b=ev.base64?fromBase64(ev.stdout):toBytes(ev.stdout);
total+=b.length;
if(total>MAX_REMOTE_SEARCH_BYTES){
truncated=true;
io.stderr.writeText(`${opts.isRg?'rg':'grep'}: remote output truncated at 8 MB limit\n`);
continue;
}
flushLines(utf8Decode(b),false);
}
if(ev.stderr!==undefined){
errChunks.push(ev.base64?fromBase64(ev.stderr):toBytes(ev.stderr));
}
if(ev.exit!==undefined)exitCode=ev.exit;
}
if(textCarry&&!truncated)flushLines('',true);
if(exitCode===77){
throw new VfsError('EACCES',dispPath,'Path escapes configured SSH root');
}
if(exitCode===44){
io.stderr.writeText(`${opts.isRg?'rg':'grep'}: ${dispPath}: No such file or directory\n`);
return{fallback:false,matched:false,hadError:true};
}
if(exitCode===86)return{fallback:true};
const errText=utf8Decode(concatBytes(errChunks)).trim();
if(exitCode>=2&&emitted===0&&/unrecognized|unknown|illegal option|invalid option|usage:/i.test(errText)){
return{fallback:true};
}
if(errText&&!opts.quiet)io.stderr.writeText(errText+'\n');
return{
fallback:false,
matched:exitCode===0,
hadError:exitCode>=2,
};
}
}

// ==== src/commands/ssh.js ====
const SSH_WRAPPER_SCRIPT=
'b64d(){ printf %s "$1"|base64 -d 2>/dev/null||printf %s "$1"|base64 -D;}; '+
'PF="$1"; CMD=$(b64d "$2"); '+
'(umask 077; echo "$$" > "$PF" 2>/dev/null || true); '+
'cln(){ rm -f -- "$PF" 2>/dev/null;}; trap cln EXIT INT TERM HUP; '+
'eval "$CMD"';
function mapScpOperand(arg){
if(arg.startsWith('remote:')){
return mapRemoteSpec(arg.slice('remote:'.length));
}
if(arg.startsWith(':')){
return mapRemoteSpec(arg.slice(1));
}
const colonIdx=arg.indexOf(':');
if(colonIdx>0&&!arg.startsWith('/')&&!arg.startsWith('./')&&!arg.startsWith('../')){
const hostPart=arg.slice(0,colonIdx);
if(/^[A-Za-z0-9._@-]+$/.test(hostPart)){
throw new Error(`unsupported host '${hostPart}:' — use 'remote:<path>' or '/remote/<path>' for the configured SSH computer`);
}
}
return arg;
}
function mapRemoteSpec(spec){
let s=String(spec||'').trim();
if(!s||s==='~'||s==='/'||s==='.')return'/remote';
if(s.startsWith('~/'))s=s.slice(2);
s=s.replace(/^\/+/,'');
return s?'/remote/'+s:'/remote';
}
function createSshCommands(sshManager){
return{
async ssh(args,state,io){
let noStdin=false;
const cmdParts=[];
let endOpts=false;
for(let i=0;i<args.length;i++){
const a=args[i];
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&(a==='-h'||a==='--help')){
io.stdout.writeText(
'Usage: ssh [-q] [-n] [-T] [-t] [--] <command...>\n'+
'Runs a command on the SSH computer selected in LiteShell SSH settings.\n'
);
return 0;
}
if(!endOpts&&a.startsWith('-')&&a.length>1){
if(a==='-o'||a==='-p'||a==='-i'||a==='-l'||a==='-F'){
i++;
continue;
}
for(const c of a.slice(1)){
if(c==='n')noStdin=true;
}
continue;
}
endOpts=true;
cmdParts.push(a);
}
if(!cmdParts.length){
io.stderr.writeText('ssh: missing remote command (pass a command, e.g. ssh "uname -a")\n');
return 2;
}
const computerId=state.config&&state.config.sshComputer;
let conn;
try{
conn=await sshManager.getConnection(computerId);
}catch(e){
io.stderr.writeText(`ssh: ${e&&e.message?e.message:String(e)}\n`);
return 255;
}
const rawCmd=cmdParts.length===1?cmdParts[0]:cmdParts.join(' ');
const pidFile=`/tmp/.liteshell-pid-${host.uuid().replace(/[^a-zA-Z0-9]/g,'')}`;
const b64Cmd=toBase64(utf8Encode(rawCmd));
const wrappedCmd=`/bin/sh -c '${SSH_WRAPPER_SCRIPT}' _ ${pidFile} ${b64Cmd}`;
let aborted=false;
const killRemote=()=>{
if(aborted)return;
aborted=true;
const qPid=host.shellQuote(pidFile);
const killScript=
`PF=${qPid}\n`+
'if [ -f "$PF" ]; then\n'+
'  P=$(cat -- "$PF" 2>/dev/null)\n'+
'  if [ -n "$P" ]; then\n'+
'    PG=$(ps -o pgid= -p "$P" 2>/dev/null | tr -d " ")\n'+
'    [ -n "$PG" ] && [ "$PG" = "$P" ] && kill -TERM -- -"$P" 2>/dev/null || true\n'+
'    pkill -TERM -P "$P" 2>/dev/null || true\n'+
'    kill -TERM "$P" 2>/dev/null || true\n'+
'    sleep 1\n'+
'    [ -n "$PG" ] && [ "$PG" = "$P" ] && kill -KILL -- -"$P" 2>/dev/null || true\n'+
'    pkill -KILL -P "$P" 2>/dev/null || true\n'+
'    kill -KILL "$P" 2>/dev/null || true\n'+
'  fi\n'+
'  rm -f -- "$PF" 2>/dev/null || true\n'+
'fi\n';
const killAc=typeof AbortController!=='undefined'?new AbortController():null;
const timerAc=typeof AbortController!=='undefined'?new AbortController():null;
if(killAc&&timerAc){
host.sleep(3000,timerAc.signal).then(()=>{
if(!timerAc.signal.aborted)killAc.abort();
}).catch(()=>{});
}
conn.run('/bin/sh -s',{stdin:killScript,signal:killAc?killAc.signal:undefined})
.catch(()=>{})
.finally(()=>{
if(timerAc&&!timerAc.signal.aborted)timerAc.abort();
if(killAc&&!killAc.signal.aborted)killAc.abort();
});
};
const sig=state.guard&&state.guard.signal;
if(sig){
if(sig.aborted){
state.guard.check();
throw new AbortExecError('Aborted');
}
sig.addEventListener('abort',killRemote,{once:true});
}
const opts={signal:sig,base64:true};
if(!noStdin&&io.stdin&&io.stdin.length>0){
opts.stdin=io.stdin;
}
let exitCode=0;
try{
for await(const ev of conn.exec(wrappedCmd,opts)){
state.guard.check();
if(ev.stdout!==undefined){
io.stdout.write(ev.base64?fromBase64(ev.stdout):toBytes(ev.stdout));
}
if(ev.stderr!==undefined){
io.stderr.write(ev.base64?fromBase64(ev.stderr):toBytes(ev.stderr));
}
if(ev.exit!==undefined){
exitCode=ev.exit;
}
}
}catch(e){
if(state.guard.aborted||(sig&&sig.aborted)){
killRemote();
state.guard.check();
throw new AbortExecError('Aborted');
}
io.stderr.writeText(`ssh: ${e&&e.message?e.message:String(e)}\n`);
return 255;
}finally{
if(sig)sig.removeEventListener('abort',killRemote);
}
return Number.isFinite(exitCode)?exitCode:0;
},
async scp(args,state,io){
let recursive=false;
const rawPaths=[];
let endOpts=false;
for(let i=0;i<args.length;i++){
const a=args[i];
if(!endOpts&&a==='--'){endOpts=true;continue;}
if(!endOpts&&(a==='-h'||a==='--help')){
io.stdout.writeText(
'Usage: scp [-r] [-q] [-p] [--] <src...> <dst>\n'+
'Use remote:<path> or /remote/<path> to address the configured SSH computer.\n'
);
return 0;
}
if(!endOpts&&a.startsWith('-')&&a.length>1){
if(a==='-P'||a==='-i'||a==='-o'||a==='-F'){i++;continue;}
for(const c of a.slice(1)){
if(c==='r'||c==='R')recursive=true;
}
continue;
}
rawPaths.push(a);
}
if(rawPaths.length<2){
io.stderr.writeText('scp: missing source or destination operand\n');
return 1;
}
let mapped;
try{
mapped=rawPaths.map(mapScpOperand);
}catch(e){
io.stderr.writeText(`scp: ${e.message}\n`);
return 1;
}
const dstMapped=mapped[mapped.length-1];
const srcsMapped=mapped.slice(0,-1);
const dstNorm=normalizePath(dstMapped,state.cwd,state.home);
let dstSt=null;
try{
dstSt=await state.vfs.stat(dstNorm);
}catch(e){
io.stderr.writeText(`scp: ${e.message}\n`);
return 1;
}
if(srcsMapped.length>1&&(!dstSt||!dstSt.isDir)){
io.stderr.writeText(`scp: target '${rawPaths[rawPaths.length-1]}' is not a directory\n`);
return 1;
}
let code=0;
for(const s of srcsMapped){
try{
const finalDst=dstSt&&dstSt.isDir
?(dstNorm==='/'?'/'+basenamePath(s):dstNorm+'/'+basenamePath(s))
:dstNorm;
await state.vfs.copy(s,finalDst,{recursive,cwd:state.cwd,home:state.home});
}catch(e){
io.stderr.writeText(`scp: ${e.message}\n`);
code=1;
}
}
return code;
},
};
}
function createSshIntegration(){
return{
id:'io.github.kosette.liteshell-ssh',
name:'LiteShell SSH (Lightweight JS)',
description:
'Ultra-lightweight pure-JSCore shell with SSH remote execution (ssh/scp) and hardened /remote/* filesystem mount reusing a Minis saved SSH computer.',
notesSuffix:
' SSH commands `ssh` and `scp`, interactive SSH terminal, remote-accelerated `find`/`rg`/`grep` on `/remote/*`, and the jailed `/remote/*` mount connect lazily to the configured Minis SSH computer (supports fish/zsh/bash/tcsh; atomic writes, symlink containment, read-only option).',
fields:[
{
key:'sshComputer',
type:'computer',
label:'SSH Computer',
help:'Select an existing SSH computer from Settings → Computers to reuse its saved credentials and host key for `ssh`, `scp`, interactive terminal, and `/remote/*`.',
},
{
key:'sshRoot',
type:'text',
label:'Remote Root Path (/remote)',
default:'~',
help:'Directory on the remote host mapped to `/remote` (default `~`). All `/remote/*` reads, edits, and deletes are strictly confined inside this directory.',
},
{
key:'sshReadOnly',
type:'toggle',
label:'Read-Only Remote Files (/remote)',
default:false,
help:'Blocks all writes, edits, moves, deletes, `scp` uploads to `/remote/*`, and interactive terminal while allowing reads. Note: does not restrict commands run directly via `ssh "<cmd>"`.',
},
],
createManager(){
return new SSHManager();
},
createCommands(sshManager){
return createSshCommands(sshManager);
},
createRemoteFS({sshManager,config,guard}){
return new RemoteFS({
sshManager,
computerId:config&&config.sshComputer,
sshRoot:config&&config.sshRoot,
readOnly:config&&config.sshReadOnly,
guard,
});
},
async openTerminal(sshManager,req,ctx){
const config=(ctx&&ctx.config)||{};
if(config.sshReadOnly){
throw new Error('Interactive terminal is disabled while Read-Only Remote Files is enabled');
}
const conn=await sshManager.getConnection(config.sshComputer);
if(!conn||typeof conn.shell!=='function'){
throw new Error('Interactive SSH terminal (conn.shell) is unavailable in this Minis build');
}
const cols=Math.max(20,Math.min(500,Math.trunc(Number(req&&req.cols)||80)));
const rows=Math.max(5,Math.min(200,Math.trunc(Number(req&&req.rows)||24)));
return await conn.shell({cols,rows,signal:ctx&&ctx.signal});
},
};
}

// ==== src/provider.js ====
const MAX_SESSIONS=16;
const SSH_EXT=typeof createSshIntegration==='function'?createSshIntegration():null;
function encodeYieldChunk(field,bytes){
if(!bytes||!bytes.length)return null;
if(!looksBinary(bytes)&&isValidUtf8(bytes)){
return{[field]:utf8Decode(bytes)};
}
return{[field]:toBase64(bytes),base64:true};
}
class LiteShellProvider extends ComputerProvider{
static id=SSH_EXT?SSH_EXT.id:'io.github.kosette.liteshell';
static name=SSH_EXT?SSH_EXT.name:'LiteShell (Lightweight JS)';
static version='1.2.1';
static api=1;
static minAppVersion='1.17';
static description=SSH_EXT
?SSH_EXT.description
:'Ultra-lightweight, power-efficient POSIX-subset shell running natively in JSCore with zero VM/WebView overhead.';
static icon='local';
static prestart=false;
static mirrors=false;
static system={
platform:'other',
os:'LiteShell',
version:'1.2.1',
arch:'js',
shell:'/bin/sh',
home:'/root',
notes:
'Ultra-lightweight in-process JS POSIX-subset shell on this device (no Linux VM, no apt/apk/python3/git). '+
'Built-in commands: cat, ls, find, rg, grep, sed, awk, jq, head, tail, wc, sort, uniq, cut, tr, diff, '+
'mkdir, cp, mv, rm, rmdir, stat, touch, tee, dirname, basename, realpath, mktemp, du, df, base64, sha256sum, '+
'date, env, printenv, echo, printf, seq, xargs, nl, rev, paste, yes, sleep, curl, and `js` / `node -e` '+
'(native JSCore scripting with stdin/fs/fetch instead of python3). '+
'Run `help <cmd>` or `<cmd> --help` for supported flags/syntax; use `js -e` if an advanced jq/awk/sed feature is unavailable. '+
'Phone apple-*/minis-* commands are directly on PATH. Only /var/minis persists on disk; /tmp and /root are in-memory.'+
(SSH_EXT?SSH_EXT.notesSuffix:''),
};
static fields=[
{
key:'defaultCwd',
type:'text',
label:'Default Working Directory',
default:'/var/minis/workspace',
help:'Initial working directory for each command (falls back to /root if /var/minis is unavailable).',
},
{
key:'maxMemoryMB',
type:'number',
label:'In-Memory FS Limit (MB)',
default:32,
help:'Maximum memory for ephemeral /tmp and /root files per chat session (1-128 MB).',
},
{
key:'allowFetchWithoutPhoneNetwork',
type:'toggle',
label:'Allow Network by Default (curl / js fetch)',
default:true,
help:'Enabled by default so curl and js fetch() work immediately without toggling Phone Network. Turn off to require the computer\'s Phone Network switch.',
},
...(SSH_EXT?SSH_EXT.fields:[]),
];
static capabilities={
phoneCommands:true,
phoneFiles:true,
phoneNetwork:true,
stop:true,
persistentDisk:{reason:'only /var/minis is persisted on the phone; /tmp and /root are in-memory and cleared when idle'},
background:{reason:'in-process lightweight shell does not support background daemon processes'},
};
static mcp={
reason:'lightweight JS shell has no local stdio MCP runtimes (HTTP MCP servers work via the phone)',
};
constructor(){
super();
this._sessions=new Map();
this._ssh=SSH_EXT?SSH_EXT.createManager():null;
this._builtins=createBuiltins();
this._commands=Object.assign(
{},
createFsCommands(),
createTextCommands(),
createDataCommands(),
createNetCommands(),
createJsCommands(),
SSH_EXT?SSH_EXT.createCommands(this._ssh):{},
);
}
_getSessionMemFS(sessionId,maxMemoryMB){
const key=String(sessionId||'default');
const mb=Math.max(1,Math.min(128,Number(maxMemoryMB)||32));
const maxBytes=Math.round(mb*1024*1024);
let memfs=this._sessions.get(key);
if(memfs){
memfs.maxBytes=maxBytes;
this._sessions.delete(key);
this._sessions.set(key,memfs);
return memfs;
}
if(this._sessions.size>=MAX_SESSIONS){
const oldestKey=this._sessions.keys().next().value;
this._sessions.delete(oldestKey);
}
memfs=new MemFS(maxBytes);
this._sessions.set(key,memfs);
return memfs;
}
async connect(){
return true;
}
async describe(ctx){
const hasPhoneConnect=Boolean(host.phone&&typeof host.phone.connect==='function');
const appInfo=host.app?`${host.app.platform||'unknown'} ${host.app.version||''}`.trim():'unknown';
console.log(`LiteShell describe: app=${appInfo}, phoneConnect=${hasPhoneConnect}, phoneCommands=${(ctx.phoneCommands||[]).length}`);
return{
platform:'other',
os:'LiteShell',
version:LiteShellProvider.version,
arch:'js',
shell:'/bin/sh',
home:'/root',
};
}
async stats(){
let used=0;
let total=0;
for(const memfs of this._sessions.values()){
used+=memfs.usedBytes;
total+=memfs.maxBytes;
}
if(!total)total=32*1024*1024;
return{memoryUsed:used,memoryTotal:total};
}
async*exec(req,ctx){
await this.connect(ctx);
let phoneToken='';
let phoneApiBase='http://127.0.0.1:7080';
let phoneEnvKeys='';
try{
const pEnv=ctx&&ctx.phone&&typeof ctx.phone.env==='function'
?ctx.phone.env('http://127.0.0.1:7080')
:null;
if(pEnv&&typeof pEnv==='object'){
phoneEnvKeys=Object.keys(pEnv).sort().join(',');
if(pEnv.MINIS_PHONE_TOKEN)phoneToken=String(pEnv.MINIS_PHONE_TOKEN);
if(pEnv.MINIS_PHONE_API)phoneApiBase=String(pEnv.MINIS_PHONE_API);
}
}catch{}
const config=(ctx&&ctx.config)||{};
const guard=new AbortGuard(ctx&&ctx.signal,req&&req.timeout);
try{
const memfs=this._getSessionMemFS(req&&req.session,config.maxMemoryMB);
const filesInfo=ctx&&ctx.phone?ctx.phone.files:null;
const remoteFs=SSH_EXT&&this._ssh
?SSH_EXT.createRemoteFS({sshManager:this._ssh,config,guard})
:null;
const vfs=new VFS({memfs,filesInfo,remoteFs,guard});
const home='/root';
let cwd=home;
const wantedCwd=normalizePath(config.defaultCwd||'/var/minis/workspace','/',home);
try{
const st=await vfs.stat(wantedCwd);
if(st&&st.isDir)cwd=wantedCwd;
}catch{
cwd=home;
}
const queue=[];
let notify=null;
let finished=false;
const pushItem=(item)=>{
if(!item)return;
queue.push(item);
if(notify){
const fn=notify;
notify=null;
fn();
}
};
const stdout=new StreamBuffer({
onChunk:(bytes)=>pushItem(encodeYieldChunk('stdout',bytes)),
});
const stderr=new StreamBuffer({
onChunk:(bytes)=>pushItem(encodeYieldChunk('stderr',bytes)),
});
const state=new ShellState({
vfs,
guard,
env:(req&&req.env)||{},
cwd,
home,
phone:ctx&&ctx.phone,
phoneToken,
phoneApiBase,
phoneEnvKeys,
config,
builtins:this._builtins,
commands:this._commands,
});
const runner=(async()=>{
let exitCode=0;
try{
exitCode=await evalShellScript((req&&req.command)||'',state,{
stdin:EMPTY_BYTES,
stdout,
stderr,
});
}catch(e){
if(e instanceof ExitSignal){
exitCode=e.code;
}else if(e instanceof AbortExecError||(e&&e.name==='AbortExecError')){
exitCode=e.exitCode||130;
}else if(e&&e.name==='ShellSyntaxError'){
stderr.writeText(`sh: ${e.message}\n`);
exitCode=2;
}else{
stderr.writeText(`sh: ${e&&e.message?e.message:String(e)}\n`);
exitCode=1;
}
}finally{
pushItem({exit:Number.isFinite(exitCode)?(exitCode&255):1});
finished=true;
if(notify){
const fn=notify;
notify=null;
fn();
}
}
})();
while(!finished||queue.length>0){
if(queue.length>0){
yield queue.shift();
}else{
await new Promise((resolve)=>{notify=resolve;});
}
}
await runner;
}finally{
guard.dispose();
}
}
async suspend(){
if(this._ssh)await this._ssh.close();
}
async close(){
if(this._ssh)await this._ssh.close();
this._sessions.clear();
}
}
if(SSH_EXT&&typeof SSH_EXT.openTerminal==='function'){
LiteShellProvider.prototype.terminal=async function(req,ctx){
return await SSH_EXT.openTerminal(this._ssh,req,ctx);
};
}
registerComputerProvider(LiteShellProvider);

})();
