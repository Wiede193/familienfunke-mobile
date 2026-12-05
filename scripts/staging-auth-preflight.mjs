#!/usr/bin/env node
import {createClient} from '@supabase/supabase-js';
import {validatePreflightConfig} from '../StagingAcceptanceCore.mjs';
import {runAuthPreflight} from '../StagingAuthPreflight.mjs';
async function main(){
 const {url,key,creds}=validatePreflightConfig(process.env);
 const clients=creds.map(()=>createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}));
 const result=await runAuthPreflight({creds,clients,onCheck:label=>console.log('PASS '+label)});
 console.log('Read-only Auth preflight: '+result.passed+' checks. No application write, file transfer, moderation or device acceptance.');
}
main().catch(()=>{console.error('Auth preflight failed. Check staging configuration, credentials, account state and session cleanup. No sensitive details printed.');process.exitCode=1;});
