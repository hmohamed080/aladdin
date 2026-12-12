import { ANALYTICS_CONSENT_COOKIE, ANALYTICS_CONSENT_MAX_AGE_SECONDS } from "./consent";

/**
 * Google Tag Manager loader: public pages only, and only after the visitor accepts.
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
 *
 * Consent: nothing is loaded until the visitor has accepted (cookie
 * `aladdin_analytics_consent=granted`). The script also defines
 * `window.__aladdinAnalyticsConsent(value)`, which the banner and the policy
 * page call to accept (starts tracking, no reload) or withdraw (switches
 * Analytics off and removes its `_ga*` cookies).
 */
// Under /market: a product type, a seller, brands (`/market/<type>/<brand>/<brand>`) or a product page (`/market/<slug>/p`);
// the buyer's private sections and the byte routes stay out.
const PUBLIC_PATH = String.raw`^/(market(/(?!(?:cart|checkout|orders|returns|wishlist|media|pdf|seller-logo)(?:/|$))[a-z0-9_-]+(/[a-z0-9-]+){0,12})?|legal/(privacy|terms|data-deletion))?/?$`;

/** GA4 property configured inside the GTM container. */
export const GA_MEASUREMENT_ID = "G-BD7DJVNLPN";

const PUBLIC_PATH_PATTERN = new RegExp(PUBLIC_PATH);

/** True for the pages on which analytics may run (the same allowlist the inline script uses). */
export function isPublicAnalyticsPath(pathname: string): boolean {
  return PUBLIC_PATH_PATTERN.test(pathname);
}

/**
 * The inline `<head>` script, or null when no valid container id is set.
 * It wraps `history` BEFORE GTM does, so the opt-out is already set when GTM's
 * own history listener reacts to a navigation.
 */
export function gtmBootstrap(containerId: string | undefined, measurementId: string): string | null {
  if (!containerId || !/^GTM-[A-Z0-9]+$/.test(containerId)) return null;
  return `(function(w,d){
var allowed=new RegExp(${JSON.stringify(PUBLIC_PATH)}),flag=${JSON.stringify(`ga-disable-${measurementId}`)},cname=${JSON.stringify(ANALYTICS_CONSENT_COOKIE)};
var privateSeen=false,loaded=false,granted=false;
function applyFlag(){w[flag]=privateSeen||!granted;}
function check(url){
if(privateSeen)return;
var path=url?new URL(url,location.href).pathname:location.pathname;
if(!allowed.test(path)){privateSeen=true;applyFlag();}
}
function load(){
if(privateSeen||!granted||loaded)return;
loaded=true;
w.dataLayer=w.dataLayer||[];
w.dataLayer.push({"gtm.start":new Date().getTime(),event:"gtm.js"});
var s=d.createElement("script");
s.async=true;
s.src=${JSON.stringify(`https://www.googletagmanager.com/gtm.js?id=${containerId}`)};
d.head.appendChild(s);
}
function expire(name){
var parts=location.hostname.split("."),domains=[""];
for(var i=0;i<parts.length-1;i++)domains.push("; domain="+parts.slice(i).join("."));
domains.forEach(function(domain){d.cookie=name+"=; Path=/; Max-Age=0"+domain;});
}
function clearGa(){
d.cookie.split("; ").forEach(function(pair){
var name=pair.split("=")[0];
if(name.indexOf("_ga")===0||name==="_gid")expire(name);
});
}
w.__aladdinAnalyticsConsent=function(value){
if(value!=="granted"&&value!=="denied")return;
d.cookie=cname+"="+value+"; Path=/; Max-Age=${ANALYTICS_CONSENT_MAX_AGE_SECONDS}; SameSite=Lax"+(location.protocol==="https:"?"; Secure":"");
granted=value==="granted";
applyFlag();
if(granted)load();else clearGa();
};
var stored=d.cookie.match(new RegExp("(?:^|; )"+cname+"=([^;]*)"));
granted=!!stored&&stored[1]==="granted";
if(d.referrer){var r=new URL(d.referrer);if(r.origin===location.origin)check(r.href);}
check();
["pushState","replaceState"].forEach(function(name){
var original=history[name];
history[name]=function(state,title,url){check(url);return original.apply(this,arguments);};
});
w.addEventListener("popstate",function(){check();});
applyFlag();
load();
})(window,document);`;
}
