import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../App.jsx',import.meta.url),'utf8');
assert.match(src,/import\s*\{[^}]*\bsignPhotoPaths\b[^}]*\}\s*from '\.\/SignedPhotoUrls'/);
assert.ok(!src.includes('.createSignedUrl('),'Avoid one signing HTTP call per image');
assert.ok(src.includes(".in('listing_id',ids)"),'Only fetch extra photos for the displayed listing IDs');
assert.ok(!src.includes("supabase.from('ff_market_photos').select('*').order('slot'"));
assert.ok(src.includes("const signed=await signPhotoPaths(supabase,'ff-market-photos'"));
assert.ok(src.includes("supabase.rpc('ff_my_market_page'"),'Seller catalog must be bounded and user-scoped');
assert.ok(!src.includes(".eq('seller_id',me).order('created_at',{ascending:false}).limit(160)"),'Avoid startup list capped at 160');
assert.ok(!src.includes("supabase.from('ff_market_favorites').select('*').eq('user_id',me).limit(800)"),'No global favorite preload');
assert.ok(src.includes("supabase.from('profiles').select('*').eq('user_id',me).maybeSingle()"),'Own profile must not be lost in discovery paging');
console.log('Viral readiness static checks passed');

assert.ok(src.includes('authenticatedProfilePhotoSources(data.map(row=>row.storage_path)'),'Private profile photos use authenticated requests');
assert.ok(!src.includes("signPhotoPaths(supabase,'familienfunke-photos'"),'Do not issue shareable profile photo links');
