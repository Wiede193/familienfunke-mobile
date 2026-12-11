module.exports = ({ config }) => {
  if (process.env.EXPO_PUBLIC_FF_STAGING_ONLY !== '1') {
    return config;
  }

  return {
    ...config,
    android: {
      ...config.android,
      package: 'de.familienfunke.app.staging',
    },
  };
};
