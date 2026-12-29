#!/usr/bin/env node
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync,realpathSync,statSync} from 'node:fs';
import {resolve,dirname,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const readJson=p=>JSON.parse(read(p));
const unique=(xs,label)=>assert.equal(new Set(xs).size,xs.length,'Duplicate '+label);
const nonempty=x=>typeof x==='string'&&x.trim().length>0;
const sha=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x&&x<=new Date().toISOString().slice(0,10);
const MOBILE_REPO='Wiede193/familienfunke-mobile',ADMIN_REPO='Wiede193/Family-Sparkle';
export function ciRunId(url,repo){
 const prefix='https://github.com/'+repo+'/actions/runs/';
 assert.ok(typeof url==='string'&&url.startsWith(prefix)&&/^[1-9]\d{0,15}$/.test(url.slice(prefix.length)),'Exact CI run URL required for '+repo);
 return url.slice(prefix.length);
}
export function verifyMobileCiRun(run,{id,commit,path}){
 assert.ok(run&&String(run.id)===id&&run.head_sha===commit&&run.path===path&&run.status==='completed'&&run.conclusion==='success'&&run.head_branch==='main'&&['push','workflow_dispatch'].includes(run.event)&&run.repository?.full_name===MOBILE_REPO&&run.head_repository?.full_name===MOBILE_REPO,'CI run does not match the approved successful main baseline');
}

export function evidence(reference,base=root){
 if(typeof reference!=='string')return false;
 if(/^https:\/\/[^\s]+$/.test(reference))return URL.canParse(reference);
 if(!/^evidence\/[A-Za-z0-9._/-]+$/.test(reference)||reference.includes('..'))return false;
 try{
  const path=realpathSync(resolve(base,reference));
  const evidenceDir=resolve(realpathSync(base),'evidence');
  if(!path.startsWith(evidenceDir+sep))return false;
  const file=statSync(path);
  return file.isFile()&&file.size>0;
 }catch{return false;}
}
const refs=(ids,set,label)=>{assert.ok(Array.isArray(ids),label);unique(ids,label);for(const id of ids)assert.ok(set.has(id),label+': '+id);};
const fromTestName=x=>'tests/'+x;
// A closed critical risk must refer to reviewed passes for the same candidate.
export function checkRiskClosure(risks,record){
 const checks=new Map(record.checks.map(c=>[c.id,c]));
 for(const risk of risks.filter(r=>r.score>=15&&r.status==='closed')){
  assert.ok(!record.openCriticalRisks.includes(risk.id),risk.id+' still listed as open');
  assert.ok(sha(record.mobileCommit)&&sha(record.adminCommit)&&nonempty(record.backendBaseline),risk.id+' needs a candidate');
  assert.ok(date(risk.closedOn)&&(record.decision!=='GO'||risk.closedOn<=record.approvedOn),risk.id+' invalid closure date');
  for(const id of risk.acceptance){
   const c=checks.get(id);
   assert.ok(c?.status==='pass'&&storeEvidence(c)&&date(c.reviewedOn)&&c.reviewedOn<=risk.closedOn&&nonempty(c.reviewedBy)&&evidence(c.evidence),risk.id+' missing reviewed pass '+id);
   assert.ok(c.mobileCommit===record.mobileCommit&&c.adminCommit===record.adminCommit&&c.backendBaseline===record.backendBaseline,risk.id+' stale evidence '+id);
  }
 }
}
export function validateBaseline(){
 const {requirements,historicalTests}=readJson('docs/lifecycle/REQUIREMENTS.json');
 const {scenarios}=readJson('docs/lifecycle/ACCEPTANCE.json');
 const {risks}=readJson('docs/lifecycle/RISKS.json');
 const record=readJson('docs/lifecycle/RELEASE.json');
 unique(requirements.map(r=>r.id),'requirement'); unique(scenarios.map(s=>s.id),'scenario');unique(risks.map(r=>r.id),'risk');
 const ids=new Set(requirements.map(r=>r.id)),manual=new Set(scenarios.map(s=>s.id));
 const testFiles=new Set(readdirSync(resolve(root,'tests')).filter(x=>/^check-.*\.mjs$/.test(x)).map(fromTestName));
 const old=new Set(historicalTests.map(x=>x.path));unique(historicalTests.map(x=>x.path),'historical test');
 for(const x of historicalTests){assert.ok(testFiles.has(x.path)&&testFiles.has(x.replacement)&&!old.has(x.replacement)&&nonempty(x.reason),'Historical test must have current replacement');}
 const covered=new Set();
 const coveredManual=new Set();
 for(const r of requirements){
  assert.match(r.id,/^FF-[A-Z][A-Z0-9]*-\d{3}$/); assert.ok(['critical','high','normal'].includes(r.priority)&&['baseline','partial','planned'].includes(r.implementation));
  assert.ok(nonempty(r.title)&&nonempty(r.area)&&nonempty(r.acceptance),'Missing criterion '+r.id);
  assert.ok(Array.isArray(r.design)&&r.design.length,'Missing design '+r.id);
  for(const p of r.design)assert.ok(!p.includes('..')&&existsSync(resolve(root,p)),r.id+' missing design '+p);
  refs(r.automated,testFiles,r.id+' automated');
  refs(r.manual,manual,r.id+' manual');
  assert.ok(r.automated.length+r.manual.length>0,r.id+' no test');
  if(r.priority==='critical')assert.ok(r.manual.length,r.id+' needs manual acceptance');
  for(const p of r.automated){assert.ok(!old.has(p),'Historical test counted as active: '+p);covered.add(p);}
  for(const m of r.manual)coveredManual.add(m);
 }
 for(const s of scenarios){assert.match(s.id,/^M\d{2}$/);assert.ok(nonempty(s.procedure)&&nonempty(s.expected)&&nonempty(s.environment)&&s.requiredForPublicRelease===true);assert.ok(coveredManual.has(s.id),'Unlinked scenario '+s.id);}
 for(const r of risks){
  assert.match(r.id,/^R\d{2}$/);assert.ok([r.likelihood,r.impact].every(n=>Number.isInteger(n)&&n>=1&&n<=5));assert.equal(r.score,r.likelihood*r.impact);
  assert.ok(nonempty(r.owner)&&nonempty(r.treatment)&&['open','mitigated','accepted','closed'].includes(r.status));refs(r.requirements,ids,r.id);refs(r.acceptance,manual,r.id);assert.ok(r.requirements.length&&r.acceptance.length);
  if(r.status==='closed')assert.ok(nonempty(r.closedBy)&&date(r.closedOn)&&evidence(r.closureEvidence),r.id+' closed without review evidence');
 }
 // Trace actual Native-CI command references, not mere presence in package.json.
 const wf=read('.github/workflows/native-checks.yml'),scripts=readJson('package.json').scripts,ci=new Set();
 for(const m of wf.matchAll(/npm run ([\w:-]+)/g))for(const t of String(scripts[m[1]]||'').matchAll(/tests\/[\w-]+\.mjs/g))ci.add(t[0]);
 for(const m of wf.matchAll(/node (?:--test )?(tests\/[\w-]+\.mjs)/g))ci.add(m[1]);
 for(const p of testFiles)if(!old.has(p)){assert.ok(covered.has(p),'Unmapped test '+p);assert.ok(ci.has(p),'Not run in Native CI '+p);}
 for(const p of ci)assert.ok(testFiles.has(p)&&!old.has(p),'CI has unknown/historical test '+p);
 const checkIds=record.checks.map(x=>x.id);unique(checkIds,'release check');refs(checkIds,manual,'release checks');assert.equal(checkIds.length,manual.size,'Missing release check');
 for(const c of record.checks)assert.ok(['pending','pass','fail'].includes(c.status));
 assert.ok(['NO_GO','GO'].includes(record.decision));
 refs(record.openCriticalRisks,new Set(risks.map(r=>r.id)),'open critical risks');
 checkRiskClosure(risks,record);
 const critical=risks.filter(r=>r.score>=15&&r.status!=='closed').map(r=>r.id);
 for(const id of critical)assert.ok(record.openCriticalRisks.includes(id),'Critical risk omitted: '+id);
 return {requirements:requirements.length,manual:manual.size,risks:risks.length,activeTests:testFiles.size-old.size,historical:old.size,record};
}
// M20 needs a public deletion route and traceable review of the store disclosures.
function storeEvidence(c){
 if(c.id!=='M20')return true;
 try{
  const url=new URL(c.deletionUrl);
  return url.protocol==='https:'&&!url.username&&!url.password&&
   /^[a-z0-9.-]+\.[a-z]{2,}$/.test(url.hostname)&&
   !/(^|\.)(localhost|example|invalid|test|local|example\.(org|com|net))$/.test(url.hostname)&&
   evidence(c.storeReviewEvidence)&&evidence(c.supplierReviewEvidence);
 }catch{return false;}
}
// Read-only internal worksheet. Never include evidence URLs or reviewer identities.
export function pretestReport(record){
 const {scenarios}=readJson('docs/lifecycle/ACCEPTANCE.json');
 const {risks}=readJson('docs/lifecycle/RISKS.json');
 const critical=risks.filter(r=>r.score>=15&&r.status!=='closed');
 const checks=new Map(record.checks.map(c=>[c.id,c]));
 const totals={pending:0,fail:0,pass:0,incomplete:0};
 const sections=[];
 for(const s of scenarios){
  const c=checks.get(s.id);
  const gaps=[];
  if(c.status!=='pending'){
   if(!sha(record.mobileCommit)||c.mobileCommit!==record.mobileCommit)gaps.push('App-Commit');
   if(!sha(record.adminCommit)||c.adminCommit!==record.adminCommit)gaps.push('Admin-Commit');
   if(!nonempty(record.backendBaseline)||c.backendBaseline!==record.backendBaseline)gaps.push('Backendstand');
   if(!evidence(c.evidence))gaps.push('Beleg');
   if(!storeEvidence(c))gaps.push('Löschseite oder Store-/Anbieterprüfung');
   if(!nonempty(c.reviewedBy))gaps.push('Prüfer');
   if(!date(c.reviewedOn)||(record.decision==='GO'&&(!date(record.approvedOn)||c.reviewedOn>record.approvedOn)))gaps.push('Prüfdatum');
  }
  const status=c.status==='pass'&&gaps.length?'incomplete':c.status;
  totals[status]++;
  const label={pending:'Offen',fail:'Fehlgeschlagen',pass:'Bestanden laut Protokoll',incomplete:'Bestätigung unvollständig'}[status];
  const linked=critical.filter(r=>r.acceptance.includes(s.id)).map(r=>r.id);
  sections.push(['## '+s.id+' – '+s.title,'',label,
   ...(gaps.length?['','Fehlt oder passt nicht zum Prüfstand – '+gaps.join(', ')]:[]),
   '',s.environment,'',s.procedure,'','**Erwartet**  ',s.expected,
   ...(linked.length?['','Offene kritische Risiken – '+linked.join(', ')]:[]),
   '','**Für die Durchführung**','','- Build-ID, Plattform und Backendstand','- Beobachtung und Ergebnis','- Belegverweis und Prüfung mit Datum',''].join('\n'));
 }
 return ['# Interne Prüfliste','',
  'Protokollentscheidung '+record.decision+' · Keine Freigabeprüfung',
  '',totals.pending+' offen · '+totals.fail+' fehlgeschlagen · '+totals.incomplete+' unvollständig bestätigt · '+totals.pass+' mit formal vollständiger Bestätigung',
  '',critical.length+' offene kritische Risiken','',
  ...critical.map(r=>'- '+r.id+' – '+r.description+' ('+r.acceptance.join(', ')+')'),
  '','Reihenfolge und Startbedingungen gemäß PRETEST-READINESS.md beachten. Keine Zugangsdaten oder personenbezogenen Testdaten eintragen.','',...sections].join('\n');
}
export function validateRelease(record,mobile,admin){
 assert.ok(sha(mobile)&&sha(admin),'Full mobile and admin commit SHAs required');
 assert.equal(record.decision,'GO','NO_GO: no operator release decision');
 assert.equal(record.mobileCommit,mobile,'Mobile candidate does not match approval');
 assert.equal(record.adminCommit,admin,'Admin candidate does not match approval');
 assert.ok(nonempty(record.approvedBy)&&date(record.approvedOn),'Operator approval missing');
 const native=ciRunId(record.nativeCi,MOBILE_REPO),dependency=ciRunId(record.dependencyCi,MOBILE_REPO);
 const adminBuild=ciRunId(record.adminCi,ADMIN_REPO),adminDependency=ciRunId(record.adminDependencyCi,ADMIN_REPO);
 assert.notEqual(native,dependency,'Separate mobile CI runs required');
 assert.notEqual(adminBuild,adminDependency,'Separate admin CI runs required');
 assert.ok(nonempty(record.backendBaseline)&&evidence(record.backendEvidence)&&evidence(record.configurationEvidence)&&evidence(record.artifactEvidence),'Backend, configuration or build artifact evidence missing');
 assert.equal(record.openCriticalRisks.length,0,'Critical risks remain open');
 const expected=readJson('docs/lifecycle/ACCEPTANCE.json').scenarios.filter(s=>s.requiredForPublicRelease).map(s=>s.id);
 assert.ok(Array.isArray(record.checks),'Release checks missing');
 const actual=record.checks.map(c=>c.id);unique(actual,'release check');
 assert.deepEqual([...actual].sort(),[...expected].sort(),'Required release checks missing or unexpected');
 for(const c of record.checks){
  assert.ok(storeEvidence(c),'M20 missing deletion URL or store/supplier review');
  assert.equal(c.status,'pass',c.id+' not passed');
  assert.equal(c.mobileCommit,mobile,c.id+' wrong mobile baseline');
  assert.equal(c.adminCommit,admin,c.id+' wrong admin baseline');
  assert.equal(c.backendBaseline,record.backendBaseline,c.id+' wrong backend baseline');
  assert.ok(evidence(c.evidence)&&nonempty(c.reviewedBy)&&date(c.reviewedOn)&&c.reviewedOn<=record.approvedOn,c.id+' incomplete evidence or review after approval');
 }
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  const result=validateBaseline();
  if(process.argv[2]==='--release'){validateRelease(result.record,process.argv[3],process.argv[4]);console.log('Formal record complete; independent review still required.');}
  else if(process.argv[2]==='--pretest'&&process.argv.length===3)console.log(pretestReport(result.record));
  else if(process.argv.length>2)throw Error('Unknown arguments');
  else console.log('Lifecycle baseline: '+JSON.stringify({requirements:result.requirements,manual:result.manual,risks:result.risks,activeTests:result.activeTests,historical:result.historical}));
 }catch(e){console.error('Lifecycle gate: '+e.message);process.exitCode=1;}
}
