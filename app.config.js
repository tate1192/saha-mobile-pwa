// Deployment-specific overrides kept out of app.json: the web build can be
// hosted under a subpath of a customer's Odoo domain (`/saha/`), which Expo
// takes from `experiments.baseUrl`.
//   EXPO_BASE_URL=/saha npx expo export --platform web
const baseUrl = (process.env.EXPO_BASE_URL || '').trim().replace(/\/+$/, '');

module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(baseUrl ? { baseUrl } : {}),
  },
});
