import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const root = process.cwd();
const walk = p => readdirSync(p, { withFileTypes: true }).flatMap(e => {
  if (['node_modules','.git','.wrangler'].includes(e.name)) return [];
  const file = path.join(p, e.name);
  return e.isDirectory() ? walk(file) : [file];
});
const files = walk(root);
const errors = [];
for (const file of files.filter(f => f.endsWith('.js') || f.endsWith('.mjs'))) {
  const check = spawnSync(process.execPath, ['--check',file], {encoding:'utf8'});
  if (check.status !== 0) errors.push(check.stderr);
}
for (const file of files.filter(f => f.startsWith(path.join(root,'public')+path.sep) && f.endsWith('.html'))) {
  const html = readFileSync(file,'utf8');
  const route = path.relative(path.join(root,'public'),file).replaceAll(path.sep,'/').replace(/\.html$/,'');
  const base = new URL(route === 'index' ? '/' : '/'+route,'https://roxtech.online');
  for (const match of html.matchAll(/(?:src|href|poster|data-src)=["']([^"']+)["']/g)) {
    let url; try { url = new URL(match[1],base); } catch { continue; }
    if (url.origin !== base.origin || !/\.(?:js|mjs|css|png|webp|jpe?g|svg|ico|woff2?|mp4)$/i.test(url.pathname)) continue;
    if (!existsSync(path.join(root,'public',url.pathname))) errors.push(route + ': missing ' + url.pathname);
  }
  if (/#rox-chat-root \.rox-chat-teaser\.show\{visibility:hidden/.test(html)) errors.push(route + ': chatbot teaser is hidden');
}
if(errors.length){console.error(errors.join('\n')); process.exitCode=1;}
else console.log('All JavaScript syntax and HTML asset references pass.');
