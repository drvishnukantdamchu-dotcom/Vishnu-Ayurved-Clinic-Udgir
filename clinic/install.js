/* Install as an app on Windows, Mac, Android and iPhone.
   Chrome and Edge offer a one-click install; Safari and iPhone need a menu step, shown in words. */
(function(){
'use strict';
const VA = window.VA = window.VA || {};
let deferred = null;
const I = VA.install = {
  installed(){ return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; },
  can(){ return !!deferred; },
  platform(){
    const ua = navigator.userAgent;
    if(/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
    if(/Android/.test(ua)) return 'android';
    const mac = /Macintosh/.test(ua), edge = /Edg\//.test(ua), chrome = /Chrome\//.test(ua) && !edge, safari = /Safari\//.test(ua) && !/Chrome|Chromium|Edg\//.test(ua);
    if(mac && safari) return 'mac-safari';
    if(/Firefox\//.test(ua)) return 'firefox';
    if(edge) return 'edge'; if(chrome) return mac ? 'mac-chrome' : 'chrome';
    return 'other';
  },
  async prompt(){
    if(!deferred) return false;
    deferred.prompt();
    const r = await deferred.userChoice.catch(()=>({outcome:'dismissed'}));
    deferred = null; window.dispatchEvent(new Event('va-install'));
    return r.outcome === 'accepted';
  },
  /* words for browsers that have no install button the page can press */
  steps(t){
    return ({
      'mac-safari':t('Safari मध्ये वरच्या मेनूतून File → Add to Dock निवडा, मग Add दाबा. ॲप Dock आणि Launchpad मध्ये येईल.','In Safari choose File → Add to Dock from the top menu, then Add. The app appears in the Dock and Launchpad.'),
      'ios':t('Safari मध्ये खालचे Share बटण (वर बाण असलेला चौकोन) दाबा → Add to Home Screen → Add.','In Safari tap Share (the square with an up arrow) → Add to Home Screen → Add.'),
      'android':t('Chrome मध्ये वरच्या ⋮ मेनूतून "Install app" किंवा "Add to Home screen" निवडा.','In Chrome open the ⋮ menu and choose "Install app" or "Add to Home screen".'),
      'firefox':t('Firefox मध्ये ॲप install होत नाही. हीच लिंक Chrome किंवा Microsoft Edge मध्ये उघडा.','Firefox cannot install apps. Open this link in Chrome or Microsoft Edge.'),
      'edge':t('Edge मध्ये पत्त्याच्या पट्टीत उजवीकडे "App available" (⊕) चिन्ह दाबा → Install. किंवा ⋯ मेनू → Apps → Install this site as an app.','In Edge click the "App available" (⊕) icon at the right of the address bar → Install, or ⋯ menu → Apps → Install this site as an app.'),
      'chrome':t('Chrome मध्ये पत्त्याच्या पट्टीत उजवीकडे install चिन्ह (⊕ किंवा 🖥) दाबा → Install. किंवा ⋮ मेनू → Cast, save and share → Install page as app.','In Chrome click the install icon (⊕ or 🖥) at the right of the address bar → Install, or ⋮ menu → Cast, save and share → Install page as app.'),
      'mac-chrome':t('Chrome मध्ये पत्त्याच्या पट्टीत उजवीकडे install चिन्ह (⊕) दाबा → Install. किंवा ⋮ मेनू → Cast, save and share → Install page as app. ॲप Applications व Dock मध्ये येईल.','In Chrome click the install icon (⊕) at the right of the address bar → Install, or ⋮ menu → Cast, save and share → Install page as app. The app appears in Applications and the Dock.'),
      'other':t('ही लिंक Chrome किंवा Microsoft Edge मध्ये उघडा आणि पत्त्याच्या पट्टीतील install चिन्ह दाबा.','Open this link in Chrome or Microsoft Edge and click the install icon in the address bar.')
    })[I.platform()];
  }
};
window.addEventListener('beforeinstallprompt', e=>{ e.preventDefault(); deferred = e; window.dispatchEvent(new Event('va-install')); });
window.addEventListener('appinstalled', ()=>{ deferred = null; window.dispatchEvent(new Event('va-install')); });
})();
