import assert from 'node:assert/strict';
import {validateBaseline,validateRelease} from '../scripts/check-lifecycle.mjs';
const result=validateBaseline();
const a='a'.repeat(40),b='b'.repeat(40);
assert.throws(()=>validateRelease(result.record,'bad',b),/commit SHAs/);
if(result.record.decision==='NO_GO')assert.throws(()=>validateRelease(result.record,a,b),/NO_GO/);
// Synthetic in-memory record only, no real release decision or evidence.
const fixture={decision:'GO',mobileCommit:a,adminCommit:b,approvedBy:'fixture',approvedOn:'2026-12-05',nativeCi:'https://example.invalid/native',adminCi:'https://example.invalid/admin',openCriticalRisks:[],checks:result.record.checks.map(c=>({id:c.id,status:'pass',mobileCommit:a,adminCommit:b,evidence:'https://example.invalid/test',reviewedBy:'fixture',reviewedOn:'2026-12-05'}))};
assert.doesNotThrow(()=>validateRelease(fixture,a,b));
assert.throws(()=>validateRelease({...fixture,decision:'NO_GO'},a,b),/NO_GO/);
assert.throws(()=>validateRelease({...fixture,openCriticalRisks:['R01']},a,b),/Critical risks/);
assert.throws(()=>validateRelease({...fixture,approvedBy:null},a,b),/approval missing/);
assert.throws(()=>validateRelease(fixture,'c'.repeat(40),b),/candidate does not match/);
const checks=fixture.checks.map(c=>({...c}));checks[0].status='pending';
assert.throws(()=>validateRelease({...fixture,checks},a,b),/not passed/);
checks[0].status='pass';checks[0].evidence=null;
assert.throws(()=>validateRelease({...fixture,checks},a,b),/incomplete evidence/);
console.log('Lifecycle traceability and negative release-gate checks passed.');
