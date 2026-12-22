// Loads the static app.json config and optionally allows a reverse-proxy preview
// origin (for example the chat preview hostname) to load fonts and assets.
const base = require('./app.json').expo;
const previewOrigin = process.env.EXPO_PREVIEW_ORIGIN;

module.exports = {
  ...base,
  ...(previewOrigin
    ? {
        extra: {
          ...(base.extra ?? {}),
          router: {
            ...(base.extra?.router ?? {}),
            origin: previewOrigin,
          },
        },
      }
    : {}),
};
