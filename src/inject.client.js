// ブラウザ側で動く小さなパッチスクリプト（標準モードのみ注入）
// JSで動的に作られるURL（fetch / XHR / img.src / pushState など）をプロキシ経由に書き換える。
// ※ wrangler.toml の [[rules]] でテキストとして読み込み、そのまま <script> に埋め込む。
(function () {
  if (window.__liteProxy) return;
  window.__liteProxy = true;

  var ORIGIN = location.origin;
  var MODE = (location.pathname.match(/^\/([ps])\//) || [, 'p'])[1];
  var PFX = '/' + MODE + '/';
  var SKIP = /^(data|blob|javascript|about|mailto|tel|sms|intent|chrome|chrome-extension|moz-extension|file):/i;

  function unwrap(u) {
    var x;
    try { x = new URL(u, location.href); } catch (e) { return null; }
    if (x.origin !== ORIGIN) return null;
    var m = x.pathname.match(/^\/[ps]\/(.*)$/);
    if (!m) return null;
    return m[1].replace(/^(https?|wss?):\/+/i, function (_, s) { return s.toLowerCase() + '://'; }) + x.search + x.hash;
  }
  var INITIAL = unwrap(location.href);
  function targetBase() { return unwrap(document.baseURI) || unwrap(location.href) || INITIAL; }

  // 任意のURL → プロキシ経由URL
  function toAbs(u) {
    if (u == null) return null;
    var s = (u instanceof URL ? u.href : String(u)).trim();
    if (!s || s.charAt(0) === '#' || SKIP.test(s)) return null;
    var x;
    try { x = new URL(s, document.baseURI); } catch (e) { return null; }
    if (x.origin === ORIGIN) {
      if (/^\/[ps]\//.test(x.pathname)) return 'proxied';
      // プロキシ自身のドメインを指している（ルート相対など）→ 元サイトのドメインに付け替え
      var tb = targetBase();
      if (!tb) return null;
      try { x = new URL(x.pathname + x.search + x.hash, new URL(tb).origin); } catch (e) { return null; }
    }
    return x;
  }
  function wrap(u) {
    var x = toAbs(u);
    if (!x || x === 'proxied') return u;
    if (x.protocol === 'http:' || x.protocol === 'https:') return ORIGIN + PFX + x.href;
    return u;
  }
  function wrapWs(u) {
    var s = String(u);
    var x;
    try { x = new URL(s, targetBase()); } catch (e) { return u; }
    if (x.origin === ORIGIN) return u;
    if (x.protocol === 'http:') x.protocol = 'ws:';
    if (x.protocol === 'https:') x.protocol = 'wss:';
    return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + PFX + x.href;
  }
  function wrapSrcset(v) {
    v = String(v);
    var out = [], i = 0, n = v.length;
    while (i < n) {
      while (i < n && /[\s,]/.test(v[i])) i++;
      if (i >= n) break;
      var s = i;
      while (i < n && !/\s/.test(v[i])) i++;
      var url = v.slice(s, i), desc = '';
      if (/,$/.test(url)) url = url.replace(/,+$/, '');
      else { var d = i; while (i < n && v[i] !== ',') i++; desc = v.slice(d, i).trim(); }
      out.push(wrap(url) + (desc ? ' ' + desc : ''));
    }
    return out.join(', ');
  }

  // ---- ネットワーク系 ----
  var oFetch = window.fetch;
  if (oFetch) {
    window.fetch = function (input, init) {
      try {
        if (typeof Request !== 'undefined' && input instanceof Request) {
          var w = wrap(input.url);
          if (w !== input.url) input = new Request(w, input);
        } else {
          input = wrap(input);
        }
      } catch (e) {}
      return oFetch.call(this, input, init);
    };
  }
  var oOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (m, u) {
    var a = Array.prototype.slice.call(arguments);
    a[1] = wrap(u);
    return oOpen.apply(this, a);
  };
  var oWinOpen = window.open;
  window.open = function (u) {
    var a = Array.prototype.slice.call(arguments);
    if (u) a[0] = wrap(u);
    return oWinOpen.apply(this, a);
  };
  // トラッキング用のビーコンは捨てる
  if (navigator.sendBeacon) navigator.sendBeacon = function () { return true; };
  // Service Worker はプロキシと相性が悪いので無効化
  try {
    if (navigator.serviceWorker) {
      navigator.serviceWorker.register = function () { return Promise.reject(new Error('Service Worker is disabled by proxy')); };
    }
  } catch (e) {}

  function patchCtor(name, fn) {
    var O = window[name];
    if (!O) return;
    try {
      var P = function (u, opt) {
        return arguments.length > 1 ? new O(fn(u), opt) : new O(fn(u));
      };
      P.prototype = O.prototype;
      Object.setPrototypeOf(P, O);
      window[name] = P;
    } catch (e) {}
  }
  patchCtor('WebSocket', wrapWs);
  patchCtor('EventSource', wrap);
  patchCtor('Worker', wrap);
  patchCtor('SharedWorker', wrap);

  ['pushState', 'replaceState'].forEach(function (k) {
    var o = history[k];
    history[k] = function (st, t, u) {
      if (u != null) u = wrap(u);
      return o.call(this, st, t, u);
    };
  });

  // ---- 要素のプロパティ / 属性 ----
  function patchProp(Ctor, prop, fn) {
    var C = window[Ctor];
    if (!C) return;
    var d = Object.getOwnPropertyDescriptor(C.prototype, prop);
    if (!d || !d.set) return;
    Object.defineProperty(C.prototype, prop, {
      configurable: true, enumerable: d.enumerable, get: d.get,
      set: function (v) { d.set.call(this, fn(v)); }
    });
  }
  ['HTMLAnchorElement', 'HTMLAreaElement', 'HTMLLinkElement', 'HTMLBaseElement'].forEach(function (c) { patchProp(c, 'href', wrap); });
  ['HTMLImageElement', 'HTMLScriptElement', 'HTMLIFrameElement', 'HTMLEmbedElement', 'HTMLSourceElement',
    'HTMLMediaElement', 'HTMLInputElement', 'HTMLTrackElement', 'HTMLFrameElement'].forEach(function (c) { patchProp(c, 'src', wrap); });
  ['HTMLImageElement', 'HTMLSourceElement'].forEach(function (c) { patchProp(c, 'srcset', wrapSrcset); });
  patchProp('HTMLFormElement', 'action', wrap);
  patchProp('HTMLButtonElement', 'formAction', wrap);
  patchProp('HTMLInputElement', 'formAction', wrap);
  patchProp('HTMLVideoElement', 'poster', wrap);
  patchProp('HTMLObjectElement', 'data', wrap);

  var URL_ATTRS = { href: wrap, src: wrap, action: wrap, formaction: wrap, poster: wrap, srcset: wrapSrcset, imagesrcset: wrapSrcset };
  var oSetAttr = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (n, v) {
    var l = String(n).toLowerCase();
    if (l === 'integrity') return;
    var f = URL_ATTRS[l];
    if (f) v = f(v);
    else if (l === 'data' && this.tagName === 'OBJECT') v = wrap(v);
    return oSetAttr.call(this, n, v);
  };

  // innerHTML などで後から追加された要素も書き換える
  var SEL = '[href],[src],[srcset],[action],[poster],[formaction]';
  var ATTR_LIST = ['href', 'src', 'srcset', 'action', 'poster', 'formaction'];
  function fixEl(el) {
    for (var i = 0; i < ATTR_LIST.length; i++) {
      var a = ATTR_LIST[i];
      var v = el.getAttribute(a);
      if (v == null) continue;
      var w = URL_ATTRS[a](v);
      if (w !== v) oSetAttr.call(el, a, w);
    }
    if (el.hasAttribute('integrity')) el.removeAttribute('integrity');
  }
  function fix(node) {
    if (node.nodeType !== 1) return;
    if (node.hasAttribute) fixEl(node);
    if (node.firstElementChild && node.querySelectorAll) {
      var list = node.querySelectorAll(SEL);
      for (var i = 0; i < list.length; i++) fixEl(list[i]);
    }
  }
  try {
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var add = ms[i].addedNodes;
        for (var j = 0; j < add.length; j++) fix(add[j]);
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}

  // ---- Cookie：サイトごとにパスで分離 ----
  try {
    var cd = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
    Object.defineProperty(document, 'cookie', {
      configurable: true,
      get: function () { return cd.get.call(document); },
      set: function (v) {
        var origin;
        try { origin = new URL(targetBase()).origin; } catch (e) { return; }
        v = String(v)
          .replace(/^\s*__Host-/i, '__PxH-')
          .replace(/;\s*domain=[^;]*/ig, '')
          .replace(/;\s*path=([^;]*)/i, function (_, p) {
            p = p.trim();
            if (p.charAt(0) !== '/') p = '/';
            return '; path=' + PFX + origin + p;
          });
        cd.set.call(document, v);
      }
    });
  } catch (e) {}

  // ---- postMessage：送信先originの指定を緩める（全部プロキシと同一オリジンになるため）----
  try {
    var oPM = window.postMessage;
    window.postMessage = function (msg, target, transfer) {
      if (typeof target === 'string' && target !== '*' && target !== '/') target = '*';
      else if (target && typeof target === 'object' && target.targetOrigin && target.targetOrigin !== '/') target.targetOrigin = '*';
      return transfer === undefined ? oPM.call(window, msg, target) : oPM.call(window, msg, target, transfer);
    };
  } catch (e) {}
})();
