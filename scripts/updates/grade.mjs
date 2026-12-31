import {execFileSync} from 'node:child_process'
import {appendFileSync} from 'node:fs'
import {join,isAbsolute} from 'node:path'
const [base='origin/main',head='HEAD',flag]=process.argv.slice(2)
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:8e6})
const sha=x=>git('rev-parse','--verify','--end-of-options',x+'^{commit}').trim()
if(process.argv.length>5 || (flag && flag!=='--log')) throw Error('用法: node grade.mjs origin/main HEAD --log')
if(git('rev-parse','--show-prefix').trim()) throw Error('请在仓库根目录执行')
const a=sha(base), b=sha(head)
git('merge-base','--is-ancestor',a,b)
if(a===b) throw Error('无新提交')
const live=base==='origin/main'&&head==='HEAD'
if(flag&&!live) throw Error('演练不能登记')
if(live && git('status','--porcelain').trim()) throw Error('工作树不干净')
let level=1
const files=git('diff','--no-renames','--name-status','-z',a,b).split('\0')
if(!files[0]) throw Error('无净变化')
for(let i=0;i<files.length-1;i+=2){
 const status=files[i],p=files[i+1]
 let n=3
 if(['A','M'].includes(status)&&git('ls-tree',b,'--',p).startsWith('100644 ')){
  const read=rev=>git('show',rev+':'+p)
  // 只消去已知图片字段中引号内的路径，保留函数、字段、引号与其余源码。
  const mask=t=>t.replace(/^([ \t]*(?:cover|poster|hero|image|src|background):[ \t]*(?:(?:asset|mediaUrl|img)\()?)(['"])(?:https:\/\/media\.rockyou\.cn)?\/images\/[^\s'"{}()$\x60\\?#]+?\.(?:webp|png|jpe?g|avif)\2(\)?,?[ \t]*)$/gim,'$1$2IMAGE$2$3')
  if(status==='M'&&/^src\/config\/(gallery|handcraft|visual|exhibits|welcome|themes|welcomeEditions)\.ts$/.test(p)
    &&mask(read(a))===mask(read(b))&&read(a)!==read(b)) n=1
  else if(/^public\/images\/[^\\\x00-\x1f]+\.(webp|png|jpe?g|avif)$/.test(p)) n=1
  else if(/^src\/config\/(bgm|systemUpdates)\.json$/.test(p)){
   const data=git('show',b+':'+p)
   JSON.parse(data)
   n=/(javascript:|data:|<|file:)/i.test(data)?2:1
  } else if(/^src\/styles\/(?:site|global|base|theme|tokens)\.css$/.test(p)) n=3
  else if(/^src\/content\/articles\/[^/]+\.mdx?$/.test(p)){
   const lines=git('diff','--no-ext-diff','--no-textconv','-U0',a,b,'--',p).split('\n').filter(l=>/^[+-]/.test(l))
   n=lines.some(l=>/[<>{}\\]|^.[ \t]*(import|export)\b|javascript:|data:|file:|^.[ \t]*---/i.test(l))?2:1
  } else if(/^src\/(components|styles)\//.test(p)||p==='src/lib/galleryPlayer.ts'||/^src\/pages\/.+\.astro$/.test(p)&&status==='M') n=2
 }
 console.log('L'+n,status,JSON.stringify(p))
 level=Math.max(level,n)
}
console.log(live?'本地候选，须核对远端及人工升档':'历史演练',a,b,'L'+level)
if(flag==='--log'){
 const dir=process.env.ROCKYOU_UPDATE_STATE||git('config','--local','--get','rockyou.updateState').trim()
 if(!isAbsolute(dir)) throw Error('缺少仓库外发布目录')
 const {realpathSync,statSync}=await import('node:fs')
 const {relative,sep}=await import('node:path')
 const rel=relative(realpathSync('.'),realpathSync(dir))
 if(!(isAbsolute(rel)||rel===".."||rel.startsWith('..'+sep))||!statSync(join(dir,'state.json')).isFile()) throw Error('请核对既有私有目录')
 appendFileSync(join(dir,'grade-ledger.jsonl'),JSON.stringify({time:new Date().toISOString(),base:a,candidate:b,level,status:'待核验'})+'\n')
}
