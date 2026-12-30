// Builds www/ (the folder the app loads) from src/.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const src=p=>path.join(root,'src',p),out=p=>path.join(root,'www',p);
fs.rmSync(out('.'),{recursive:true,force:true});fs.mkdirSync(out('fonts'),{recursive:true});
const vendor=fs.readFileSync(src('vendor/argon2.js'),'utf8')+'\n';
const js=vendor+fs.readdirSync(src('js')).filter(f=>f.endsWith('.js')).sort().map(f=>fs.readFileSync(src('js/'+f),'utf8')).join('\n');
fs.writeFileSync(out('app.js'),js);
fs.writeFileSync(out('app.css'),fs.readFileSync(src('fonts.css'),'utf8')+fs.readFileSync(src('css/app.css'),'utf8'));
for(const f of fs.readdirSync(src('fonts')))fs.copyFileSync(src('fonts/'+f),out('fonts/'+f));
let html=fs.readFileSync(src('index.html'),'utf8');
fs.writeFileSync(out('index.html'),html);
console.log('built www/ ('+(js.length/1024).toFixed(0)+' KB script)');
