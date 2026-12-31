import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,renameSync,copyFileSync,constants} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const start='e6b19dd97d067fc46ea1717ffe3054555b6ca937';
const branch='release-state', file='rockyou-releases.json';
const git=(...a)=>execFileSync('git',['-c','http.sslBackend=openssl',...a],{encoding:'utf8'}).trim();
const valid=x=>assert.match(x,/^[a-f0-9]{40}$/);
const equal=(a,b)=>assert.ok(JSON.stringify(a)===JSON.stringify(b),'Release history mismatch');
const fields=['previousBoundary','commit','candidate','registeredAt','approvedEntries'];
const project=x=>Object.fromEntries(fields.map(k=>[k,x[k]]));
export function exportRow(state,r){
  equal(r.onlineVersion,r.commit);
  const row=project(r);
  if(r.approvedEntries){
    const d=Object.values(state.drafts).find(x=>x.status==='entered'&&x.head===r.candidate&&x.base===r.previousBoundary);
    assert(d,'Missing approval evidence');
    row.approval={at:d.approvedAt,fingerprint:d.approvedFingerprint,slugs:d.approvedSlugs};
  }
  return row;
}
export function verify(rows){
  let prev=start;
  const entries=id=>JSON.parse(git('show',id+':src/config/systemUpdates.json')).entries;
  let before=entries(start);
  for(const r of rows){
    equal(r.previousBoundary,prev);
    valid(r.commit);valid(r.candidate);assert.notEqual(prev,r.commit);
    assert(Number.isFinite(Date.parse(r.registeredAt)));
    git('merge-base','--is-ancestor',prev,r.candidate);
    git('merge-base','--is-ancestor',r.candidate,r.commit);
    equal(entries(r.candidate),before);
    const after=entries(r.commit), old=new Set(before.map(e=>e.slug));
    equal(after.filter(e=>old.has(e.slug)),before);
    const added=after.filter(e=>!old.has(e.slug));
    equal(added.length,r.approvedEntries);
    if(added.length){
      equal(git('diff','--name-only',r.candidate,r.commit),'src/config/systemUpdates.json');
      assert.match(r.approval.fingerprint,/^sha256:[a-f0-9]{64}$/);
      assert(Number.isFinite(Date.parse(r.approval.at)));
      equal([...r.approval.slugs].sort(),added.map(e=>e.slug).sort());
    }else {equal(r.candidate,r.commit);assert(!r.approval)}
    prev=r.commit;before=after;
  }
  return prev;
}
export function restore(dir,state,rows,online){
  equal(rows.at(-1).commit,online);
  const local=state.boundary.commit;
  const at=local===start?-1:rows.findIndex(r=>r.commit===local);
  assert(local===start||at>=0,'Unknown local boundary');
  for(const r of state.releases){
    const match=rows.find(x=>x.commit===r.commit);
    if(match)equal(project(r),project(match));
  }
  if(local===online)return;
  equal(state.boundary.tree,git('rev-parse',local+'^{tree}'));
  const path=join(dir,'state.json'), tmp=path+'.'+Date.now();
  const next=structuredClone(state);
  for(const r of rows.slice(at+1)){
    const info={...r,onlineVersion:r.commit,source:'release-state'};
    next.releases.push(info);
    next.boundary={...info,tree:git('rev-parse',r.commit+'^{tree}'),date:git('show','-s','--format=%cs',r.commit)};
  }
  equal(JSON.parse(readFileSync(path)),state);
  copyFileSync(path,tmp+'.bak',constants.COPYFILE_EXCL);
  writeFileSync(tmp,JSON.stringify(next,null,2)+'\n',{flag:'wx'});
  renameSync(tmp,path);
}

// Trust the reviewed migration commit and fast-forward-only successors in the official repo.
export async function sync(dir,publish=false){
  const anchor='8df2d70a23f7d6e831a4f4f98ceb070a38e1983f';
  const state=JSON.parse(readFileSync(join(dir,'state.json')));
  assert.match(git('remote','get-url','origin'),/^(https:\/\/github\.com\/|git@github\.com:)hellohellojpg-cell\/rockyou(\.git)?$/i);
  git('fetch','origin','refs/heads/main:refs/remotes/origin/main','refs/heads/'+branch+':refs/remotes/origin/'+branch);
  const tip=git('rev-parse','origin/'+branch),main=git('rev-parse','origin/main');
  const response=await fetch('https://rockyou.cn/version.json?t='+Date.now(),{redirect:'error',signal:AbortSignal.timeout(15000)});
  assert(response.ok);equal((await response.json()).version,main);
  git('merge-base','--is-ancestor',anchor,tip);
  const read=id=>JSON.parse(git('show',id+':'+file));
  let rows=read(anchor),last=anchor;
  for(const id of git('rev-list','--reverse',anchor+'..'+tip).split('\n').filter(Boolean)){
    equal(git('show','-s','--format=%P',id),last);
    const newer=read(id);
    equal(newer.slice(0,-1),rows);rows=newer;last=id;
  }
  const end=verify(rows);
  if(end===main){
    restore(dir,state,rows,main);
    console.log('Shared release verified',main);return;
  }
  assert(publish,'Missing shared release. Retry sync after verifying local registration.');
  equal(state.boundary.commit,main);
  const row=exportRow(state,state.releases.at(-1));
  equal(row.previousBoundary,end);equal(row.commit,main);
  rows.push(row);verify(rows);
  const blob=execFileSync('git',['hash-object','-w','--stdin'],{input:JSON.stringify(rows,null,2)+'\n',encoding:'utf8'}).trim();
  const tree=execFileSync('git',['mktree'],{input:'100644 blob '+blob+'\t'+file+'\n',encoding:'utf8'}).trim();
  const next=git('commit-tree',tree,'-p',tip,'-m','Register release '+main);
  git('push','origin',next+':refs/heads/'+branch);
  equal(git('ls-remote','origin','refs/heads/'+branch).split('\t')[0],next);
}
