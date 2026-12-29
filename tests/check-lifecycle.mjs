import {mkdirSync,mkdtempSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {pretestReport,checkRiskClosure,validateBaseline,validateRelease,verifyMobileCiRun,ciRunId,evidence} from '../scripts/check-lifecycle.mjs';
const result=validateBaseline();
const a='a'.repeat(40),b='b'.repeat(40);
assert.throws(()=>validateRelease(result.record,'bad',b),/commit SHAs/);
if(result.record.decision==='NO_GO')assert.throws(()=>validateRelease(result.record,a,b),/NO_GO/);
// Synthetic in-memory record only, no real release decision or evidence.
const fixture={decision:'GO',mobileCommit:a,adminCommit:b,approvedBy:'fixture',approvedOn:'2026-12-05',nativeCi:'https://github.com/Wiede193/familienfunke-mobile/actions/runs/111',dependencyCi:'https://github.com/Wiede193/familienfunke-mobile/actions/runs/112',adminCi:'https://github.com/Wiede193/Family-Sparkle/actions/runs/211',adminDependencyCi:'https://github.com/Wiede193/Family-Sparkle/actions/runs/212',backendBaseline:'fixture-backend',backendEvidence:'https://example.invalid/backend',configurationEvidence:'https://example.invalid/configuration',artifactEvidence:'https://example.invalid/artifact',openCriticalRisks:[],checks:result.record.checks.map(c=>({id:c.id,status:'pass',mobileCommit:a,adminCommit:b,backendBaseline:'fixture-backend',evidence:'https://example.invalid/test',reviewedBy:'fixture',reviewedOn:'2026-12-05'}))};
const storeCheck=fixture.checks.find(c=>c.id==='M20');
Object.assign(storeCheck,{deletionUrl:'https://synthetic-store-review.de/delete',storeReviewEvidence:'https://example.invalid/store',supplierReviewEvidence:'https://example.invalid/suppliers'});
assert.doesNotThrow(()=>validateRelease(fixture,a,b));
for(const patch of [{deletionUrl:null},{deletionUrl:'http://example.org'},{deletionUrl:'https://localhost'},{deletionUrl:'https://example.invalid/delete'},{storeReviewEvidence:null},{supplierReviewEvidence:''}]){
 const draft=structuredClone(fixture);
 Object.assign(draft.checks.find(c=>c.id==='M20'),patch);
 assert.throws(()=>validateRelease(draft,a,b),/M20 missing/);
 assert.match(pretestReport(draft),/Löschseite oder Store/);
}
assert.throws(()=>validateRelease({...fixture,backendEvidence:null},a,b),/Backend, configuration/);
assert.throws(()=>validateRelease({...fixture,backendBaseline:'different'},a,b),/wrong backend baseline/);
assert.throws(()=>validateRelease({...fixture,decision:'NO_GO'},a,b),/NO_GO/);
assert.throws(()=>validateRelease({...fixture,openCriticalRisks:['R01']},a,b),/Critical risks/);
assert.throws(()=>validateRelease({...fixture,approvedBy:null},a,b),/approval missing/);
assert.throws(()=>validateRelease(fixture,'c'.repeat(40),b),/candidate does not match/);
const checks=fixture.checks.map(c=>({...c}));checks[0].status='pending';
assert.throws(()=>validateRelease({...fixture,checks},a,b),/not passed/);
checks[0].status='pass';checks[0].evidence=null;
assert.throws(()=>validateRelease({...fixture,checks},a,b),/incomplete evidence/);
console.log('Lifecycle traceability and negative release-gate checks passed.');

assert.throws(()=>validateRelease({...fixture,checks:[]},a,b),/Required release checks/);
assert.throws(()=>validateRelease({...fixture,checks:[...fixture.checks,fixture.checks[0]]},a,b),/Duplicate release check/);
assert.throws(()=>validateRelease({...fixture,checks:fixture.checks.slice(1)},a,b),/Required release checks/);
assert.throws(()=>validateRelease({...fixture,approvedOn:'2026-02-30'},a,b),/approval missing/);
assert.throws(()=>validateRelease({...fixture,approvedOn:'2099-01-01'},a,b),/approval missing/);
assert.throws(()=>validateRelease({...fixture,checks:fixture.checks.map(c=>({...c,reviewedOn:'2026-12-06'}))},a,b),/review after approval/);
assert.throws(()=>validateRelease({...fixture,dependencyCi:null},a,b),/Exact CI run URL/);
assert.throws(()=>validateRelease({...fixture,dependencyCi:fixture.nativeCi},a,b),/Separate mobile/);
assert.throws(()=>validateRelease({...fixture,adminDependencyCi:fixture.adminCi},a,b),/Separate admin/);
assert.throws(()=>validateRelease({...fixture,nativeCi:fixture.adminCi},a,b),/Exact CI run URL/);
assert.throws(()=>ciRunId(fixture.nativeCi+'/attempts/1','Wiede193/familienfunke-mobile'),/Exact CI run URL/);
const expected={id:'111',commit:a,path:'.github/workflows/native-checks.yml'};
const repo={full_name:'Wiede193/familienfunke-mobile'};
const run={id:111,head_sha:a,path:expected.path,status:'completed',conclusion:'success',head_branch:'main',event:'push',repository:repo,head_repository:repo};
assert.doesNotThrow(()=>verifyMobileCiRun(run,expected));
for(const bad of [{id:222},{head_sha:b},{path:'.github/workflows/dependency-assurance.yml'},{status:'in_progress'},{conclusion:'failure'},{head_branch:'other'},{event:'pull_request'},{repository:{full_name:'other/repo'}},{head_repository:{full_name:'other/repo'}}])assert.throws(()=>verifyMobileCiRun({...run,...bad},expected),/approved successful main baseline/);
console.log('Exact CI links, dates, complete manual check set and negative run metadata checks passed (synthetic only).');

// Local evidence is resolved relative to the repository being evaluated.
const scratch=mkdtempSync(join(tmpdir(),'ff-evidence-'));
try{
 mkdirSync(join(scratch,'evidence'));
 writeFileSync(join(scratch,'evidence','review.md'),'synthetic review');
 writeFileSync(join(scratch,'evidence','empty.md'),'');
 writeFileSync(join(scratch,'outside.md'),'outside');
 symlinkSync(join(scratch,'outside.md'),join(scratch,'evidence','external.md'));
 assert.equal(evidence('evidence/review.md',scratch),true);
 for(const ref of ['evidence/missing.md','evidence/','evidence/empty.md','evidence/external.md','evidence/../outside.md']){
  assert.equal(evidence(ref,scratch),false,ref);
 }
 assert.throws(()=>validateRelease({...fixture,artifactEvidence:'evidence/missing-fixture.md'},a,b),/artifact evidence missing/);
}finally{rmSync(scratch,{recursive:true,force:true});}

// A sign-off must follow the linked test reviews and precede release approval.
const closed={id:'R01',score:15,status:'closed',closedOn:fixture.approvedOn,acceptance:['M04','M05']};
checkRiskClosure([closed],fixture);
for(const patch of [{status:'pending'},{status:'fail'},{reviewedOn:'2026-12-06'},{reviewedBy:''},{evidence:null},
 {mobileCommit:b},{adminCommit:a},{backendBaseline:'other'}]){
 const changed=fixture.checks.map(c=>c.id==='M05'?{...c,...patch}:c);
 assert.throws(()=>checkRiskClosure([closed],{...fixture,checks:changed}),/R01 .*M05/);
}
assert.throws(()=>checkRiskClosure([closed],{...fixture,openCriticalRisks:['R01']}),/still listed/);
assert.throws(()=>checkRiskClosure([closed],{...fixture,approvedOn:'2026-12-04'}),/closure date/);

// A draft report may show failures, but stale passes must never count as complete.
const draft=structuredClone(fixture);
draft.decision='NO_GO';
draft.checks[0].status='pending';
draft.checks[1].status='fail';
draft.checks[1].evidence=null;
draft.checks[2].mobileCommit=b;
draft.checks[3].reviewedBy='';
draft.checks[4].backendBaseline='stale';
draft.checks[5].adminCommit=a;
draft.checks[6].reviewedOn='invalid';
draft.checks[7].evidence=null;
const snapshot=structuredClone(draft);
const report=pretestReport(draft);
assert.deepEqual(draft,snapshot);
assert.ok(report.includes('1 offen · 1 fehlgeschlagen · 6 unvollständig bestätigt · '+(draft.checks.length-8)+' mit formal vollständiger Bestätigung'));
assert.doesNotMatch(report,/example\.invalid|fixture/);
assert.match(report,/NO_GO/);
assert.deepEqual(report.match(/^## M\d{2}/gm).sort(),draft.checks.map(c=>'## '+c.id).sort());
for(const field of ['App-Commit','Admin-Commit','Backendstand','Prüfer','Prüfdatum','Beleg']){
 assert.ok(report.includes('Fehlt oder passt nicht zum Prüfstand – '+field),field);
}
