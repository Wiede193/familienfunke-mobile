import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../HomeNavigation.js',import.meta.url),'utf8');
const {HOME_ROUTES,HOME_PAGE_IDS,findHomeRoutes,looksLikeKnowledgeQuestion}=await import(
  'data:text/javascript;base64,'+Buffer.from(source).toString('base64')
);
assert.equal(HOME_ROUTES.length,24,'Expected 24 real navigable areas including Familienfunke TV');
assert.equal(findHomeRoutes('YouTube')[0]?.id,'tv');
for(const term of ['Kindergeld','Kinderzuschlag','Elterngeld','Elternzeit','Wohngeld'])assert.equal(findHomeRoutes(term)[0]?.id,'guide');
assert.equal(findHomeRoutes('Bundestag Beschluss Kindergeld')[0]?.id,'decisions');
assert.equal(new Set(HOME_PAGE_IDS).size,HOME_PAGE_IDS.length,'Page IDs must be unique');
for(const [phrase,id] of [
  ['Kistenmodus','box'],
  ['Paket erfassen','box'],
  ['einzelnen Artikel verkaufen','sell'],
  ['Meine Anzeigen','myListings'],
  ['Merkliste','favorites'],
  ['Spielplatz finden','map'],
  ['Wochenendausflug planen','outing'],
  ['Familien kennenlernen','discover'],
  ['Profil bearbeiten','profile'],
  ['Nachrichten','contacts'],
  ['Kita','partners'],
  ['Treffen','events'],
  ['Kinderhose','market'],
  ['Benachrichtigungen löschen','inbox'],
  ['Push deaktivieren','push'],
  ['Chat','chat'],
  ['Mein Familienkalender','calendar'],
  ['Familienquiz','play'],
  ['Sportverein','healthy'],
  ['Bundestag Beschluss','decisions'],
  ['gesunde Ernährung','healthy'],
  ['Wanderwege','map'],
  ['Rätsel','play']
]){
  assert.equal(findHomeRoutes(phrase)[0]?.id,id,'Wrong landing page for: '+phrase);
}
assert.deepEqual(findHomeRoutes('').map(x=>x.id),['discover','map','market','guide'],
  'Default home suggestions must balance people, outings, bazaar and knowledge');
assert.equal(findHomeRoutes('Passwort ändern')[0]?.id,'profile','Password settings must be discoverable');
assert.equal(findHomeRoutes('Kinderwagen kaufen')[0]?.id,'market','Items should point to the bazaar');
assert.equal(findHomeRoutes('Spielplätze finden')[0]?.id,'map','Play spaces must open the map');
assert.equal(findHomeRoutes('Kindergarten')[0]?.id,'partners','Kitas must open partner world');
assert.equal(findHomeRoutes('Kinderwagen verkaufen')[0]?.id,'sell','Selling a product must not open buyer search');
assert.equal(findHomeRoutes('Personen in meiner Nähe suchen')[0]?.id,'discover','People nearby should open family discovery');
assert.ok(findHomeRoutes('Datenschutz').some(x=>x.id==='profile'),'Privacy settings must be discoverable');
for(const question of ['Wie beantrage ich Elterngeld?', 'Welche Unterlagen brauche ich?', 'Was bedeutet Elternzeit?'])
 assert.equal(looksLikeKnowledgeQuestion(question),true,'Knowledge questions should get one-tap answers');
for(const search of ['Spielplatz finden','Kinderwagen kaufen','Wo finde ich einen Spielplatz?'])
 assert.equal(looksLikeKnowledgeQuestion(search),false,'Navigational search must not become a generic answer');

const home=readFileSync(new URL('../HomeAssistant.jsx',import.meta.url),'utf8');
assert.match(home,/function SunMark\(/,'Keep the illustrated sun in compact search mode');
assert.match(home,/FEATURED=\['discover','map','market','guide'\]/,'Four clear family activities');
assert.match(home,/ref=\{scrollRef\}/,'Suggestions must return to the input');
assert.match(home,/showAll\?moreRoutes\.map/,'The user must reach all real app areas');
assert.match(home,/onSubmitEditing=\{submitSearch\}/,'Search keyboard must submit unified search');
assert.match(home,/findHomeRoutes\(needle\)/,'Direct local function search must remain available');
assert.match(home,/answerFamilyQuestion\(prompt/,'Knowledge replies must come from the local answer engine');
assert.match(home,/setConversation\(old=>\[\{/,'Chat history must update after a successful reply');
assert.match(home,/entry\.sources\.map/,'Verified source links must be shown');
assert.doesNotMatch(home,/functions\.invoke\('ff-app-assistant'/,'Knowledge answers must never invoke the priced model');
assert.match(home,/onPress=\{submitSearch\}/,'One search button serves answers and normal navigation');
assert.match(home,/borderColor:UI\.field\.borderColor,borderRadius:R\.input,backgroundColor:C\.paper/,'Search bar uses the shared, rounded input surface');
assert.match(home,/findFamilyMapLocations\(needle/,'Real catalog places are searchable from home');
assert.match(home,/onNavigate\('map','',hit\.place\.id\)/,'Map result opens exact real destination');
assert.match(home,/request!==requestSeq\.current/,'Stale results cannot overwrite current search');
const ordinary=home.slice(home.indexOf('async function searchApp()'),home.indexOf('return <ScrollView'));
assert.match(ordinary,/ff_market_search/,'Ordinary search finds approved bazaar offers');
assert.doesNotMatch(ordinary,/functions\.invoke|ff-app-assistant/,'Normal search never invokes priced AI service');
const app=readFileSync(new URL('../App.jsx',import.meta.url),'utf8');
assert.match(app,/useState\('home'\)/,'Home must be the initial signed-in tab');
assert.match(app,/useEffect\(\(\)=>\{\s*setTab\('home'\)/,'After sign-in the homepage must not be overridden by bazaar');
assert.match(app,/tab==='home'\?<HomeAssistant/,'Assistant screen must be routed');
assert.match(app,/if\(id==='inbox'\)\{openInbox\(\);return;\}/,'Inbox search leads to real private inbox');
assert.match(app,/setMapIntent\(id==='map'&&typeof placeId==='string'\?/,'Map selection is passed through navigation');
assert.match(app,/entryIntent==='box'/,'Box shortcut must launch actual box workflow');
assert.match(app,/entryIntent==='sell'/,'Sell shortcut must launch actual selling workflow');
assert.ok(!app.includes('OPENAI_API_KEY'),'No secret AI key in native app');

const eventSql=readFileSync(new URL('../database/ff_search_events.sql',import.meta.url),'utf8');
assert.match(eventSql,/security invoker/);
assert.match(eventSql,/from public\.events e where e\.moderation_status='approved' and e\.starts_at>statement_timestamp\(\)/);
assert.match(eventSql,/from public\.ff_partner_events e where e\.moderation_status='approved' and e\.starts_at>statement_timestamp\(\)/);
assert.match(eventSql,/limit 12/);
assert.match(eventSql,/revoke all on function public\.ff_search_events\(text\) from public,anon,authenticated/);
assert.match(ordinary,/ff_search_events/);
assert.match(ordinary,/Promise\.allSettled/);
assert.match(home,/onNavigate\(event\.kind==='family'\?'events':'partners','',event\.id\)/);
assert.match(app,/useFocusedEvent\('events',focusId,me\)/);
assert.match(app,/useFocusedEvent\('ff_partner_events',focusId,me\)/);
assert.match(app,/\.eq\('id',id\)\.eq\('moderation_status','approved'\)\.gt\('starts_at'/);
assert.match(app,/state\.id===id&&state\.owner===owner/);
assert.match(app,/eventIntent\?\.owner===me/);
assert.match(app,/Alle Veranstaltungen anzeigen/);
const server=readFileSync(new URL('../supabase/functions/ff-app-assistant/index.ts',import.meta.url),'utf8');
// This legacy paid assistant endpoint is disabled. New local routes need not
// be added to its obsolete allowlist. Validate their actual client wiring.
assert.match(app,/id==='myListings'\?\{type:'myListings'\}/);
assert.match(app,/entryIntent\?\.type!=='myListings'/);
assert.match(app,/entryIntent\?\.type!=='favorites'/);
assert.match(home,/onNavigate\('myListings'\)/);
assert.match(server,/auth:"user"/,'The assistant endpoint must require authenticated users');
assert.match(server,/ff_app_assistant_claim/,'Budget check must be mandatory');
assert.match(server,/store:false/,'Do not opt in to provider response storage');
assert.match(server,/Cache-Control":"no-store"/,'Do not cache private answers');
assert.match(server,/if\(true\)return response\(\{error:"Kostenpflichtige KI/,'Server must block paid AI during development');
console.log('Offline-Wissensstartseite: Navigation, geprüfte Quellen und gesperrte Modellaufrufe geprüft');

import {seasonalScene} from '../SeasonalCalendar.mjs';
const scene=(month,day,hour=19,year=2026)=>seasonalScene(new Date(year,month-1,day,hour));
assert.deepEqual([7,12,16,19,1].map(hour=>scene(12,24,hour).first),[0,1,2,3,3]);
assert.equal(scene(12,24).holiday,'Weihnachtszeit');
assert.equal(scene(12,31).holiday,'Silvester');
assert.equal(scene(1,1).holiday,'Neujahr');
assert.equal(scene(4,5).holiday,'Ostern');
assert.equal(scene(3,29,12,2027).holiday,'Ostern');
assert.equal(scene(3,30,12,2027).holiday,'');
assert.equal(scene(10,31).holiday,'Halloween');
const hero=readFileSync(new URL('../SeasonalHero.jsx',import.meta.url),'utf8');
assert.ok(home.includes('needle||conversation.length>0?<SunMark/>:<SeasonalHero'));
assert.ok(hero.includes('front&&visible&&!reduced&&paused===false'));
assert.ok(hero.includes('loop.stop()')&&hero.includes('scrollY.removeListener'));
for(let month=1;month<=12;month++){
 for(let hour=0;hour<24;hour++){
  const {season,first,second}=scene(month,15,hour);
  assert.notEqual(first,second);
  if([1,2,9,10,11].includes(month))assert.ok(first!==3&&second!==3);
  assert.equal(season,['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter'][month-1]);
 }
}
let bytes=0;
for(const name of ['winter','spring','summer','autumn'])for(let i=0;i<4;i++){
 const path='./assets/seasons/'+name+'-'+i+'.jpg';
 assert.ok(hero.includes("require('"+path+"')"));
 const jpeg=readFileSync(new URL('.'+path,import.meta.url));
 assert.equal(jpeg.readUInt16BE(0),0xffd8);
 bytes+=jpeg.length;
}
assert.ok(bytes<1600000);
console.log('Seasonal calendar, local assets and motion guards checked.',bytes);
