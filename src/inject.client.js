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
  var INITIAL = window.__lpT;
  try { delete window.__lpT; } catch (e) {}

  // ---- URLのトークン化（src/urlcodec.js と同じ処理）----
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  var KEY = 'LiteProxy';
  function checksum(s) {
    var h = 7;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return B64.charAt(h & 63);
  }
  function xor(s) {
    var o = '';
    for (var i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ (KEY.charCodeAt(i % KEY.length) & 31));
    return o;
  }
  function obf(s) {
    var t = btoa(xor(s)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return t + checksum(t);
  }
  function deobf(t) {
    if (!t || t.length < 2 || /[^A-Za-z0-9_-]/.test(t)) return null;
    var body = t.slice(0, -1);
    if (checksum(body) !== t.slice(-1)) return null;
    var bin;
    try { bin = atob(body.replace(/-/g, '+').replace(/_/g, '/')); } catch (e) { return null; }
    var s = xor(bin);
    return /[^\x20-\x7e]/.test(s) ? null : s;
  }
  function originOf(x) { return x.protocol + '//' + x.host; }
  function decodeOrigin(t) {
    var o = deobf(t);
    return o && /^(https?|wss?):\/\/[^\/?#\s]+$/i.test(o) ? o : null;
  }
  function encodeTarget(x) { return obf(originOf(x)) + '/' + obf(x.pathname + x.search); }

  // プロキシのURL → 元のURL（rel=true なら、相対URLが混ざった形も今のページを基準に解決する）
  function unwrap(u, rel) {
    var x;
    try { x = new URL(u, location.href); } catch (e) { return null; }
    if (x.origin !== ORIGIN) return null;
    var m = x.pathname.match(/^\/[ps]\/(.*)$/);
    if (!m) return null;
    var rest = m[1], i = rest.indexOf('/');
    var first = i < 0 ? rest : rest.slice(0, i), tail = i < 0 ? '' : rest.slice(i + 1);
    var o = decodeOrigin(first);
    try {
      if (o) {
        var pq = tail && tail.indexOf('/') < 0 ? deobf(tail) : null;
        if (pq && pq.charAt(0) === '/') {
          var t = new URL(o + pq);
          if (x.search) t.search = x.search;
          return t.href + x.hash;
        }
        if (!tail) return new URL(o + '/' + x.search).href + x.hash;
        if (!rel) return null;
        var tb = targetBase();
        var base = tb && originOf(new URL(tb)) === o ? tb : o + '/';
        return new URL(tail + x.search, base).href + x.hash;
      }
      var plain = rest.replace(/^(https?|wss?):\/*/i, function (_, s) { return s.toLowerCase() + '://'; });
      if (/^(https?|wss?):\/\//.test(plain)) return new URL(plain + x.search).href + x.hash;
      if (!rel || !targetBase()) return null;
      return new URL(rest + x.search, targetBase()).href + x.hash;
    } catch (e) { return null; }
  }
  function targetBase() { return unwrap(document.baseURI, false) || unwrap(location.href, false) || INITIAL; }

  // 任意のURL → 元サイト上の絶対URL
  function toAbs(u) {
    if (u == null) return null;
    var s = (u instanceof URL ? u.href : String(u)).trim();
    if (!s || s.charAt(0) === '#' || SKIP.test(s)) return null;
    var x;
    try { x = new URL(s, document.baseURI); } catch (e) { return null; }
    try {
      if (x.origin === ORIGIN) {
        if (/^\/[ps]\//.test(x.pathname)) {
          var t = unwrap(x.href, true);
          return t ? { abs: new URL(t), proxied: x.href } : null;
        }
        // プロキシ自身のドメインを指している（ルート相対など）→ 元サイトのドメインに付け替え
        var tb = targetBase();
        if (!tb) return null;
        return { abs: new URL(x.pathname + x.search + x.hash, new URL(tb).origin) };
      }
    } catch (e) { return null; }
    return { abs: x };
  }
  // 任意のURL → プロキシ経由のURL（すでに同じ形なら元の文字列をそのまま返す）
  function wrap(u) {
    var r = toAbs(u);
    if (!r) return u;
    var x = r.abs;
    if (x.protocol !== 'http:' && x.protocol !== 'https:') return u;
    var out = ORIGIN + PFX + encodeTarget(x) + x.hash;
    return out === r.proxied ? u : out;
  }
  function wrapWs(u) {
    var x;
    try { x = new URL(String(u), targetBase()); } catch (e) { return u; }
    if (x.origin === ORIGIN) return u;
    if (x.protocol === 'http:') x.protocol = 'ws:';
    if (x.protocol === 'https:') x.protocol = 'wss:';
    return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + PFX + encodeTarget(x);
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
        var path;
        try { path = PFX + obf(originOf(new URL(targetBase()))) + '/'; } catch (e) { return; }
        v = String(v)
          .replace(/^\s*__Host-/i, '__PxH-')
          .replace(/;\s*(domain|path)=[^;]*/ig, '') + '; path=' + path;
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
