import {execFileSync} from 'node:child_process';
import {readFileSync,realpathSync} from 'node:fs';
import {join,isAbsolute,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
import {sync} from './ledger.mjs';
async function run(){
  const [mode,candidate,decision]=process.argv.slice(2);
  const raw=process.env.ROCKYOU_UPDATE_STATE || git('config','--local','--get','rockyou.updateState');
  if(!isAbsolute(raw)) throw Error('请配置仓库外的绝对路径');
  const dir=realpathSync(raw);
  const rel=relative(realpathSync(root),dir);
  if(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep)) throw Error('私有目录不能在工作树内');
  if(mode==='record'){
    execFileSync(process.execPath,['scripts/updates/cli.mjs','release-record','--state-dir',dir,'--candidate',candidate,'--commit',git('rev-parse','HEAD'),'--check-url','https://rockyou.cn/version.json?t='+Date.now()],{cwd:root,stdio:'inherit'});
    console.log('Local record saved. If sync fails retry release.mjs sync only.');
    return sync(dir,true);
  }
  await sync(dir,mode==='sync');
  if(mode==='sync')return;
  const state=JSON.parse(readFileSync(join(dir,'state.json'),'utf8'));
  const base=state.boundary?.commit;
  if(!base||base!==git('rev-parse','refs/remotes/origin/main')) throw Error('登记边界与 origin/main 不符，先核实上次发布');
  const head=git('rev-parse','HEAD');
  if(git('status','--porcelain')) throw Error('请使用干净工作树');
  const cli=(action,...args)=>execFileSync(process.execPath,['scripts/updates/cli.mjs',action,'--state-dir',dir,...args],{cwd:root,stdio:'inherit'});
  if(mode==='prepare'){
    git('merge-base','--is-ancestor',base,head);
    if(head===base) throw Error('没有新提交');
    cli('draft');
    console.log('候选',head,'请核实变化并提交内部事实清单，等待用户决定。');
    return;
  }
  if(mode!=='check'||!(/^[a-f0-9]{40}$/.test(candidate))||!['publish','skip'].includes(decision)) throw Error('用法 prepare 或 check <完整候选SHA> publish|skip');
  const draft=Object.values(state.drafts).find(d=>d.base===base&&d.head===candidate);
  if(!draft) throw Error('缺少本轮记录，先在候选上执行 prepare');
  if((draft.status==='entered')!==(decision==='publish')) throw Error('公告决策与实际入稿状态不符');
  cli('verify-release','--candidate',candidate,'--commit',head);
  console.log('仅完成本地校验，未推送。最终提交',head);
}
try{await run()}catch(e){console.error('检查停止。确认本地 rockyou.updateState 配置及发布记录。',e.message);process.exitCode=1}
