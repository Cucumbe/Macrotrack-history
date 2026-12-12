// MacroTrack isolated offline service worker. No cross-origin requests or assets.
const BUILD_VERSION = "2.18.57";
const CACHE_NAME = `macrotrack-isolated-shell-${BUILD_VERSION}`;
const ROOT_URL = new URL("./", self.registration.scope).href;
const INDEX_URL = new URL("./index.html", self.registration.scope).href;
const SW_URL = new URL("./sw.js", self.registration.scope).href;
const APP_URL = new URL("./app.js", self.registration.scope).href;
const SEED_URL = new URL("./initial-data.json.gz", self.registration.scope).href;
const TAILWIND_URL = new URL("./tailwind.css", self.registration.scope).href;
const VERSION_URL = new URL("./version.json", self.registration.scope).href;
const APPLE_ICON_URL = new URL("./apple-touch-icon-2.16.58.png", self.registration.scope).href;
const FAVICON_URL = new URL("./favicon-32-2.16.58.png", self.registration.scope).href;
const ASSET_PATHS = ["./assets/workout-icons/concept-sheet-manifest.json","./assets/workout-icons/pilot-manifest.json","./assets/workout-icons/sheet-balance.svg","./assets/workout-icons/sheet-cycling-indoor.svg","./assets/workout-icons/sheet-cycling-outdoor.svg","./assets/workout-icons/sheet-elliptical.svg","./assets/workout-icons/sheet-foam-roller.svg","./assets/workout-icons/sheet-glutes.svg","./assets/workout-icons/sheet-hiit-intervals.svg","./assets/workout-icons/sheet-jump-rope.svg","./assets/workout-icons/sheet-lat-pulldown.svg","./assets/workout-icons/sheet-lunge.svg","./assets/workout-icons/sheet-massage-ball.svg","./assets/workout-icons/sheet-mobility.svg","./assets/workout-icons/sheet-powerlifting.svg","./assets/workout-icons/sheet-recovery.svg","./assets/workout-icons/sheet-rowing.svg","./assets/workout-icons/sheet-running.svg","./assets/workout-icons/sheet-seated-row.svg","./assets/workout-icons/sheet-squat-barbell.svg","./assets/workout-icons/sheet-squat-classic.svg","./assets/workout-icons/sheet-step-up.svg","./assets/workout-icons/sheet-stretching.svg","./assets/workout-icons/sheet-thruster.svg","./assets/workout-icons/sheet-walking.svg","./assets/workout-icons/sheet-warm-up-cool-down.svg","./assets/workout-icons/sheet-yoga.svg","./assets/workout-icons/sketch-barbell-squat.svg","./assets/workout-icons/sketch-classic-squat.svg","./assets/workout-icons/sketch-glutes.svg","./assets/workout-icons/sketch-hip-thrust.svg","./assets/workout-icons/sketch-kettlebell.svg","./assets/workout-icons/sketch-lunge.svg"];
const CORE_URLS = [INDEX_URL, APP_URL, SEED_URL, TAILWIND_URL, SW_URL, VERSION_URL, APPLE_ICON_URL, FAVICON_URL];
const REQUIRED_URLS = [...CORE_URLS, ...ASSET_PATHS.map(path => new URL(path, self.registration.scope).href)];

function extractAppVersion(html) {
  const match = String(html || "").match(/\bAPP_VERSION\s*=\s*["']([^"']+)["']/);
  return match ? match[1] : "";
}
async function sha256Hex(buffer) {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}
async function fetchRequiredAsset(url) {
  const response = await fetch(new Request(url, {cache:"no-store", mode:"same-origin"}));
  if (!response || !response.ok) throw new Error(`Required offline app asset failed: ${url} (${response?.status || "network error"})`);
  return response;
}
async function verifyStagedCache() {
  const cache = await caches.open(CACHE_NAME);
  const [indexResponse, versionResponse, swResponse, appResponse, seedResponse, tailwindResponse, appleResponse, faviconResponse] = await Promise.all([
    cache.match(INDEX_URL), cache.match(VERSION_URL), cache.match(SW_URL), cache.match(APP_URL), cache.match(SEED_URL), cache.match(TAILWIND_URL), cache.match(APPLE_ICON_URL), cache.match(FAVICON_URL)
  ]);
  if ([indexResponse,versionResponse,swResponse,appResponse,seedResponse,tailwindResponse,appleResponse,faviconResponse].some(x=>!x)) throw new Error("The staged isolated app shell is incomplete.");
  const [html,manifest,indexHash,swHash,appHash,seedHash,tailwindHash,appleHash,faviconHash] = await Promise.all([
    indexResponse.clone().text(), versionResponse.clone().json(),
    sha256Hex(await indexResponse.clone().arrayBuffer()), sha256Hex(await swResponse.clone().arrayBuffer()),
    sha256Hex(await appResponse.clone().arrayBuffer()), sha256Hex(await seedResponse.clone().arrayBuffer()),
    sha256Hex(await tailwindResponse.clone().arrayBuffer()), sha256Hex(await appleResponse.clone().arrayBuffer()),
    sha256Hex(await faviconResponse.clone().arrayBuffer())
  ]);
  if (manifest?.version!==BUILD_VERSION || extractAppVersion(html)!==BUILD_VERSION) throw new Error("The staged app version and worker version do not match.");
  if (!(html.includes('id="profileSwitchWrap"') && html.includes('id="toast"') && html.includes('script.src="./app.js"') && html.toLowerCase().includes("</html>"))) throw new Error("The isolated app HTML did not pass its structure check.");
  const checks = [[indexHash,manifest.indexSha256,"index.html"],[swHash,manifest.swSha256,"sw.js"],[appHash,manifest.appJsSha256,"app.js"],[seedHash,manifest.seedDataSha256,"historical data"],[tailwindHash,manifest.tailwindCssSha256,"local stylesheet"],[appleHash,manifest.appleTouchIconSha256,"Apple icon"],[faviconHash,manifest.faviconSha256,"favicon"]];
  for (const [actual,expected,label] of checks) if (!/^[a-f0-9]{64}$/.test(String(expected||"")) || actual!==expected) throw new Error(`The staged ${label} SHA-256 check failed.`);
  for (const [path,expected] of Object.entries(manifest.assetSha256||{})) {
    const response=await cache.match(new URL(path,self.registration.scope).href);
    if (!response) throw new Error(`A staged app icon is missing: ${path}`);
    const actual=await sha256Hex(await response.clone().arrayBuffer());
    if (actual!==expected) throw new Error(`The staged app asset check failed: ${path}`);
  }
  return {ok:true,version:BUILD_VERSION,assets:REQUIRED_URLS.map(url=>new URL(url).pathname.split("/").slice(1).join("/"))};
}
self.addEventListener("install", event => {
  event.waitUntil((async()=>{
    try {
      const responses=await Promise.all(REQUIRED_URLS.map(fetchRequiredAsset));
      const cache=await caches.open(CACHE_NAME);
      await Promise.all(REQUIRED_URLS.map((url,index)=>cache.put(url,responses[index].clone())));
      await cache.put(ROOT_URL,responses[0].clone());
      const staged=await verifyStagedCache();
      if(!self.registration.active) await self.skipWaiting();
      console.info("MacroTrack isolated offline shell staged",staged.version);
    } catch(error) {
      await caches.delete(CACHE_NAME).catch(()=>{});
      console.error("MacroTrack isolated offline install failed",error);
      throw error;
    }
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith("macrotrack-isolated-shell-")&&key!==CACHE_NAME).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("message",event=>{
  const data=event.data||{},port=event.ports&&event.ports[0];
  if(data.type==="MACROTRACK_GET_STAGED_RELEASE_INFO"){
    event.waitUntil((async()=>{try{const info=await verifyStagedCache();if(port)port.postMessage(info)}catch(error){if(port)port.postMessage({ok:false,error:error?.message||"Offline app verification failed."})}})());
  } else if(data.type==="MACROTRACK_ACTIVATE_STAGED_RELEASE"){
    event.waitUntil((async()=>{try{if(data.version!==BUILD_VERSION)throw new Error("The activation request refers to a different app version.");await verifyStagedCache();await self.skipWaiting();if(port)port.postMessage({ok:true,version:BUILD_VERSION})}catch(error){if(port)port.postMessage({ok:false,error:error?.message||"Offline app activation failed."})}})());
  }
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  const target=new URL(event.notification.data?.url||"./?checkin=1",self.registration.scope).href;
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const client=windows.find(item=>new URL(item.url).origin===self.location.origin);
    if(client){try{await client.focus()}catch{};client.postMessage({type:"MACROTRACK_OPEN_CHECKIN"});return}
    if(self.clients.openWindow)await self.clients.openWindow(target);
  })());
});
self.addEventListener("fetch",event=>{
  const request=event.request;if(request.method!=="GET")return;
  const url=new URL(request.url);if(url.origin!==self.location.origin)return;
  if(url.href===VERSION_URL || (url.pathname.endsWith("/version.json"))){
    event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);try{const response=await fetch(request);if(response&&response.ok)await cache.put(VERSION_URL,response.clone());return response}catch{return (await cache.match(VERSION_URL))||new Response("Offline",{status:503})}})());return;
  }
  if(request.mode==="navigate"){
    event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);return (await cache.match(INDEX_URL))||(await cache.match(ROOT_URL))||fetch(request)})());return;
  }
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE_NAME),cached=await cache.match(request,{ignoreSearch:true});
    if(cached)return cached;
    try{const response=await fetch(request);if(response&&response.ok)await cache.put(request,response.clone());return response}catch{return new Response("This resource is not available offline.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}})}
  })());
});
