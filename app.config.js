module.exports = ({ config }, env = process.env) => {
  const staging = env.EXPO_PUBLIC_FF_STAGING_ONLY === '1';
  if ((env.EAS_BUILD_PROFILE === 'mfa-staging' && !staging) ||
      (staging && ((env.EAS_BUILD_PROFILE && env.EAS_BUILD_PROFILE !== 'mfa-staging') ||
        env.EXPO_PUBLIC_SUPABASE_URL !== 'https://trzficaeaczqpizgydbz.supabase.co' ||
        !env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')))) {
    throw new Error('Staging configuration mismatch');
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
