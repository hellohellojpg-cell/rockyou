import {execFileSync as run} from 'node:child_process'
import {mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root=mkdtempSync(join(tmpdir(),'ry-grade-')),cwd=join(root,'repo')
const env={...process.env,ROCKYOU_UPDATE_STATE:root}
const call=(cmd,...args)=>run(cmd,args,{cwd,env,encoding:'utf8',stdio:'pipe'}).trim()
const git=(...a)=>call('git',...a)
const grade=(...a)=>call(process.execPath,fileURLToPath(new URL('./grade.mjs',import.meta.url)),...a)
try {
 mkdirSync(cwd)
 git('init','-q')
 mkdirSync(join(cwd,'src/config'),{recursive:true})
 const put=(p,s)=>writeFileSync(join(cwd,p),s)
 const commit=()=>{git('add','.');git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm','fixture')}
 const cover=p=>put('src/config/gallery.ts',"  cover: mediaUrl('/images/"+p+".webp'),\n")
 cover('a');commit()
 git('update-ref','refs/remotes/origin/main','HEAD')
 writeFileSync(join(root,'state.json'),'{}')
 cover('b');commit()
 const check=n=>assert.match(grade('origin/main','HEAD'),new RegExp('L'+n+'$'))
 check(1)
 grade('origin/main','HEAD','--log')
 assert.equal(JSON.parse(readFileSync(join(root,'grade-ledger.jsonl'))).level,1)
 put('src/config/gallery.ts',"  cover: other('/images/b.webp'),\n");commit();check(3)
 cover('b');put('src/content.config.ts','export default {}');commit();check(3)
 git('update-ref','refs/remotes/origin/main','HEAD')
 mkdirSync(join(cwd,'src/lib'))
 put('src/lib/galleryPlayer.ts','play()');commit();check(2)
 put('dirty','x');assert.throws(()=>grade('origin/main','HEAD'))
 assert.throws(()=>grade('HEAD','HEAD~1'))
 console.log('PASS cover / ledger / resolver / mixed / player / dirty / ancestry')
} finally {rmSync(root,{recursive:true,force:true})}
