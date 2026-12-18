module.exports = ({ config }) => {
  if (process.env.EXPO_PUBLIC_FF_STAGING_ONLY !== '1') {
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
