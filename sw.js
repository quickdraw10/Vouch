// Vouch service worker: keeps things you've already downloaded on the phone,
// so opening the app again, or going back to a map area or photo, uses little or no mobile data.
// It never stores your reviews, friends or sign-in: those always come fresh from the database.
var SHELL = 'vouch-shell-v1';
var LIBS = 'vouch-libs-v1';
var TILES = 'vouch-tiles-v1';
var PHOTOS = 'vouch-photos-v1';
var MAX_TILES = 3000;     // roughly 40-60 MB of map
var MAX_PHOTOS = 400;     // mostly small copies
var TILE_DAYS = 7;        // OpenStreetMap asks for map squares to be refreshed at least weekly

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  var keep = [SHELL, LIBS, TILES, PHOTOS];
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('vouch-') === 0 && keep.indexOf(k) < 0; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

var trimming = {};
function trim(name, max) {
  if (trimming[name]) return;
  trimming[name] = true;
  caches.open(name).then(function (c) {
    return c.keys().then(function (ks) {
      var extra = ks.length - max;
      if (extra <= 0) return;
      // Oldest first: drop a little more than needed so this doesn't run on every save.
      return Promise.all(ks.slice(0, extra + Math.round(max / 10)).map(function (k) { return c.delete(k); }));
    });
  }).catch(function () {}).then(function () { trimming[name] = false; });
}

// Fetch with CORS so the copy we keep is readable and small (no-cors copies are padded to megabytes).
function fetchCors(url) { return fetch(url, { mode: 'cors', credentials: 'omit' }); }

function stamped(res) {
  return res.blob().then(function (b) {
    var h = new Headers(); h.set('content-type', res.headers.get('content-type') || 'image/png'); h.set('x-saved', String(Date.now()));
    return new Response(b, { status: 200, headers: h });
  });
}

function cacheFirst(req, name, max, maxAgeDays) {
  var url = req.url;
  return caches.open(name).then(function (c) {
    return c.match(url).then(function (hit) {
      var fresh = hit && (!maxAgeDays || Date.now() - Number(hit.headers.get('x-saved') || 0) < maxAgeDays * 864e5);
      if (hit && fresh) return hit;
      return fetchCors(url).then(function (res) {
        if (!res.ok) return hit || res;
        return stamped(res).then(function (copy) {
          c.put(url, copy.clone()).then(function () { if (max) trim(name, max); }).catch(function () {});
          return copy;
        });
      }).catch(function () {
        // Offline, or the server won't do CORS: use the old copy if we have one, else load it the normal way.
        return hit || fetch(req);
      });
    });
  });
}

// The app itself: try the network (cheap: the browser only re-downloads if it changed), fall back to the saved copy offline.
function networkFirst(req) {
  return fetch(req).then(function (res) {
    if (res.ok) { var copy = res.clone(); caches.open(SHELL).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      if (req.mode !== 'navigate') return Response.error();
      return caches.match(new URL('./', self.location).href, { ignoreSearch: true }).then(function (h2) { return h2 || Response.error(); });
    });
  });
}

// Fixed-version libraries and fonts never change, so keep them.
function keepForever(req) {
  return caches.open(LIBS).then(function (c) {
    return c.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; });
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var u = new URL(req.url);
  if (u.hostname === 'tile.openstreetmap.org') return e.respondWith(cacheFirst(req, TILES, MAX_TILES, TILE_DAYS));
  if (/\/storage\/v1\/object\/public\/photos\//.test(u.pathname)) return e.respondWith(cacheFirst(req, PHOTOS, MAX_PHOTOS, 0));
  if (u.hostname === 'unpkg.com' || u.hostname === 'cdn.jsdelivr.net' || u.hostname === 'fonts.gstatic.com' || u.hostname === 'fonts.googleapis.com') return e.respondWith(keepForever(req));
  if (u.origin === self.location.origin && req.mode === 'navigate') return e.respondWith(networkFirst(req));
  if (u.origin === self.location.origin && /\.(js|css|png|webmanifest)$/.test(u.pathname) && !/sw\.js$/.test(u.pathname)) return e.respondWith(networkFirst(req));
  // Everything else (your data, searches, sign-in) goes straight to the network, untouched.
});
