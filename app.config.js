/**
 * app.json is the app's configuration; this only adds what a TV needs, for builds and updates
 * made with BUTTER_TV=1 (the `tv` profile in eas.json). Without it app.json passes through
 * untouched, so phone builds and their update fingerprint stay the same.
 */
module.exports = ({ config }) => {
  if (process.env.BUTTER_TV !== '1') return config;
  return {
    ...config,
    // A TV shows a portrait app as a narrow strip.
    orientation: 'landscape',
    plugins: [...config.plugins, './plugins/with-android-tv.js'],
  };
};
