// Run offline before uploading the project to EAS. Never print keys.
const assert = require('node:assert/strict');
const configure = require('../app.config.js');
const config = require('../app.json').expo;
const profiles = require('../eas.json').build;
const profile = profiles['mfa-staging'];
assert.equal(profile.extends, 'preview');
assert.equal(profile.distribution ?? profiles.preview.distribution, 'internal');
assert.equal(profile.environment ?? profiles.preview.environment, 'preview');
const id = 'de.familienfunke.app.staging';
for (const platform of ['android','ios']) {
  const env = {...profiles.preview.env, ...profiles.preview[platform]?.env,
    ...profile.env, ...profile[platform]?.env, EAS_BUILD_PROFILE:'mfa-staging'};
  const stage = configure({config}, env);
  assert.equal(stage.ios.bundleIdentifier,id);
  assert.equal(stage.android.package,id);
  assert.notEqual(stage.scheme,config.scheme);
  for (const bad of [
    {EXPO_PUBLIC_FF_STAGING_ONLY:''},
    {EXPO_PUBLIC_SUPABASE_URL:''},
    {EXPO_PUBLIC_SUPABASE_URL:'https://other.supabase.co'},
    {EXPO_PUBLIC_SUPABASE_URL:env.EXPO_PUBLIC_SUPABASE_URL+'.example.org'},
    {EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:''},
    {EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_wrong_project'},
    {EAS_BUILD_PROFILE:'production'}
  ]) assert.throws(()=>configure({config},{...env,...bad}), /Staging configuration/);
}
assert.equal(configure({config},{EAS_BUILD_PROFILE:'production'}),config);
console.log('Verified isolated staging profiles and negative configuration cases.');

for(const field of ['EXPO_PUBLIC_SUPABASE_URL','EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY']){
  assert.throws(()=>configure({config},{EAS_BUILD_PROFILE:'production',[field]:profile.env[field]}),/Staging configuration/);
}
