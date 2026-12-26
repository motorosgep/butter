/**
 * An update only reaches installs whose native fingerprint matches, and the fingerprint covers
 * eas.json. The `tv` build profile there says nothing about the phone builds, so it is left out:
 * otherwise adding it would cut every phone already installed off from updates. What the TV build
 * does differently comes through app.config.js, which is covered.
 */
const TV_PROFILE = / {4}"tv": \{[\s\S]*?\n {4}\},\n/;

/** @type {import('@expo/fingerprint').Config} */
module.exports = {
  fileHookTransform: (source, chunk) => {
    if (source.type !== 'file' || source.filePath !== 'eas.json' || !chunk) return chunk;
    return chunk.toString().replace(TV_PROFILE, '');
  },
};
