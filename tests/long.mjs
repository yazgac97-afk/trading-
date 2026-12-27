import {load} from './engine.mjs';import fs from 'fs';import {norm} from '../core/text.js';
const t={};const r=await load('tests/pdf/long.pdf',1e9,t);const T=JSON.parse(fs.readFileSync('tests/pdf/truth.json')).long;const by={};r.atoms.forEach(a=>(by[a.page]=by[a.page]||[]).push(a));let ok=0,exact=0,rect=0;const miss=[];
for(const f of T){const a=(by[f.page]||[]).find(a=>norm(a.text)===norm(f.text));if(a){ok++;if(a.box.every(b=>b[0]===f.page))rect++;}else miss.push(f.page+' '+f.kind+' '+f.text)}
console.log('facts',ok+'/'+T.length,'boxes',rect,t,'atoms',r.atoms.length,'secs',r.secs.length,'nums',r.nums.length,'mem',Math.round(process.memoryUsage().rss/1e6));console.log(miss.slice(0,8));
