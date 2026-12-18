import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const parse=await import('../frontend/node_modules/vite/dist/node/index.js');
const inventory=[],problems=[];
async function walk(dir){
 for(const ent of fs.readdirSync(dir,{withFileTypes:true})){
  const p=path.posix.join(dir,ent.name);
  if(ent.isDirectory()){
   if(!['.git','node_modules','target','dist','coverage','.idea'].includes(ent.name))await walk(p);
   continue;
  }
  if(!ent.isFile()||p.endsWith('.log')||ent.name==='.gitkeep')continue;
  const buf=fs.readFileSync(p), env=/^\.env($|\.)/.test(ent.name)&&!p.endsWith('.example');
  const s=buf.toString('utf8');
  inventory.push([p,buf.length,env?'private':crypto.createHash('sha256').update(buf).digest('hex')]);
  if(env){if(s.split(/\r?\n/).some(l=>l.trim()&&!/^\s*(#|[A-Za-z_]\w*\s*=)/.test(l)))problems.push(p+' env syntax');continue}
  if(/\.(png|jpg|jpeg|webp|woff2|ico|gif)$/i.test(p))continue;
  if(!s.trim()||s.includes('\ufffd'))problems.push(p+' empty or encoding');
  if(/^<{7} |^>{7} /m.test(s))problems.push(p+' conflict');
  if(p.endsWith('.json'))JSON.parse(s);
  if(/\.(js|jsx|mjs)$/.test(p))await parse.transformWithOxc(s,p,{lang:p.endsWith('jsx')?'jsx':'js'});
  if(/\.(jsx?|html|sql|css)$/.test(p))for(const [,asset] of s.matchAll(/["'\x60](\/[\w./-]+\.(?:webp|svg|png|jpg|jpeg|ico))["'\x60]/gi))
    if(!fs.existsSync('frontend/public'+asset))problems.push(p+' missing '+asset);
  if(/\.(jsx?|java|html)$/.test(p)&&/dangerouslySetInnerHTML|\.innerHTML\s*=|eval\(|new Function\(/.test(s))problems.push(p+' review dynamic content');
 }
}
await walk('.');
console.log('Files',inventory.length,Object.fromEntries(['backend','database','frontend','deployment','tests'].map(k=>[k,inventory.filter(([p])=>p.startsWith(k+'/')).length])));
console.log([...new Set(problems)].slice(0,30));
fs.mkdirSync('backend/target',{recursive:true});
fs.writeFileSync('backend/target/audit-inventory.json',JSON.stringify(inventory,null,2));
if(problems.length)process.exitCode=1;
