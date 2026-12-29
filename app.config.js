module.exports = ({ config }, env = process.env) => {
  const staging = env.EXPO_PUBLIC_FF_STAGING_ONLY === '1';
  if ((env.EAS_BUILD_PROFILE === 'mfa-staging' && !staging) ||
      (staging && ((env.EAS_BUILD_PROFILE && env.EAS_BUILD_PROFILE !== 'mfa-staging') ||
        env.EXPO_PUBLIC_SUPABASE_URL !== 'https://trzficaeaczqpizgydbz.supabase.co' ||
        !env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_') ||
        env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY !== require('./eas.json').build['mfa-staging'].env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY))) {
    throw new Error('Staging configuration mismatch');
  }
  if (env.EAS_BUILD_PROFILE === 'production' &&
      (env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/$/, '').toLowerCase() === 'https://trzficaeaczqpizgydbz.supabase.co' ||
       (env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY && env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY === require('./eas.json').build['mfa-staging'].env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY))) {
    throw new Error('Staging configuration in production profile');
  }
  // Disposable Android pilots remain separate from EAS and production installs.
  if (env.FF_ANDROID_PILOT) {
    const demo=env.FF_ANDROID_PILOT==='demo';
    if ((!demo && env.FF_ANDROID_PILOT!=='test') || demo===staging || env.EAS_BUILD_PROFILE==='production')
      throw new Error('Pilot configuration mismatch');
    const suffix=demo?'demo':'beta';
    return {...config,version:demo?config.version:'1.0.1',name:demo?'Familienfunke Demo':'Familienfunke Beta',
      scheme:'familienfunke-'+suffix,
      extra:{...config.extra,privacyMode:demo?'offline-demo':'email-otp',betaVersion:demo?config.extra?.betaVersion:'1.0.1-beta.2'},
      android:{...config.android,versionCode:demo?1:2,package:'de.familienfunke.app.'+suffix,
        allowBackup:false,blockedPermissions:[
          'android.permission.RECORD_AUDIO','android.permission.SYSTEM_ALERT_WINDOW',
          'android.permission.READ_MEDIA_IMAGES','android.permission.READ_MEDIA_VIDEO',
          'android.permission.READ_EXTERNAL_STORAGE','android.permission.WRITE_EXTERNAL_STORAGE',
          ...(demo?['android.permission.INTERNET','android.permission.CAMERA','android.permission.POST_NOTIFICATIONS']:[])
        ]}};
  }
  if (!staging) {
    return config;
  }

  return {
    ...config,
    name: 'Familienfunke Staging',
    scheme: 'familienfunke-staging',
    ios: {
      ...config.ios,
      bundleIdentifier: 'de.familienfunke.app.staging',
    },
    android: {
      ...config.android,
      package: 'de.familienfunke.app.staging',
    },
  };
};
