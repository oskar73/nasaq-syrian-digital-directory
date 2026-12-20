/* الدليل الرقمي السوري 2026 — عامل خدمة (Service Worker)
   الاستراتيجية: الشبكة أولاً دائماً (Network-First) لكل طلب، حتى لا يُعرض
   محتوى قديم أبداً ما دام الاتصال متاحاً. الذاكرة المؤقتة نسخة احتياطية
   للعمل دون اتصال فقط، وتُستبدل بكل استجابة جديدة من الشبكة.
   لا تتبّع ولا تحليلات ولا طلبات خارجية: تُعالج طلبات نفس النطاق فقط.
   ملاحظة الاستضافة: يُسجَّل هذا العامل من الصفحة بنطاق يغطي الدليل كاملاً
   حيث يسمح الخادم بذلك (Service-Worker-Allowed)؛ وإن لم يسمح، يبقى غير
   مفعّل دون أي أثر على عمل الموقع أو على التثبيت من المتصفح. */
"use strict";

var CACHE = "sdd-pwa-v4";

self.addEventListener("install", function (event) {
  /* هيكل التطبيق الأساسي فقط، ليفتح الدليل دون اتصال بعد أول زيارة.
     كل ملف على حدة حتى لا يفشل التثبيت كله إن غاب أحدها. */
  var base = self.registration.scope;
  var shell = [
    base,
    base + "assets/manifest.json",
    base + "assets/icon-192.png",
    base + "assets/icon-512.png",
    base + "assets/alan-sans-medium.woff2",
    base + "assets/alan-sans-bold.woff2",
    base + "assets/alan-sans-extrabold.woff2"
  ];
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(shell.map(function (url) {
        return cache.add(new Request(url, { cache: "reload" })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; /* الروابط الخارجية تمر كما هي */

  event.respondWith(
    /* الشبكة أولاً مع إعادة تحقق، فلا يصل الزائر محتوى قديم متى وُجد اتصال */
    fetch(req, { cache: "no-cache" }).then(function (res) {
      if (res && res.ok && res.type === "basic") {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) {
          cache.put(req, copy).catch(function () {});
        }).catch(function () {});
      }
      return res;
    }).catch(function () {
      /* دون اتصال فقط: آخر نسخة محفوظة، أو هيكل التطبيق للتنقلات */
      return caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        if (req.mode === "navigate") return caches.match(self.registration.scope);
        return Response.error();
      });
    })
  );
});
