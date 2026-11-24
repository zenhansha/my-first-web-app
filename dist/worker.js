// Lite Proxy — 1ファイル版（自動生成）。Cloudflare Workers のエディタにそのまま貼り付けてOK


// src/inject.client.js
var inject_client_default = "// \u30D6\u30E9\u30A6\u30B6\u5074\u3067\u52D5\u304F\u5C0F\u3055\u306A\u30D1\u30C3\u30C1\u30B9\u30AF\u30EA\u30D7\u30C8\uFF08\u6A19\u6E96\u30E2\u30FC\u30C9\u306E\u307F\u6CE8\u5165\uFF09\n// JS\u3067\u52D5\u7684\u306B\u4F5C\u3089\u308C\u308BURL\uFF08fetch / XHR / img.src / pushState \u306A\u3069\uFF09\u3092\u30D7\u30ED\u30AD\u30B7\u7D4C\u7531\u306B\u66F8\u304D\u63DB\u3048\u308B\u3002\n// \u203B wrangler.toml \u306E [[rules]] \u3067\u30C6\u30AD\u30B9\u30C8\u3068\u3057\u3066\u8AAD\u307F\u8FBC\u307F\u3001\u305D\u306E\u307E\u307E <script> \u306B\u57CB\u3081\u8FBC\u3080\u3002\n(function () {\n  if (window.__liteProxy) return;\n  window.__liteProxy = true;\n\n  var ORIGIN = location.origin;\n  var MODE = (location.pathname.match(/^\\/([ps])\\//) || [, 'p'])[1];\n  var PFX = '/' + MODE + '/';\n  var SKIP = /^(data|blob|javascript|about|mailto|tel|sms|intent|chrome|chrome-extension|moz-extension|file):/i;\n  var INITIAL = window.__lpT;\n  try { delete window.__lpT; } catch (e) {}\n\n  // ---- URL\u306E\u30C8\u30FC\u30AF\u30F3\u5316\uFF08src/urlcodec.js \u3068\u540C\u3058\u51E6\u7406\uFF09----\n  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';\n  var KEY = 'LiteProxy';\n  function checksum(s) {\n    var h = 7;\n    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;\n    return B64.charAt(h & 63);\n  }\n  function xor(s) {\n    var o = '';\n    for (var i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ (KEY.charCodeAt(i % KEY.length) & 31));\n    return o;\n  }\n  function obf(s) {\n    var t = btoa(xor(s)).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');\n    return t + checksum(t);\n  }\n  function deobf(t) {\n    if (!t || t.length < 2 || /[^A-Za-z0-9_-]/.test(t)) return null;\n    var body = t.slice(0, -1);\n    if (checksum(body) !== t.slice(-1)) return null;\n    var bin;\n    try { bin = atob(body.replace(/-/g, '+').replace(/_/g, '/')); } catch (e) { return null; }\n    var s = xor(bin);\n    return /[^\\x20-\\x7e]/.test(s) ? null : s;\n  }\n  function originOf(x) { return x.protocol + '//' + x.host; }\n  function decodeOrigin(t) {\n    var o = deobf(t);\n    return o && /^(https?|wss?):\\/\\/[^\\/?#\\s]+$/i.test(o) ? o : null;\n  }\n  function encodeTarget(x) { return obf(originOf(x)) + '/' + obf(x.pathname + x.search); }\n\n  // \u30D7\u30ED\u30AD\u30B7\u306EURL \u2192 \u5143\u306EURL\uFF08rel=true \u306A\u3089\u3001\u76F8\u5BFEURL\u304C\u6DF7\u3056\u3063\u305F\u5F62\u3082\u4ECA\u306E\u30DA\u30FC\u30B8\u3092\u57FA\u6E96\u306B\u89E3\u6C7A\u3059\u308B\uFF09\n  function unwrap(u, rel) {\n    var x;\n    try { x = new URL(u, location.href); } catch (e) { return null; }\n    if (x.origin !== ORIGIN) return null;\n    var m = x.pathname.match(/^\\/[ps]\\/(.*)$/);\n    if (!m) return null;\n    var rest = m[1], i = rest.indexOf('/');\n    var first = i < 0 ? rest : rest.slice(0, i), tail = i < 0 ? '' : rest.slice(i + 1);\n    var o = decodeOrigin(first);\n    try {\n      if (o) {\n        var pq = tail && tail.indexOf('/') < 0 ? deobf(tail) : null;\n        if (pq && pq.charAt(0) === '/') {\n          var t = new URL(o + pq);\n          if (x.search) t.search = x.search;\n          return t.href + x.hash;\n        }\n        if (!tail) return new URL(o + '/' + x.search).href + x.hash;\n        if (!rel) return null;\n        var tb = targetBase();\n        var base = tb && originOf(new URL(tb)) === o ? tb : o + '/';\n        return new URL(tail + x.search, base).href + x.hash;\n      }\n      var plain = rest.replace(/^(https?|wss?):\\/*/i, function (_, s) { return s.toLowerCase() + '://'; });\n      if (/^(https?|wss?):\\/\\//.test(plain)) return new URL(plain + x.search).href + x.hash;\n      if (!rel || !targetBase()) return null;\n      return new URL(rest + x.search, targetBase()).href + x.hash;\n    } catch (e) { return null; }\n  }\n  function targetBase() { return unwrap(document.baseURI, false) || unwrap(location.href, false) || INITIAL; }\n\n  // \u4EFB\u610F\u306EURL \u2192 \u5143\u30B5\u30A4\u30C8\u4E0A\u306E\u7D76\u5BFEURL\n  function toAbs(u) {\n    if (u == null) return null;\n    var s = (u instanceof URL ? u.href : String(u)).trim();\n    if (!s || s.charAt(0) === '#' || SKIP.test(s)) return null;\n    var x;\n    try { x = new URL(s, document.baseURI); } catch (e) { return null; }\n    try {\n      if (x.origin === ORIGIN) {\n        if (/^\\/[ps]\\//.test(x.pathname)) {\n          var t = unwrap(x.href, true);\n          return t ? { abs: new URL(t), proxied: x.href } : null;\n        }\n        // \u30D7\u30ED\u30AD\u30B7\u81EA\u8EAB\u306E\u30C9\u30E1\u30A4\u30F3\u3092\u6307\u3057\u3066\u3044\u308B\uFF08\u30EB\u30FC\u30C8\u76F8\u5BFE\u306A\u3069\uFF09\u2192 \u5143\u30B5\u30A4\u30C8\u306E\u30C9\u30E1\u30A4\u30F3\u306B\u4ED8\u3051\u66FF\u3048\n        var tb = targetBase();\n        if (!tb) return null;\n        return { abs: new URL(x.pathname + x.search + x.hash, new URL(tb).origin) };\n      }\n    } catch (e) { return null; }\n    return { abs: x };\n  }\n  // \u4EFB\u610F\u306EURL \u2192 \u30D7\u30ED\u30AD\u30B7\u7D4C\u7531\u306EURL\uFF08\u3059\u3067\u306B\u540C\u3058\u5F62\u306A\u3089\u5143\u306E\u6587\u5B57\u5217\u3092\u305D\u306E\u307E\u307E\u8FD4\u3059\uFF09\n  function wrap(u) {\n    var r = toAbs(u);\n    if (!r) return u;\n    var x = r.abs;\n    if (x.protocol !== 'http:' && x.protocol !== 'https:') return u;\n    var out = ORIGIN + PFX + encodeTarget(x) + x.hash;\n    return out === r.proxied ? u : out;\n  }\n  function wrapWs(u) {\n    var x;\n    try { x = new URL(String(u), targetBase()); } catch (e) { return u; }\n    if (x.origin === ORIGIN) return u;\n    if (x.protocol === 'http:') x.protocol = 'ws:';\n    if (x.protocol === 'https:') x.protocol = 'wss:';\n    return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + PFX + encodeTarget(x);\n  }\n  function wrapSrcset(v) {\n    v = String(v);\n    var out = [], i = 0, n = v.length;\n    while (i < n) {\n      while (i < n && /[\\s,]/.test(v[i])) i++;\n      if (i >= n) break;\n      var s = i;\n      while (i < n && !/\\s/.test(v[i])) i++;\n      var url = v.slice(s, i), desc = '';\n      if (/,$/.test(url)) url = url.replace(/,+$/, '');\n      else { var d = i; while (i < n && v[i] !== ',') i++; desc = v.slice(d, i).trim(); }\n      out.push(wrap(url) + (desc ? ' ' + desc : ''));\n    }\n    return out.join(', ');\n  }\n\n  // ---- \u30CD\u30C3\u30C8\u30EF\u30FC\u30AF\u7CFB ----\n  var oFetch = window.fetch;\n  if (oFetch) {\n    window.fetch = function (input, init) {\n      try {\n        if (typeof Request !== 'undefined' && input instanceof Request) {\n          var w = wrap(input.url);\n          if (w !== input.url) input = new Request(w, input);\n        } else {\n          input = wrap(input);\n        }\n      } catch (e) {}\n      return oFetch.call(this, input, init);\n    };\n  }\n  var oOpen = XMLHttpRequest.prototype.open;\n  XMLHttpRequest.prototype.open = function (m, u) {\n    var a = Array.prototype.slice.call(arguments);\n    a[1] = wrap(u);\n    return oOpen.apply(this, a);\n  };\n  var oWinOpen = window.open;\n  window.open = function (u) {\n    var a = Array.prototype.slice.call(arguments);\n    if (u) a[0] = wrap(u);\n    return oWinOpen.apply(this, a);\n  };\n  // \u30C8\u30E9\u30C3\u30AD\u30F3\u30B0\u7528\u306E\u30D3\u30FC\u30B3\u30F3\u306F\u6368\u3066\u308B\n  if (navigator.sendBeacon) navigator.sendBeacon = function () { return true; };\n  // Service Worker \u306F\u30D7\u30ED\u30AD\u30B7\u3068\u76F8\u6027\u304C\u60AA\u3044\u306E\u3067\u7121\u52B9\u5316\n  try {\n    if (navigator.serviceWorker) {\n      navigator.serviceWorker.register = function () { return Promise.reject(new Error('Service Worker is disabled by proxy')); };\n    }\n  } catch (e) {}\n\n  function patchCtor(name, fn) {\n    var O = window[name];\n    if (!O) return;\n    try {\n      var P = function (u, opt) {\n        return arguments.length > 1 ? new O(fn(u), opt) : new O(fn(u));\n      };\n      P.prototype = O.prototype;\n      Object.setPrototypeOf(P, O);\n      window[name] = P;\n    } catch (e) {}\n  }\n  patchCtor('WebSocket', wrapWs);\n  patchCtor('EventSource', wrap);\n  patchCtor('Worker', wrap);\n  patchCtor('SharedWorker', wrap);\n\n  ['pushState', 'replaceState'].forEach(function (k) {\n    var o = history[k];\n    history[k] = function (st, t, u) {\n      if (u != null) u = wrap(u);\n      return o.call(this, st, t, u);\n    };\n  });\n\n  // ---- \u8981\u7D20\u306E\u30D7\u30ED\u30D1\u30C6\u30A3 / \u5C5E\u6027 ----\n  function patchProp(Ctor, prop, fn) {\n    var C = window[Ctor];\n    if (!C) return;\n    var d = Object.getOwnPropertyDescriptor(C.prototype, prop);\n    if (!d || !d.set) return;\n    Object.defineProperty(C.prototype, prop, {\n      configurable: true, enumerable: d.enumerable, get: d.get,\n      set: function (v) { d.set.call(this, fn(v)); }\n    });\n  }\n  ['HTMLAnchorElement', 'HTMLAreaElement', 'HTMLLinkElement', 'HTMLBaseElement'].forEach(function (c) { patchProp(c, 'href', wrap); });\n  ['HTMLImageElement', 'HTMLScriptElement', 'HTMLIFrameElement', 'HTMLEmbedElement', 'HTMLSourceElement',\n    'HTMLMediaElement', 'HTMLInputElement', 'HTMLTrackElement', 'HTMLFrameElement'].forEach(function (c) { patchProp(c, 'src', wrap); });\n  ['HTMLImageElement', 'HTMLSourceElement'].forEach(function (c) { patchProp(c, 'srcset', wrapSrcset); });\n  patchProp('HTMLFormElement', 'action', wrap);\n  patchProp('HTMLButtonElement', 'formAction', wrap);\n  patchProp('HTMLInputElement', 'formAction', wrap);\n  patchProp('HTMLVideoElement', 'poster', wrap);\n  patchProp('HTMLObjectElement', 'data', wrap);\n\n  var URL_ATTRS = { href: wrap, src: wrap, action: wrap, formaction: wrap, poster: wrap, srcset: wrapSrcset, imagesrcset: wrapSrcset };\n  var oSetAttr = Element.prototype.setAttribute;\n  Element.prototype.setAttribute = function (n, v) {\n    var l = String(n).toLowerCase();\n    if (l === 'integrity') return;\n    var f = URL_ATTRS[l];\n    if (f) v = f(v);\n    else if (l === 'data' && this.tagName === 'OBJECT') v = wrap(v);\n    return oSetAttr.call(this, n, v);\n  };\n\n  // innerHTML \u306A\u3069\u3067\u5F8C\u304B\u3089\u8FFD\u52A0\u3055\u308C\u305F\u8981\u7D20\u3082\u66F8\u304D\u63DB\u3048\u308B\n  var SEL = '[href],[src],[srcset],[action],[poster],[formaction]';\n  var ATTR_LIST = ['href', 'src', 'srcset', 'action', 'poster', 'formaction'];\n  function fixEl(el) {\n    for (var i = 0; i < ATTR_LIST.length; i++) {\n      var a = ATTR_LIST[i];\n      var v = el.getAttribute(a);\n      if (v == null) continue;\n      var w = URL_ATTRS[a](v);\n      if (w !== v) oSetAttr.call(el, a, w);\n    }\n    if (el.hasAttribute('integrity')) el.removeAttribute('integrity');\n  }\n  function fix(node) {\n    if (node.nodeType !== 1) return;\n    if (node.hasAttribute) fixEl(node);\n    if (node.firstElementChild && node.querySelectorAll) {\n      var list = node.querySelectorAll(SEL);\n      for (var i = 0; i < list.length; i++) fixEl(list[i]);\n    }\n  }\n  try {\n    new MutationObserver(function (ms) {\n      for (var i = 0; i < ms.length; i++) {\n        var add = ms[i].addedNodes;\n        for (var j = 0; j < add.length; j++) fix(add[j]);\n      }\n    }).observe(document.documentElement, { childList: true, subtree: true });\n  } catch (e) {}\n\n  // ---- Cookie\uFF1A\u30B5\u30A4\u30C8\u3054\u3068\u306B\u30D1\u30B9\u3067\u5206\u96E2 ----\n  try {\n    var cd = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');\n    Object.defineProperty(document, 'cookie', {\n      configurable: true,\n      get: function () { return cd.get.call(document); },\n      set: function (v) {\n        var path;\n        try { path = PFX + obf(originOf(new URL(targetBase()))) + '/'; } catch (e) { return; }\n        v = String(v)\n          .replace(/^\\s*__Host-/i, '__PxH-')\n          .replace(/;\\s*(domain|path)=[^;]*/ig, '') + '; path=' + path;\n        cd.set.call(document, v);\n      }\n    });\n  } catch (e) {}\n\n  // ---- postMessage\uFF1A\u9001\u4FE1\u5148origin\u306E\u6307\u5B9A\u3092\u7DE9\u3081\u308B\uFF08\u5168\u90E8\u30D7\u30ED\u30AD\u30B7\u3068\u540C\u4E00\u30AA\u30EA\u30B8\u30F3\u306B\u306A\u308B\u305F\u3081\uFF09----\n  try {\n    var oPM = window.postMessage;\n    window.postMessage = function (msg, target, transfer) {\n      if (typeof target === 'string' && target !== '*' && target !== '/') target = '*';\n      else if (target && typeof target === 'object' && target.targetOrigin && target.targetOrigin !== '/') target.targetOrigin = '*';\n      return transfer === undefined ? oPM.call(window, msg, target) : oPM.call(window, msg, target, transfer);\n    };\n  } catch (e) {}\n})();\n";

// src/pages.js
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
var BASE_CSS = `
:root{--bg:#f6f7fb;--card:#fff;--text:#1d2433;--sub:#5b6478;--line:#dde1ea;--accent:#5b5bf0;--accent2:#8a5cf6}
@media (prefers-color-scheme:dark){:root{--bg:#0f1220;--card:#181c2e;--text:#e8eaf3;--sub:#9aa2b8;--line:#2a3048;--accent:#7b7bff;--accent2:#a37bff}}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:var(--bg);color:var(--text);font:16px/1.7 system-ui,-apple-system,"Segoe UI","Hiragino Sans","Yu Gothic UI",Meiryo,sans-serif;display:flex;flex-direction:column;align-items:center}
main{width:100%;max-width:680px;padding:56px 16px 32px}
h1{font-size:clamp(28px,6vw,40px);margin:0 0 4px;letter-spacing:.02em}
h1 span{background:linear-gradient(90deg,var(--accent),var(--accent2));-webkit-background-clip:text;background-clip:text;color:transparent}
.lead{color:var(--sub);margin:0 0 28px}
.card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:20px;box-shadow:0 6px 24px rgba(20,24,60,.06)}
.go{display:flex;gap:8px}
input[type=text],input[type=password]{flex:1;min-width:0;font:inherit;padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--text);outline:none}
input:focus{border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 25%,transparent)}
button{font:inherit;font-weight:600;padding:12px 18px;border:0;border-radius:12px;color:#fff;background:linear-gradient(90deg,var(--accent),var(--accent2));cursor:pointer;white-space:nowrap}
.modes{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:14px;font-size:14px;color:var(--sub)}
.modes label{cursor:pointer}
ul{padding-left:1.2em;color:var(--sub);font-size:14px}
footer{color:var(--sub);font-size:12px;padding:16px;text-align:center}
a{color:var(--accent)}
`;
function layout(title, body) {
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="no-referrer">
<title>${esc(title)}</title><style>${BASE_CSS}</style></head><body>${body}
<footer>Lite Proxy \u2014 Cloudflare Workers \u3067\u52D5\u304F\u30EA\u30F3\u30AF\u66F8\u304D\u63DB\u3048\u578B\u30D7\u30ED\u30AD\u30B7</footer></body></html>`;
}
function homePage({ error } = {}) {
  return layout("Lite Proxy", `<main>
<h1>\u{1F576} <span>Lite Proxy</span></h1>
<p class="lead">URL\u3092\u5165\u308C\u308B\u3068\u3001\u305D\u306E\u30DA\u30FC\u30B8\u3092\u30D7\u30ED\u30AD\u30B7\u7D4C\u7531\u3067\u533F\u540D\u8868\u793A\u3059\u308B\u3088\u3002\u30AD\u30FC\u30EF\u30FC\u30C9\u306A\u3089\u691C\u7D22\u306B\u306A\u308B\uFF01</p>
<div class="card">
<form action="/_/go" method="get">
<div class="go" style="display:flex;gap:8px">
<input type="text" name="url" placeholder="https://example.com \u307E\u305F\u306F \u691C\u7D22\u30EF\u30FC\u30C9" autofocus autocomplete="off" required>
<button type="submit">\u958B\u304F</button>
</div>
<div class="modes">
<label><input type="radio" name="mode" value="p" checked> \u26A1 \u6A19\u6E96\u30E2\u30FC\u30C9\uFF08JS\u3042\u308A\u30FB\u4E92\u63DB\u6027\u91CD\u8996\uFF09</label>
<label><input type="radio" name="mode" value="s"> \u{1F6E1} \u30BB\u30FC\u30D5\u30E2\u30FC\u30C9\uFF08JS\u30FBCookie\u5B8C\u5168\u30D6\u30ED\u30C3\u30AF\uFF09</label>
</div>
</form>
${error ? `<p style="color:#e5484d;margin:12px 0 0">${esc(error)}</p>` : ""}
</div>
<ul>
<li>\u76F8\u624B\u306E\u30B5\u30A4\u30C8\u306B\u898B\u3048\u308B\u306E\u306F\u30D7\u30ED\u30AD\u30B7\uFF08Cloudflare\uFF09\u306EIP\u3067\u3001\u3042\u306A\u305F\u306EIP\u306F\u898B\u3048\u306A\u3044\u3088\u3002</li>
<li>\u30BB\u30FC\u30D5\u30E2\u30FC\u30C9\u306F Startpage \u306E\u300C\u533F\u540D\u30D3\u30E5\u30FC\u300D\u306B\u8FD1\u3044\u52D5\u304D\u3002\u30B9\u30AF\u30EA\u30D7\u30C8\u3092\u4E00\u5207\u5B9F\u884C\u3057\u306A\u3044\u304B\u3089\u5B89\u5168\u3060\u3051\u3069\u3001\u5D29\u308C\u308B\u30B5\u30A4\u30C8\u3082\u3042\u308B\u3088\u3002</li>
<li>Google\u30A2\u30AB\u30A6\u30F3\u30C8\u306A\u3069\u5927\u4E8B\u306A\u30ED\u30B0\u30A4\u30F3\u306F\u30D7\u30ED\u30AD\u30B7\u7D4C\u7531\u3067\u306F\u3057\u306A\u3044\u3067\u306D\u3002</li>
</ul>
</main>`);
}
function loginPage(failed) {
  return layout("Lite Proxy \u2014 \u30ED\u30B0\u30A4\u30F3", `<main>
<h1>\u{1F512} <span>Lite Proxy</span></h1>
<p class="lead">\u3053\u306E\u30D7\u30ED\u30AD\u30B7\u306F\u5408\u8A00\u8449\u3067\u4FDD\u8B77\u3055\u308C\u3066\u3044\u308B\u3088\u3002</p>
<div class="card"><form class="go" action="/_/login" method="post">
<input type="password" name="key" placeholder="\u5408\u8A00\u8449" autofocus required><button type="submit">\u5165\u308B</button>
</form>${failed ? '<p style="color:#e5484d;margin:12px 0 0">\u5408\u8A00\u8449\u304C\u3061\u304C\u3046\u307F\u305F\u3044\u2026</p>' : ""}</div>
</main>`);
}
function errorPage(title, detail, status = 502) {
  return new Response(layout("Lite Proxy \u2014 \u30A8\u30E9\u30FC", `<main>
<h1>\u{1F635} <span>${esc(title)}</span></h1>
<div class="card"><p style="margin:0;word-break:break-all">${esc(detail)}</p></div>
<p><a href="/_/">\u2190 \u30DB\u30FC\u30E0\u306B\u623B\u308B</a></p></main>`), {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex" }
  });
}
function toolbar(targetHref, mode, otherHref) {
  let host = targetHref;
  try {
    host = new URL(targetHref).host;
  } catch {
  }
  return `<lite-proxy-bar><template shadowrootmode="open"><style>
:host{all:initial;position:fixed;right:12px;bottom:12px;z-index:2147483647;font:13px/1.5 system-ui,-apple-system,"Segoe UI","Hiragino Sans",Meiryo,sans-serif;color:#1d2433;--bg:#fff;--line:#d5dae3;--sub:#5b6478;--ac:#5b5bf0}
@media (prefers-color-scheme:dark){:host{color:#e8eaf3;--bg:#181c2e;--line:#2a3048;--sub:#9aa2b8;--ac:#8b8bff}}
details{background:var(--bg);border:1px solid var(--line);border-radius:999px;box-shadow:0 4px 18px rgba(0,0,0,.18);opacity:.92}
details[open]{border-radius:14px;width:min(380px,calc(100vw - 24px));opacity:1}
summary{cursor:pointer;list-style:none;padding:5px 12px;user-select:none;white-space:nowrap}
summary::-webkit-details-marker{display:none}
.b{padding:0 12px 12px}
.h{color:var(--sub);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-bottom:8px}
form{display:flex;gap:6px;margin-bottom:8px}
input{flex:1;min-width:0;font:inherit;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:transparent;color:inherit}
button{font:inherit;padding:6px 10px;border:0;border-radius:8px;background:var(--ac);color:#fff;cursor:pointer}
.r{display:flex;flex-wrap:wrap;gap:6px 14px}
a{color:var(--ac);text-decoration:none}
</style><details><summary>${mode === "p" ? "\u{1F576}" : "\u{1F6E1}"} \u533F\u540D\u30D3\u30E5\u30FC</summary><div class="b">
<div class="h" title="${esc(targetHref)}">\u8868\u793A\u4E2D: ${esc(host)}</div>
<form action="/_/go" method="get" target="_top" accept-charset="utf-8"><input name="url" value="${esc(targetHref)}" aria-label="URL"><input type="hidden" name="mode" value="${mode}"><button>\u79FB\u52D5</button></form>
<div class="r"><a href="${esc(otherHref)}" target="_top">${mode === "p" ? "\u{1F6E1} \u30BB\u30FC\u30D5\u30E2\u30FC\u30C9\u3067\u958B\u304F" : "\u26A1 \u6A19\u6E96\u30E2\u30FC\u30C9\u3067\u958B\u304F"}</a><a href="/_/" target="_top">\u{1F3E0} \u30DB\u30FC\u30E0</a></div>
</div></details></template></lite-proxy-bar>`;
}

// src/urlcodec.js
var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
var KEY = "LiteProxy";
function checksum(s) {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) >>> 0;
  return B64[h & 63];
}
function xor(s) {
  let o = "";
  for (let i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ KEY.charCodeAt(i % KEY.length) & 31);
  return o;
}
function obf(s) {
  const t = btoa(xor(s)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return t + checksum(t);
}
function deobf(t) {
  if (!t || t.length < 2 || /[^A-Za-z0-9_-]/.test(t)) return null;
  const body = t.slice(0, -1);
  if (checksum(body) !== t.slice(-1)) return null;
  let bin;
  try {
    bin = atob(body.replace(/-/g, "+").replace(/_/g, "/"));
  } catch {
    return null;
  }
  const s = xor(bin);
  return /[^\x20-\x7e]/.test(s) ? null : s;
}
function originOf(u) {
  return u.protocol + "//" + u.host;
}
function decodeOrigin(tok) {
  const o = deobf(tok);
  return o && /^(https?|wss?):\/\/[^/?#\s]+$/i.test(o) ? o : null;
}
function encodeTarget(u) {
  return obf(originOf(u)) + "/" + obf(u.pathname + u.search);
}

// src/index.js
var CLIENT_JS = inject_client_default.replace(/^\s*\/\/.*$/gm, "").replace(/\n\s+/g, "\n").replace(/[^\x00-\x7f]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
function asciiHtml(s) {
  return s.replace(/[^\x00-\x7f]/gu, (c) => `&#${c.codePointAt(0)};`);
}
var SEARCH_URL_DEFAULT = "https://lite.duckduckgo.com/lite/?q=";
var BLOCKED_TRACKERS = [
  "google-analytics.com",
  "googletagmanager.com",
  "doubleclick.net",
  "googlesyndication.com",
  "googleadservices.com",
  "adservice.google.com",
  "connect.facebook.net",
  "hotjar.com",
  "hotjar.io",
  "scorecardresearch.com",
  "quantserve.com",
  "clarity.ms",
  "criteo.com",
  "criteo.net",
  "taboola.com",
  "outbrain.com",
  "amazon-adsystem.com",
  "adnxs.com",
  "rubiconproject.com",
  "pubmatic.com",
  "bat.bing.com",
  "analytics.tiktok.com",
  "ads-twitter.com",
  "static.ads-twitter.com",
  "mixpanel.com",
  "segment.io",
  "cdn.segment.com",
  "newrelic.com",
  "nr-data.net",
  "yjtag.jp",
  "b97.yahoo.co.jp"
];
var DROP_REQ = /* @__PURE__ */ new Set([
  "host",
  "cookie",
  "referer",
  "origin",
  "x-real-ip",
  "true-client-ip",
  "forwarded",
  "via",
  "cdn-loop",
  "connection",
  "keep-alive",
  "proxy-authorization",
  "te",
  "trailer",
  "priority"
]);
var DROP_RESP = [
  "content-security-policy",
  "content-security-policy-report-only",
  "x-frame-options",
  "strict-transport-security",
  "cross-origin-opener-policy",
  "cross-origin-embedder-policy",
  "cross-origin-resource-policy",
  "clear-site-data",
  "report-to",
  "reporting-endpoints",
  "nel",
  "alt-svc",
  "public-key-pins",
  "expect-ct",
  "link",
  "referrer-policy",
  "permissions-policy",
  "origin-agent-cluster",
  "set-cookie",
  "x-xss-protection",
  "server-timing"
];
var index_default = {
  async fetch(request, env) {
    try {
      return await handle(request, env || {});
    } catch (err) {
      return errorPage("\u30A8\u30E9\u30FC\u304C\u8D77\u304D\u3061\u3083\u3063\u305F", String(err && err.message || err), 500);
    }
  }
};
async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === "/_/login" && request.method === "POST") return login(request, env);
  if (env.ACCESS_KEY && !await isAuthed(request, env)) {
    if (path === "/robots.txt") return robots();
    const dest = request.headers.get("sec-fetch-dest");
    if (!dest || dest === "document") return html(loginPage(false), 401);
    return new Response("Unauthorized", { status: 401 });
  }
  if (path === "/_/" || path === "/_") return html(homePage());
  if (path === "/_/go") return go(url, env);
  const ref = refererInfo(request, url);
  const parsed = parseProxyPath(url, ref && ref.target);
  if (parsed) {
    if (parsed.error) return errorPage("URL\u304C\u8AAD\u3081\u306A\u304B\u3063\u305F", parsed.error, 400);
    if (parsed.redirect) return Response.redirect(new URL(parsed.redirect, url.origin).href, 302);
    if (!parsed.isCanonical && request.method === "GET" && isDocumentRequest(request)) {
      return new Response(null, { status: 302, headers: { location: parsed.canonical, "cache-control": "no-store" } });
    }
    return proxy(request, url, parsed.mode, parsed.target, env, ref);
  }
  if (ref) {
    const t = new URL(url.pathname + url.search, ref.target.origin);
    return new Response(null, { status: 307, headers: { location: `/${ref.mode}/${encodeTarget(t)}` } });
  }
  if (path === "/") return html(homePage());
  if (path === "/robots.txt") return robots();
  if (path === "/favicon.ico") return new Response(null, { status: 204 });
  return errorPage("\u30DA\u30FC\u30B8\u304C\u898B\u3064\u304B\u3089\u306A\u3044", `${path} \u306F\u30D7\u30ED\u30AD\u30B7\u306EURL\u3058\u3083\u306A\u3044\u307F\u305F\u3044\u3002`, 404);
}
function parseProxyPath(url, refTarget = null) {
  const m = url.pathname.match(/^\/([ps])\/(.*)$/s);
  if (!m) return null;
  const mode = m[1];
  const rest = m[2];
  if (!rest) return { redirect: "/_/" };
  let target;
  try {
    const slash = rest.indexOf("/");
    const first = slash < 0 ? rest : rest.slice(0, slash);
    const tail = slash < 0 ? "" : rest.slice(slash + 1);
    const origin = decodeOrigin(first);
    const plain = rest.replace(/^(https?|wss?):\/*/i, (_, sc) => sc.toLowerCase() + "://");
    if (origin) {
      const pathQuery = tail && !tail.includes("/") ? deobf(tail) : null;
      if (pathQuery && pathQuery[0] === "/") {
        target = new URL(origin + pathQuery);
        if (url.search) target.search = url.search;
      } else if (!tail) {
        target = new URL(origin + "/" + url.search);
      } else {
        const base = refTarget && originOf(refTarget) === origin ? refTarget : new URL(origin + "/");
        target = new URL(tail + url.search, base);
      }
    } else if (/^(https?|wss?):\/\//.test(plain)) {
      target = new URL(plain + url.search);
    } else if (refTarget) {
      target = new URL(rest + url.search, refTarget);
    } else if (/^[\w.-]+\.[a-z]{2,}(?::\d+)?(\/|$)/i.test(rest)) {
      return { redirect: `/${mode}/${encodeTarget(new URL("https://" + rest + url.search))}` };
    } else {
      return { error: "\u5BFE\u5FDC\u3057\u3066\u3044\u306A\u3044URL\u3060\u3088" };
    }
  } catch {
    return { error: "URL\u306E\u5F62\u304C\u304A\u304B\u3057\u3044\u307F\u305F\u3044" };
  }
  if (isBlockedHost(target.hostname, url.hostname)) return { error: `\u3053\u306E\u30DB\u30B9\u30C8\u306B\u306F\u63A5\u7D9A\u3067\u304D\u306A\u3044\u3088: ${target.hostname}` };
  const canonical = `/${mode}/${encodeTarget(target)}`;
  return { mode, target, canonical, isCanonical: canonical === url.pathname + url.search };
}
function refererInfo(request, url) {
  const ref = request.headers.get("referer");
  if (!ref) return null;
  let r;
  try {
    r = new URL(ref);
  } catch {
    return null;
  }
  if (r.origin !== url.origin) return null;
  const p = parseProxyPath(r);
  return p && p.target ? { mode: p.mode, target: p.target } : null;
}
function isDocumentRequest(request) {
  const dest = request.headers.get("sec-fetch-dest");
  return !dest || dest === "document";
}
function isBlockedHost(host, selfHost) {
  host = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === selfHost) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return true;
  if (/^(0|10|127)\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  if (/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host)) return true;
  if (host === "::1" || host === "::" || /^f[cd][0-9a-f]{2}:/.test(host) || /^fe80:/.test(host)) return true;
  return false;
}
function isTracker(host) {
  host = host.toLowerCase();
  return BLOCKED_TRACKERS.some((d) => host === d || host.endsWith("." + d));
}
function go(url, env) {
  const q = (url.searchParams.get("url") || "").trim();
  const mode = url.searchParams.get("mode") === "s" ? "s" : "p";
  if (!q) return Response.redirect(url.origin + "/_/", 302);
  let target;
  if (/^https?:\/\//i.test(q)) target = q;
  else if (/^[^\s/]+\.[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(q)) target = "https://" + q;
  else target = (env.SEARCH_URL || SEARCH_URL_DEFAULT) + encodeURIComponent(q);
  try {
    target = new URL(target);
  } catch {
    return html(homePage({ error: "URL\u306E\u5F62\u304C\u304A\u304B\u3057\u3044\u307F\u305F\u3044\u2026" }), 400);
  }
  return Response.redirect(`${url.origin}/${mode}/${encodeTarget(target)}`, 302);
}
async function sha256(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function getCookie(request, name) {
  const c = request.headers.get("cookie") || "";
  for (const part of c.split(/;\s*/)) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i) === name) return part.slice(i + 1);
  }
  return null;
}
async function isAuthed(request, env) {
  return getCookie(request, "__px_auth") === await sha256("lite-proxy:" + env.ACCESS_KEY);
}
async function login(request, env) {
  if (!env.ACCESS_KEY) return Response.redirect(new URL("/_/", request.url).href, 302);
  const form = await request.formData();
  if (String(form.get("key") || "") !== env.ACCESS_KEY) return html(loginPage(true), 401);
  const token = await sha256("lite-proxy:" + env.ACCESS_KEY);
  return new Response(null, {
    status: 302,
    headers: {
      location: "/_/",
      "set-cookie": `__px_auth=${token}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`
    }
  });
}
async function proxy(request, url, mode, target, env, ref) {
  const safe = mode === "s";
  const prefix = `/${mode}/`;
  if ((request.headers.get("upgrade") || "").toLowerCase() === "websocket") {
    if (safe) return new Response("WebSocket is disabled in safe mode", { status: 403 });
    const t = new URL(target.href);
    t.protocol = t.protocol === "ws:" ? "http:" : "https:";
    return fetch(t.href, { headers: buildRequestHeaders(request, target, safe, ref) });
  }
  if (target.protocol === "ws:" || target.protocol === "wss:") {
    return errorPage("WebSocket\u306EURL\u3060\u3088", target.href, 400);
  }
  if (isTracker(target.hostname)) return emptyFor(request);
  const init = {
    method: request.method,
    headers: buildRequestHeaders(request, target, safe, ref),
    redirect: "manual"
  };
  if (!["GET", "HEAD"].includes(request.method)) init.body = request.body;
  let resp;
  try {
    resp = await fetch(target.href, init);
  } catch (err) {
    return errorPage("\u30B5\u30A4\u30C8\u306B\u63A5\u7D9A\u3067\u304D\u306A\u304B\u3063\u305F", `${target.href}
${err && err.message || err}`, 502);
  }
  const headers = new Headers(resp.headers);
  for (const h of DROP_RESP) headers.delete(h);
  headers.set("referrer-policy", "same-origin");
  headers.set("x-robots-tag", "noindex, nofollow");
  const loc = resp.headers.get("location");
  if (loc) headers.set("location", rewriteUrl(loc, target, prefix, safe));
  const refresh = resp.headers.get("refresh");
  if (refresh) headers.set("refresh", rewriteRefresh(refresh, target, prefix, safe));
  if (!safe) {
    const cookies = typeof resp.headers.getSetCookie === "function" ? resp.headers.getSetCookie() : [];
    for (const c of cookies) headers.append("set-cookie", rewriteSetCookie(c, target, prefix));
  }
  if (safe) {
    headers.set("content-security-policy", "script-src 'none'; worker-src 'none'; object-src 'none'; frame-src 'self'");
  }
  const ctype = (headers.get("content-type") || "").toLowerCase();
  const noBody = request.method === "HEAD" || [101, 204, 205, 304].includes(resp.status) || !resp.body;
  if (!noBody && (ctype.includes("text/html") || ctype.includes("application/xhtml"))) {
    headers.delete("content-length");
    const dest = request.headers.get("sec-fetch-dest");
    const isTop = !dest || dest === "document";
    const out = new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers });
    return rewriteHtml(out, { target, base: target, prefix, safe, mode, isTop });
  }
  if (!noBody && ctype.includes("text/css")) {
    headers.delete("content-length");
    const css = await resp.text();
    return new Response(rewriteCss(css, target, prefix, safe), { status: resp.status, statusText: resp.statusText, headers });
  }
  return new Response(noBody ? null : resp.body, { status: resp.status, statusText: resp.statusText, headers });
}
function buildRequestHeaders(request, target, safe, ref) {
  const h = new Headers();
  for (const [k, v] of request.headers) {
    const l = k.toLowerCase();
    if (DROP_REQ.has(l) || l.startsWith("cf-") || l.startsWith("x-forwarded") || l.startsWith("sec-ch-ua-")) continue;
    h.set(k, v);
  }
  const pageUrl = ref ? ref.target : null;
  if (pageUrl) h.set("referer", safe ? pageUrl.origin + "/" : pageUrl.href);
  if (request.headers.has("origin")) h.set("origin", (pageUrl || target).origin);
  if (!safe) {
    const raw = request.headers.get("cookie");
    if (raw) {
      const kept = raw.split(/;\s*/).filter((p) => p && !p.startsWith("__px_")).map((p) => p.replace(/^__PxH-/, "__Host-"));
      if (kept.length) h.set("cookie", kept.join("; "));
    }
  }
  return h;
}
function emptyFor(request) {
  const dest = request.headers.get("sec-fetch-dest") || "";
  const type = dest === "script" ? "text/javascript" : dest === "style" ? "text/css" : dest === "image" ? "image/gif" : "text/plain";
  if (dest === "image") {
    const gif = Uint8Array.from(atob("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"), (c) => c.charCodeAt(0));
    return new Response(gif, { headers: { "content-type": type } });
  }
  return new Response("", { status: 200, headers: { "content-type": type } });
}
var SKIP_SCHEME = /^(data|blob|about|mailto|tel|sms|intent|chrome|file):/i;
function rewriteUrl(raw, base, prefix, safe) {
  if (raw == null) return raw;
  const s = raw.trim();
  if (!s || s[0] === "#") return raw;
  if (/^javascript:/i.test(s)) return safe ? "#" : raw;
  if (SKIP_SCHEME.test(s)) return raw;
  let u;
  try {
    u = new URL(s, base);
  } catch {
    return raw;
  }
  if (u.protocol === "http:" || u.protocol === "https:") return prefix + encodeTarget(u) + u.hash;
  return raw;
}
function rewriteSrcset(v, base, prefix, safe) {
  const out = [];
  let i = 0;
  const n = v.length;
  while (i < n) {
    while (i < n && /[\s,]/.test(v[i])) i++;
    if (i >= n) break;
    const s = i;
    while (i < n && !/\s/.test(v[i])) i++;
    let url = v.slice(s, i);
    let desc = "";
    if (url.endsWith(",")) url = url.replace(/,+$/, "");
    else {
      const d = i;
      while (i < n && v[i] !== ",") i++;
      desc = v.slice(d, i).trim();
    }
    out.push(rewriteUrl(url, base, prefix, safe) + (desc ? " " + desc : ""));
  }
  return out.join(", ");
}
function rewriteCss(css, base, prefix, safe) {
  return css.replace(/url\(\s*(['"]?)([^'")]*?)\1\s*\)/gi, (m, q, u) => `url(${q}${rewriteUrl(u, base, prefix, safe)}${q})`).replace(/@import\s+(['"])([^'"]+)\1/gi, (m, q, u) => `@import ${q}${rewriteUrl(u, base, prefix, safe)}${q}`);
}
function rewriteRefresh(v, base, prefix, safe) {
  return v.replace(
    /^(\s*\d*\.?\d*\s*[;,]\s*(?:url\s*=\s*)?)(['"]?)(.*?)\2\s*$/i,
    (m, head, q, u) => head + q + rewriteUrl(u, base, prefix, safe) + q
  );
}
function rewriteSetCookie(c, target, prefix) {
  const path = `${prefix}${obf(originOf(target))}/`;
  const parts = c.split(";").map((p) => p.trim()).filter(Boolean);
  const out = [];
  parts.forEach((p, i) => {
    if (i === 0) {
      out.push(p.replace(/^__Host-/, "__PxH-"));
      return;
    }
    const k = p.split("=")[0].trim().toLowerCase();
    if (k === "domain" || k === "path") return;
    out.push(p);
  });
  out.push(`Path=${path}`);
  return out.join("; ");
}
function rewriteHtml(response, ctx) {
  const { prefix, safe } = ctx;
  const R = (v) => rewriteUrl(v, ctx.base, prefix, safe);
  const attr = (name, fn = R) => ({
    element(el) {
      const v = el.getAttribute(name);
      if (v != null) el.setAttribute(name, fn(v));
    }
  });
  let injected = false;
  const inject = {
    element(el) {
      if (injected || safe) return;
      injected = true;
      const t = JSON.stringify(ctx.target.href).replace(/</g, "\\u003c");
      el.prepend(`<script>window.__lpT=${t};${CLIENT_JS}<\/script>`, { html: true });
    }
  };
  let rw = new HTMLRewriter().on("base[href]", {
    element(el) {
      try {
        ctx.base = new URL(el.getAttribute("href"), ctx.target);
      } catch {
      }
    }
  }).on("head", inject).on("body", inject).on("[href]", attr("href")).on("[src]", attr("src")).on("[srcset]", attr("srcset", (v) => rewriteSrcset(v, ctx.base, prefix, safe))).on("[imagesrcset]", attr("imagesrcset", (v) => rewriteSrcset(v, ctx.base, prefix, safe))).on("[action]", attr("action")).on("[formaction]", attr("formaction")).on("[poster]", attr("poster")).on("[background]", attr("background")).on("object[data]", attr("data")).on("[style]", attr("style", (v) => v.includes("url(") ? rewriteCss(v, ctx.base, prefix, safe) : v)).on("[integrity]", { element(el) {
    el.removeAttribute("integrity");
  } }).on("[referrerpolicy]", { element(el) {
    el.removeAttribute("referrerpolicy");
  } }).on("[ping]", { element(el) {
    el.removeAttribute("ping");
  } }).on("meta", {
    element(el) {
      const he = (el.getAttribute("http-equiv") || "").toLowerCase();
      const name = (el.getAttribute("name") || "").toLowerCase();
      if (he === "content-security-policy" || he === "content-security-policy-report-only" || name === "referrer") {
        el.remove();
        return;
      }
      if (he === "refresh") {
        const c = el.getAttribute("content");
        if (c) el.setAttribute("content", rewriteRefresh(c, ctx.base, prefix, safe));
      }
    }
  }).on("style", cssText(ctx));
  if (safe) {
    rw = rw.on("script", { element(el) {
      el.remove();
    } }).on("noscript", {
      element(el) {
        el.removeAndKeepContent();
      },
      // <noscript> の中身はHTMLとしては解析されないので、正規表現で属性だけ書き換える
      text: bufferedText((t) => t.replace(
        /\b(src|href|poster|action)(\s*=\s*)(["'])(.*?)\3/gi,
        (m, a, eq, q, u) => a + eq + q + rewriteUrl(u, ctx.base, prefix, safe) + q
      ))
    });
  }
  if (ctx.isTop) {
    rw = rw.onDocument({
      end(end) {
        const otherMode = ctx.mode === "p" ? "s" : "p";
        end.append(asciiHtml(toolbar(ctx.target.href, ctx.mode, `/${otherMode}/${encodeTarget(ctx.target)}`)), { html: true });
      }
    });
  }
  return rw.transform(response);
}
function cssText(ctx) {
  return { text: bufferedText((css) => rewriteCss(css, ctx.base, ctx.prefix, ctx.safe)) };
}
function bufferedText(fn) {
  let buf = "";
  return (t) => {
    buf += t.text;
    if (t.lastInTextNode) {
      t.replace(fn(buf), { html: true });
      buf = "";
    } else {
      t.remove();
    }
  };
}
function html(body, status = 200) {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "x-robots-tag": "noindex, nofollow",
      "referrer-policy": "no-referrer",
      "cache-control": "no-store"
    }
  });
}
function robots() {
  return new Response("User-agent: *\nDisallow: /\n", { headers: { "content-type": "text/plain" } });
}
export {
  index_default as default
};
