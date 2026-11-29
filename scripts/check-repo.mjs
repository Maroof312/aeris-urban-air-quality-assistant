import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root=process.cwd();
function git(args){return execFileSync("git",args,{cwd:root,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();}
let failed=false;
function fail(m){console.error(`FAIL: ${m}`);failed=true;}
try{const branch=git(["branch","--show-current"]);if(branch!=="main")fail(`Current branch is "${branch}", expected "main".`);const branches=git(["branch","--list"]).split(/\r?\n/).filter(Boolean);if(branches.length!==1)fail(`Expected exactly one local branch, found ${branches.length}.`);}catch(e){fail("Git check could not run.");}
let staged=[];try{staged=git(["diff","--cached","--name-only"]).split(/\r?\n/).filter(Boolean)}catch{}
if(!staged.length)console.warn("WARN: No staged files. Stage intended commit files before running the strict staged-file checks.");
for(const f of staged){
 const abs=path.join(root,f);if(fs.existsSync(abs)&&fs.statSync(abs).size>500*1024)fail(`Staged file exceeds 500 KB: ${f}`);
 if(/^\.env($|\.)/.test(f)&&f!==".env.example")fail(`Secret environment file staged: ${f}`);
 if(/\.(pem|key)$/i.test(f))fail(`Private key/certificate staged: ${f}`);
 if(fs.existsSync(abs)&&fs.statSync(abs).isFile()){
   const text=fs.readFileSync(abs,"utf8");
   if(/sk-ant-[A-Za-z0-9_-]+/.test(text))fail(`Anthropic secret pattern found in ${f}`);
   if(/ANTHROPIC_API_KEY\s*=\s*[^\s#]+/.test(text))fail(`Anthropic key value found in ${f}`);
   if(/WAQI_API_TOKEN\s*=\s*[A-Fa-f0-9]{20,}/.test(text))fail(`WAQI token-like value found in ${f}`);
 }
}
try{
 const out=git(["count-objects","-vH"]);console.log(out);
 const m=out.match(/size-pack:\s+([0-9.]+)\s+([KMG])/i);if(m){const n=Number(m[1])*({K:1024,M:1024**2,G:1024**3}[m[2].toUpperCase()]);if(n>8*1024*1024)fail("Git pack size exceeds 8 MB internal ceiling.");}
}catch{}
console.log(`Staged files checked: ${staged.length}`);
if(failed)process.exit(1);
console.log("Repository checks completed without a detected violation.");
