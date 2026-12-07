/**
 * Google Tag Manager loader, limited to public pages.
 *
 * Page URLs and referrers reach Google with every hit, and some of ours carry
 * secrets or identify people (invitation tokens in the path, confirmation
 * tokens in the query, admin and order ids). So this is an ALLOWLIST: a new
 * route stays untracked until it is added here.
 *
 * Once a document shows any other page, tracking stays off until a full reload.
 * GTM cannot be unloaded, and a later hit could report that page as its
 * referrer. `ga-disable-<measurement id>` is Google Analytics' own opt-out
 * switch. It stops THAT Analytics property only: any other tag added in the
 * GTM container needs its own page restriction there.
 */
const PUBLIC_PATH = String.raw`^/(market(/(products|sellers)/[^/]+)?|legal/(privacy|terms|data-deletion))?/?$`;

/** GA4 property configured inside the GTM container. */
export const GA_MEASUREMENT_ID = "G-BD7DJVNLPN";

/**
 * The inline `<head>` script, or null when no valid container id is set.
 * It wraps `history` BEFORE GTM does, so the opt-out is already set when GTM's
 * own history listener reacts to a navigation.
 */
export function gtmBootstrap(containerId: string | undefined, measurementId: string): string | null {
  if (!containerId || !/^GTM-[A-Z0-9]+$/.test(containerId)) return null;
  return `(function(w,d){
var allowed=new RegExp(${JSON.stringify(PUBLIC_PATH)}),off=false,loaded=false;
function check(url){
if(off)return;
var path=url?new URL(url,location.href).pathname:location.pathname;
if(!allowed.test(path)){off=true;w[${JSON.stringify(`ga-disable-${measurementId}`)}]=true;}
}
function load(){
if(off||loaded)return;
loaded=true;
w.dataLayer=w.dataLayer||[];
w.dataLayer.push({"gtm.start":new Date().getTime(),event:"gtm.js"});
var s=d.createElement("script");
s.async=true;
s.src=${JSON.stringify(`https://www.googletagmanager.com/gtm.js?id=${containerId}`)};
d.head.appendChild(s);
}
if(d.referrer){var r=new URL(d.referrer);if(r.origin===location.origin)check(r.href);}
check();
["pushState","replaceState"].forEach(function(name){
var original=history[name];
history[name]=function(state,title,url){check(url);return original.apply(this,arguments);};
});
w.addEventListener("popstate",function(){check();});
load();
})(window,document);`;
}
