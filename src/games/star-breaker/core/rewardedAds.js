// Real ads require an approved H5 Games Ads publisher ID at build time.
// The local-only simulator never makes an ad request or generates revenue.
export const isTestReward = import.meta.env.DEV && !import.meta.env.VITE_H5_AD_CLIENT;
const publisher = import.meta.env.VITE_H5_AD_CLIENT;
let ready = false;
if (publisher && /^ca-pub-\d+$/.test(publisher)) {
  window.adsbygoogle = window.adsbygoogle || [];
  window.adBreak = window.adConfig = (options) => window.adsbygoogle.push(options);
  window.adConfig({ preloadAdBreaks: 'on', sound: 'off', onReady: () => { ready = true; } });
  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + publisher;
  script.setAttribute('data-ad-client', publisher);
  document.head.appendChild(script);
}

export function prepareReward({ onAvailable, onFinished }) {
  if (!ready || typeof window.adBreak !== 'function') {
    onFinished(false);
    return;
  }
  let viewed = false;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    onFinished(viewed);
  };
  try {
    window.adBreak({
      type: 'reward', name: 'star-rush-revive',
      beforeReward: (showAd) => onAvailable(() => { try { showAd(); } catch { finish(); } }),
      adDismissed: () => { viewed = false; },
      adViewed: () => { viewed = true; },
      adBreakDone: finish,
    });
  } catch { finish(); }
}
