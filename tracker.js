/* Madbouly visitor tracker. Loaded last on index.html. Never throws, never blocks the store. */
(function () {
  try {
    var URL_ = (window.APP_CONFIG && window.APP_CONFIG.scriptUrl) || '';
    if (!URL_) return;
    var ls = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
               set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
    var rid = function () { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); };
    var vid = ls.get('mb_vid'); if (!vid) { vid = rid(); ls.set('mb_vid', vid); }
    var sid = rid();
    var t0 = Date.now();
    var enteredAt = null;
    var queue = [];
    var seenProducts = {};
    var device = /Mobi|Android|iPhone/i.test(navigator.userAgent || '') ? 'mobile' : 'desktop';
    var cartLen = function () { try { return typeof cart !== 'undefined' ? cart.length : 0; } catch (e) { return 0; } };
    var secs = function () { return Math.round((Date.now() - t0) / 1000); };

    function track(ev, pid, pname, val) {
      queue.push({ t: new Date().toISOString(), v: vid, s: sid, e: ev, p: pid || '', n: pname || '', x: (val === undefined ? '' : val), d: device });
      if (queue.length >= 12) flush(false);
    }
    function flush(useBeacon) {
      if (!queue.length) return;
      var body = JSON.stringify({ type: 'track', events: queue.splice(0, queue.length) });
      try {
        if (useBeacon && navigator.sendBeacon) {
          navigator.sendBeacon(URL_, new Blob([body], { type: 'text/plain;charset=utf-8' }));
          return;
        }
        window.__mbRealFetch(URL_, { method: 'POST', mode: 'no-cors', keepalive: true,
          headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body }).catch(function () {});
      } catch (e) {}
    }

    // keep the original fetch so tracker calls are not mistaken for orders
    window.__mbRealFetch = window.fetch.bind(window);
    var origFetch = window.fetch.bind(window);
    window.fetch = function (u, o) {
      try {
        if (o && o.method === 'POST' && typeof o.body === 'string' && o.body.indexOf('"type":"order"') > -1) {
          var d = JSON.parse(o.body);
          if (d && d.type === 'order') track('purchase', '', d.orderCode || '', d.total || 0);
        }
      } catch (e) {}
      return origFetch(u, o);
    };

    track('visit', '', '', 0);

    // site entered = loading screen gone
    var oh = window.hideSplashScreen;
    if (typeof oh === 'function') {
      window.hideSplashScreen = function () {
        var r = oh.apply(this, arguments);
        if (enteredAt === null) { enteredAt = secs(); track('entered', '', '', enteredAt); }
        return r;
      };
    }
    var oc = window.toggleCartModal;
    if (typeof oc === 'function') {
      window.toggleCartModal = function () {
        var r = oc.apply(this, arguments);
        var m = document.getElementById('cartModal');
        if (m && !m.classList.contains('hidden')) track('cart_open', '', '', cartLen());
        return r;
      };
    }
    var oa = window.addToCart;
    if (typeof oa === 'function') {
      window.addToCart = function (id) {
        var name = '';
        try { var p = (typeof allProducts !== 'undefined' ? allProducts : []).find(function (x) { return String(x.id) === String(id); }); name = p ? p.name : ''; } catch (e) {}
        track('add_to_cart', id, name, '');
        return oa.apply(this, arguments);
      };
    }
    var ock = window.checkoutWhatsApp;
    if (typeof ock === 'function') {
      window.checkoutWhatsApp = function () {
        track('checkout_click', '', '', cartLen());
        return ock.apply(this, arguments);
      };
    }
    var wb = document.getElementById('floatingWhatsappBtn');
    if (wb) wb.addEventListener('click', function () { track('whatsapp_click', '', '', ''); }, true);

    // product viewed = card at least half visible
    var io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var el = en.target, pid = el.getAttribute('data-mb-pid');
          if (pid && !seenProducts[pid]) {
            seenProducts[pid] = 1;
            var h = el.querySelector('h4');
            track('product_view', pid, h ? h.textContent.trim() : '', '');
          }
          io.unobserve(el);
        });
      }, { threshold: 0.5 });
      var scan = function () {
        var btns = document.querySelectorAll('#productsGrid button[onclick^="addToCart"]');
        btns.forEach(function (b) {
          var m = /addToCart\('([^']*)'\)/.exec(b.getAttribute('onclick') || '');
          var card = b.parentElement && b.parentElement.parentElement;
          if (m && card && !card.getAttribute('data-mb-pid')) { card.setAttribute('data-mb-pid', m[1]); io.observe(card); }
        });
      };
      var grid = document.getElementById('productsGrid');
      if (grid) { new MutationObserver(scan).observe(grid, { childList: true }); scan(); }
    }

    // time on site: ping every 15s while the tab is visible
    setInterval(function () {
      if (document.visibilityState === 'visible') { track('ping', '', '', secs()); flush(false); }
    }, 15000);
    setInterval(function () { flush(false); }, 5000);
    var leave = function () { track('leave', '', '', secs()); flush(true); };
    window.addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') { track('ping', '', '', secs()); flush(true); } });
  } catch (e) {}
})();
