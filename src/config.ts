// Demo credentials are only prefilled in development or when explicitly enabled
// for a preview build: EXPO_PUBLIC_DEMO_MODE=true.
export const DEMO_MODE =
  (typeof __DEV__ !== 'undefined' && __DEV__) ||
  process.env.EXPO_PUBLIC_DEMO_MODE === 'true';

// Web build hosted under the customer's own Odoo origin (…/saha/): the server
// is the page's own origin, so the login skips the server-address step and
// every Odoo call is relative (no CORS proxy, no allowlist).
// Enabled at build time: EXPO_PUBLIC_SAME_ORIGIN=true.
export const SAME_ORIGIN = process.env.EXPO_PUBLIC_SAME_ORIGIN === 'true';
