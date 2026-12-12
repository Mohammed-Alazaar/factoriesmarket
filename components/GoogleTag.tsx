import Script from "next/script";

/**
 * Google Tag Manager with Google Consent Mode v2, plus Microsoft Clarity.
 * Analytics and ads storage start as "denied" and are switched to "granted"
 * only when the visitor accepts cookies (fm_consent=granted, see Analytics.tsx).
 */
export const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID || "GTM-54NLDSCH";
/** Microsoft Clarity project. Loaded only after the visitor accepts cookies. */
export const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID || "zrviezzp5j";

const boot = `
window.dataLayer=window.dataLayer||[];
function gtag(){dataLayer.push(arguments);}
window.gtag=gtag;
var g=/(?:^|; )fm_consent=granted/.test(document.cookie)?'granted':'denied';
gtag('consent','default',{ad_storage:g,ad_user_data:g,ad_personalization:g,analytics_storage:g,functionality_storage:'granted',security_storage:'granted',wait_for_update:500});
gtag('js',new Date());
dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});
(function(d){var s=d.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtm.js?id=${GTM_ID}';d.head.appendChild(s);})(document);
window.loadClarity=function(){
  if(!'${CLARITY_ID}'||window.clarity)return;
  (function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${CLARITY_ID}");
  window.clarity('consent');
};
if(g==='granted')window.loadClarity();
`;

export function GoogleTagHead() {
  if (!GTM_ID) return null;
  return <Script id="gtm" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: boot }} />;
}

export function GoogleTagNoScript() {
  if (!GTM_ID) return null;
  return (
    <noscript>
      <iframe src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`} height="0" width="0" style={{ display: "none", visibility: "hidden" }} />
    </noscript>
  );
}
