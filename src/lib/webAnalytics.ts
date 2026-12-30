// Public Web Analytics site identifier from Cloudflare's HTML snippet.
// Astro ClientRouter keeps the same window. Let the beacon measure soft navigations.
const state = window as Window & { rockyouAnalyticsLoaded?: boolean };
const src = 'https://static.cloudflareinsights.com/beacon.min.js';
if (import.meta.env.PROD && location.origin === 'https://rockyou.cn' &&
    !state.rockyouAnalyticsLoaded && !document.querySelector('script[data-cf-beacon]')) {
  const beacon = document.createElement('script');
  beacon.type = 'module';
  beacon.src = src;
  beacon.dataset.cfBeacon = JSON.stringify({ token: '87b47b724638436eb6fdc68180ae2500' });
  state.rockyouAnalyticsLoaded = true;
  beacon.onerror = () => { beacon.remove(); state.rockyouAnalyticsLoaded = false; };
  document.head.append(beacon);
}
