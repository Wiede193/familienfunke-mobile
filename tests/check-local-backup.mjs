import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const script=resolve('scripts/local-encrypted-backup.sh');
const root=mkdtempSync(join(tmpdir(),'ff-backup-test-'));
try{
 const bin=join(root,'bin'),out=join(root,'output');mkdirSync(bin);mkdirSync(out);
 // Only stubs are used for remote/crypto commands. No real connection or key.
 for(const cmd of ['supabase','rclone','age'])writeFileSync(join(bin,cmd),'#!/bin/sh\nexit 99\n',{mode:0o700});
 const stage='trzficaeaczqpizgydbz',prod='cycqdhjvbikrlzgliloo';
 const url=r=>'postgresql://postgres:fixture@db.'+r+'.supabase.co:5432/postgres?sslmode=verify-full&sslrootcert=fixture';
 const env={PATH:bin+':'+process.env.PATH,HOME:root,CI:'false',
 FF_BACKUP_REF:stage,FF_BACKUP_DB_URL:url(stage),FF_BACKUP_ROOT:out,FF_BACKUP_AGE_RECIPIENT:'fixture',
 FF_BACKUP_S3_ACCESS_KEY:'fixture',FF_BACKUP_S3_SECRET_KEY:'fixture',FF_BACKUP_CONFIRM:'ENCRYPTED_LOCAL_VOLUME'};
 function rejects(overrides,pattern){
  const r=spawnSync('bash',[script],{env:{...env,...overrides},encoding:'utf8'});
  assert.equal(r.status,1,r.stderr);assert.match(r.stderr,pattern);assert.deepEqual(readdirSync(out),[]);
 }
 assert.equal(spawnSync('bash',['-n',script]).status,0);
 for(const flags of [{CI:'true'},{CI:'1'},{CI:'yes'},{CI:'false',GITHUB_ACTIONS:'true'},{CI:'false',RUNNER_ENVIRONMENT:'github-hosted'},{CI:'false',GITLAB_CI:'true'}])rejects(flags,/Do not run backups in CI/);
 rejects({FF_BACKUP_ROOT:'/'},/Backup directory must not be filesystem root|Local backup directory not writable/);
 rejects({FF_BACKUP_REF:prod,FF_BACKUP_DB_URL:url(prod)},/Production backup needs explicit confirmation/);
 rejects({FF_BACKUP_REF:'unknown'},/Unknown project/);
 rejects({FF_BACKUP_DB_URL:url(prod)},/Database URL must match project/);
 rejects({FF_BACKUP_DB_URL:url(stage)+'&host=other.example'},/Database URL must match project/);
 rejects({FF_BACKUP_DB_URL:url(stage).replace('verify-full','require')},/Database URL must match project/);
 rejects({FF_BACKUP_CONFIRM:'no'},/Confirm encrypted/);
 rejects({},/Role dump failed/); // failing fixture must not publish an archive
 assert.equal(spawnSync('bash',['-n',resolve('scripts/local-verify-backup.sh')]).status,0);
 for(const flags of [{CI:'true'},{CI:'1'},{CI:'false',GITHUB_ACTIONS:'true'}]){
  const verify=spawnSync('bash',[resolve('scripts/local-verify-backup.sh')],{env:{...env,...flags},encoding:'utf8'});
  assert.equal(verify.status,1);assert.match(verify.stderr,/Do not decrypt backups in CI/);
 }
 const integrity=spawnSync('python3',['-B','tests/check-backup-integrity.py'],{encoding:'utf8'});
 assert.equal(integrity.status,0,integrity.stderr);
 console.log('Backup guard tests passed; no real dump, download or encryption executed.');
}finally{rmSync(root,{recursive:true,force:true});}
