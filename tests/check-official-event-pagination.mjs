import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fetchPublicEventPage,mergePublicEventRows,PUBLIC_EVENT_PAGE_SIZE,PUBLIC_EVENT_MAX_ROWS} from '../OfficialEventPageCore.mjs';
const dataset=Array.from({length:250},(_,i)=>({id:String(i).padStart(4,'0'),published:true,district:i<150?'berlin':'hamburg',category:'market',title:i%2?'Kinderflohmarkt':'Weihnachtsmarkt',source_key:'fixture-'+i,start_date:'2027-01-03',end_date:'2027-01-03',start_time:null}));
dataset.push({id:'hidden',published:false,district:'hamburg',category:'market',title:'Kinderflohmarkt',start_date:'2027-01-03',end_date:'2027-01-03'});
const mock=(rows=dataset,fail=false)=>{
 const calls=[];let filtered=rows;
 const chain={select:x=>{calls.push(['select',x]);return chain;},eq:(k,v)=>{calls.push(['eq',k,v]);filtered=filtered.filter(r=>r[k]===v);return chain;},
 gte:(k,v)=>{filtered=filtered.filter(r=>r[k]>=v);return chain;},lte:(k,v)=>{filtered=filtered.filter(r=>r[k]<=v);return chain;},
 or:s=>{calls.push(['or',s]);filtered=filtered.filter(r=>s.split(',').some(term=>{const [key,op,pattern]=term.split('.');if(op==='eq')return r[key]===pattern;const regex=pattern.replace(/\*/g,'.*').replace(/_/g,'.');return new RegExp('^'+regex+'$',op==='ilike'?'i':'').test(r[key]||'');}));return chain;},
 order:(k,v)=>{calls.push(['order',k,v]);return chain;},range:(a,b)=>{calls.push(['range',a,b]);filtered=filtered.slice(a,b+1);return chain;},
 abortSignal:()=>chain,then:resolve=>resolve({data:filtered,error:fail?Error():null})};
 return {client:{from:t=>{assert.equal(t,'ff_official_family_events');return chain;}},calls};
};
const args={from:'2027-01-01',to:'2027-01-31',district:'hamburg',category:'flea'};
const q=mock();const page=await fetchPublicEventPage(q.client,args);
assert.equal(page.rows.length,25);assert.equal(page.hasMore,true);assert.equal(page.nextOffset,25);assert.equal(page.rows[0].id,'0151');assert.ok(page.rows.every(r=>r.district==='hamburg'&&r.title==='Kinderflohmarkt'));
assert.deepEqual(q.calls.filter(x=>x[0]==='order').map(x=>x[1]),['start_date','start_time','id']);assert.deepEqual(q.calls.find(x=>x[0]==='range'),['range',0,25]);
const next=await fetchPublicEventPage(mock().client,{...args,offset:25});assert.equal(next.rows.length,25);assert.equal(next.hasMore,false);assert.equal(mergePublicEventRows(page.rows,next.rows).length,50);
assert.equal(mergePublicEventRows(page.rows,page.rows).length,25);
const holiday=await fetchPublicEventPage(mock().client,{...args,category:'holiday'});assert.ok(holiday.rows.every(r=>r.title==='Weihnachtsmarkt'));assert.equal(holiday.rows.length,25);
const empty=await fetchPublicEventPage(mock().client,{...args,from:'2028-01-01'});assert.equal(empty.rows.length,0);assert.equal(empty.hasMore,false);
await assert.rejects(fetchPublicEventPage(mock().client,{...args,district:'hamburg,or.bad'}));
await assert.rejects(fetchPublicEventPage(mock().client,{...args,category:'invalid'}));
await assert.rejects(fetchPublicEventPage(mock().client,{...args,offset:PUBLIC_EVENT_MAX_ROWS}));
await assert.rejects(fetchPublicEventPage(mock().client,{...args,offset:1}));
await assert.rejects(fetchPublicEventPage(mock(dataset,true).client,args));
assert.equal(mergePublicEventRows([],Array.from({length:600},(_,i)=>({id:String(i)}))).length,PUBLIC_EVENT_MAX_ROWS);
const ui=readFileSync(new URL('../OfficialFamilyEvents.jsx',import.meta.url),'utf8');assert.ok(ui.includes('Weitere Termine laden')&&ui.includes('hasMore={hasMore}')&&ui.includes('page?.key===queryKey')&&ui.includes('pending.current!==ticket')&&ui.includes('controller.abort()')&&ui.includes('bisher geladenen Termine'));
assert.equal(PUBLIC_EVENT_PAGE_SIZE,25);
console.log('Public calendar pagination, fixed server filters, stable ordering, capped rendering, failure and stale-response guards: synthetic checks passed.');
