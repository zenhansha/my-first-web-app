// Lite Proxy — Cloudflare Workers で動く、軽量なリンク書き換え型Webプロキシ
//
// URLの形（Startpage の匿名ビューのように、見ているサイトがURLからわからない）:
//   /p/<トークン>/<トークン>       … 標準モード（JSあり・互換性重視）
//   /s/<トークン>/<トークン>       … セーフモード（JS・Cookie完全ブロック）
//   /p/https://example.com/path    … 直接入力用。開くと自動でトークン形式に置き換わる
//   /_/                             … ホーム
//   /_/go?url=...&mode=p|s          … 入力欄からの移動・検索

import CLIENT_SRC from './inject.client.js';

// 埋め込むスクリプトは、コメントと余分な空白を削り、ASCIIだけにしておく
// （Shift_JIS や EUC-JP のページに差し込んでも文字化けしないように）
const CLIENT_JS = CLIENT_SRC
  .replace(/^\s*\/\/.*$/gm, '')
  .replace(/\n\s+/g, '\n')
  .replace(/[^\x00-\x7f]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

// HTMLに差し込む文字列をASCIIだけにする（日本語は &#数字; に変換）
function asciiHtml(s) {
  return s.replace(/[^\x00-\x7f]/gu, (c) => `&#${c.codePointAt(0)};`);
}
import { homePage, loginPage, errorPage, toolbar } from './pages.js';
import { obf, deobf, decodeOrigin, encodeTarget, originOf } from './urlcodec.js';

const SEARCH_URL_DEFAULT = 'https://lite.duckduckgo.com/lite/?q=';

// 広告・トラッカーは中継しない（プライバシー＆無料枠の節約）
const BLOCKED_TRACKERS = [
  'google-analytics.com', 'googletagmanager.com', 'doubleclick.net', 'googlesyndication.com',
  'googleadservices.com', 'adservice.google.com', 'connect.facebook.net', 'hotjar.com', 'hotjar.io',
  'scorecardresearch.com', 'quantserve.com', 'clarity.ms', 'criteo.com', 'criteo.net', 'taboola.com',
  'outbrain.com', 'amazon-adsystem.com', 'adnxs.com', 'rubiconproject.com', 'pubmatic.com',
  'bat.bing.com', 'analytics.tiktok.com', 'ads-twitter.com', 'static.ads-twitter.com', 'mixpanel.com',
  'segment.io', 'cdn.segment.com', 'newrelic.com', 'nr-data.net', 'yjtag.jp', 'b97.yahoo.co.jp',
];

// 上流に送らないリクエストヘッダー（IPなどの漏れ防止）
const DROP_REQ = new Set([
  'host', 'cookie', 'referer', 'origin', 'x-real-ip', 'true-client-ip', 'forwarded', 'via',
  'cdn-loop', 'connection', 'keep-alive', 'proxy-authorization', 'te', 'trailer', 'priority',
]);

// ブラウザに返さないレスポンスヘッダー（埋め込み制限やCSPなど、プロキシの邪魔をするもの）
const DROP_RESP = [
  'content-security-policy', 'content-security-policy-report-only', 'x-frame-options',
  'strict-transport-security', 'cross-origin-opener-policy', 'cross-origin-embedder-policy',
  'cross-origin-resource-policy', 'clear-site-data', 'report-to', 'reporting-endpoints', 'nel',
  'alt-svc', 'public-key-pins', 'expect-ct', 'link', 'referrer-policy', 'permissions-policy',
  'origin-agent-cluster', 'set-cookie', 'x-xss-protection', 'server-timing',
];

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env || {});
    } catch (err) {
      return errorPage('エラーが起きちゃった', String(err && err.message || err), 500);
    }
  },
};

async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;

  // ---- 合言葉（環境変数 ACCESS_KEY を設定したときだけ有効）----
  if (path === '/_/login' && request.method === 'POST') return login(request, env);
  if (env.ACCESS_KEY && !(await isAuthed(request, env))) {
    if (path === '/robots.txt') return robots();
    const dest = request.headers.get('sec-fetch-dest');
    if (!dest || dest === 'document') return html(loginPage(false), 401);
    return new Response('Unauthorized', { status: 401 });
  }

  // ---- 内部ページ ----
  if (path === '/_/' || path === '/_') return html(homePage());
  if (path === '/_/go') return go(url, env);

  // ---- プロキシ本体 ----
  const ref = refererInfo(request, url);
  const parsed = parseProxyPath(url, ref && ref.target);
  if (parsed) {
    if (parsed.error) return errorPage('URLが読めなかった', parsed.error, 400);
    if (parsed.redirect) return Response.redirect(new URL(parsed.redirect, url.origin).href, 302);
    // ページを開くときは、アドレスバーが必ずトークン形式になるようにする
    // （URL直打ち・GETフォームの送信・相対リンクなどで素のURLが混ざった場合）
    if (!parsed.isCanonical && request.method === 'GET' && isDocumentRequest(request)) {
      return new Response(null, { status: 302, headers: { location: parsed.canonical, 'cache-control': 'no-store' } });
    }
    return proxy(request, url, parsed.mode, parsed.target, env, ref);
  }

  // ---- それ以外のパス：直前のページ（Referer）から元サイトを推測して付け替え ----
  // 例：JSが "/api/data" を叩いた → /p/<元サイト>/<api/data> へ転送
  if (ref) {
    const t = new URL(url.pathname + url.search, ref.target.origin);
    return new Response(null, { status: 307, headers: { location: `/${ref.mode}/${encodeTarget(t)}` } });
  }

  if (path === '/') return html(homePage());
  if (path === '/robots.txt') return robots();
  if (path === '/favicon.ico') return new Response(null, { status: 204 });
  return errorPage('ページが見つからない', `${path} はプロキシのURLじゃないみたい。`, 404);
}

// ================= ルーティング補助 =================

function parseProxyPath(url, refTarget = null) {
  const m = url.pathname.match(/^\/([ps])\/(.*)$/s);
  if (!m) return null;
  const mode = m[1];
  const rest = m[2];
  if (!rest) return { redirect: '/_/' };

  let target;
  try {
    const slash = rest.indexOf('/');
    const first = slash < 0 ? rest : rest.slice(0, slash);
    const tail = slash < 0 ? '' : rest.slice(slash + 1);
    const origin = decodeOrigin(first);
    const plain = rest.replace(/^(https?|wss?):\/*/i, (_, sc) => sc.toLowerCase() + '://');

    if (origin) {
      // トークン形式: /p/<オリジン>/<パス+クエリ>
      const pathQuery = tail && !tail.includes('/') ? deobf(tail) : null;
      if (pathQuery && pathQuery[0] === '/') {
        target = new URL(origin + pathQuery);
        // GETフォームの送信などで付いた素のクエリは、元のクエリを置き換える（ブラウザと同じ動き）
        if (url.search) target.search = url.search;
      } else if (!tail) {
        target = new URL(origin + '/' + url.search);
      } else {
        // ブラウザが相対URLを解決した結果（例: /p/<オリジン>/img/a.png）→ 直前のページを基準に解決
        const base = refTarget && originOf(refTarget) === origin ? refTarget : new URL(origin + '/');
        target = new URL(tail + url.search, base);
      }
    } else if (/^(https?|wss?):\/\//.test(plain)) {
      // 直接入力された素のURL: /p/https://example.com/...
      target = new URL(plain + url.search);
    } else if (refTarget) {
      // 相対URLの「../」でオリジン部分までさかのぼった場合など
      target = new URL(rest + url.search, refTarget);
    } else if (/^[\w.-]+\.[a-z]{2,}(?::\d+)?(\/|$)/i.test(rest)) {
      // /p/example.com のようなスキーム省略
      return { redirect: `/${mode}/${encodeTarget(new URL('https://' + rest + url.search))}` };
    } else {
      return { error: '対応していないURLだよ' };
    }
  } catch {
    return { error: 'URLの形がおかしいみたい' };
  }

  if (isBlockedHost(target.hostname, url.hostname)) return { error: `このホストには接続できないよ: ${target.hostname}` };
  const canonical = `/${mode}/${encodeTarget(target)}`;
  return { mode, target, canonical, isCanonical: canonical === url.pathname + url.search };
}

// 直前のページ（Referer）がプロキシ中のページなら、そのモードと元URLを返す
function refererInfo(request, url) {
  const ref = request.headers.get('referer');
  if (!ref) return null;
  let r;
  try { r = new URL(ref); } catch { return null; }
  if (r.origin !== url.origin) return null;
  const p = parseProxyPath(r);
  return p && p.target ? { mode: p.mode, target: p.target } : null;
}

function isDocumentRequest(request) {
  const dest = request.headers.get('sec-fetch-dest');
  return !dest || dest === 'document';
}

function isBlockedHost(host, selfHost) {
  host = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === selfHost) return true;
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (/^(0|10|127)\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  if (/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host)) return true;
  if (host === '::1' || host === '::' || /^f[cd][0-9a-f]{2}:/.test(host) || /^fe80:/.test(host)) return true;
  return false;
}

function isTracker(host) {
  host = host.toLowerCase();
  return BLOCKED_TRACKERS.some((d) => host === d || host.endsWith('.' + d));
}

function go(url, env) {
  const q = (url.searchParams.get('url') || '').trim();
  const mode = url.searchParams.get('mode') === 's' ? 's' : 'p';
  if (!q) return Response.redirect(url.origin + '/_/', 302);
  let target;
  if (/^https?:\/\//i.test(q)) target = q;
  else if (/^[^\s/]+\.[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(q)) target = 'https://' + q;
  else target = (env.SEARCH_URL || SEARCH_URL_DEFAULT) + encodeURIComponent(q);
  try {
    target = new URL(target);
  } catch {
    return html(homePage({ error: 'URLの形がおかしいみたい…' }), 400);
  }
  return Response.redirect(`${url.origin}/${mode}/${encodeTarget(target)}`, 302);
}

// ================= 合言葉 =================

async function sha256(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function getCookie(request, name) {
  const c = request.headers.get('cookie') || '';
  for (const part of c.split(/;\s*/)) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i) === name) return part.slice(i + 1);
  }
  return null;
}
async function isAuthed(request, env) {
  return getCookie(request, '__px_auth') === (await sha256('lite-proxy:' + env.ACCESS_KEY));
}
async function login(request, env) {
  if (!env.ACCESS_KEY) return Response.redirect(new URL('/_/', request.url).href, 302);
  const form = await request.formData();
  if (String(form.get('key') || '') !== env.ACCESS_KEY) return html(loginPage(true), 401);
  const token = await sha256('lite-proxy:' + env.ACCESS_KEY);
  return new Response(null, {
    status: 302,
    headers: {
      location: '/_/',
      'set-cookie': `__px_auth=${token}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`,
    },
  });
}

// ================= プロキシ本体 =================

async function proxy(request, url, mode, target, env, ref) {
  const safe = mode === 's';
  const prefix = `/${mode}/`;

  // WebSocket（標準モードのみ）
  if ((request.headers.get('upgrade') || '').toLowerCase() === 'websocket') {
    if (safe) return new Response('WebSocket is disabled in safe mode', { status: 403 });
    const t = new URL(target.href);
    t.protocol = t.protocol === 'ws:' ? 'http:' : 'https:';
    return fetch(t.href, { headers: buildRequestHeaders(request, target, safe, ref) });
  }
  if (target.protocol === 'ws:' || target.protocol === 'wss:') {
    return errorPage('WebSocketのURLだよ', target.href, 400);
  }

  if (isTracker(target.hostname)) return emptyFor(request);

  const init = {
    method: request.method,
    headers: buildRequestHeaders(request, target, safe, ref),
    redirect: 'manual',
  };
  if (!['GET', 'HEAD'].includes(request.method)) init.body = request.body;

  let resp;
  try {
    resp = await fetch(target.href, init);
  } catch (err) {
    return errorPage('サイトに接続できなかった', `${target.href}\n${err && err.message || err}`, 502);
  }

  const headers = new Headers(resp.headers);
  for (const h of DROP_RESP) headers.delete(h);
  headers.set('referrer-policy', 'same-origin');
  headers.set('x-robots-tag', 'noindex, nofollow');

  // リダイレクト先もプロキシ経由に
  const loc = resp.headers.get('location');
  if (loc) headers.set('location', rewriteUrl(loc, target, prefix, safe));
  const refresh = resp.headers.get('refresh');
  if (refresh) headers.set('refresh', rewriteRefresh(refresh, target, prefix, safe));

  // Cookie：ドメインを外し、パスを「/p/<サイトのトークン>/」に閉じ込めてサイト間で混ざらないようにする
  if (!safe) {
    const cookies = typeof resp.headers.getSetCookie === 'function' ? resp.headers.getSetCookie() : [];
    for (const c of cookies) headers.append('set-cookie', rewriteSetCookie(c, target, prefix));
  }

  if (safe) {
    // セーフモード：スクリプトを一切実行させない
    headers.set('content-security-policy', "script-src 'none'; worker-src 'none'; object-src 'none'; frame-src 'self'");
  }

  const ctype = (headers.get('content-type') || '').toLowerCase();
  const noBody = request.method === 'HEAD' || [101, 204, 205, 304].includes(resp.status) || !resp.body;

  if (!noBody && (ctype.includes('text/html') || ctype.includes('application/xhtml'))) {
    headers.delete('content-length');
    const dest = request.headers.get('sec-fetch-dest');
    const isTop = !dest || dest === 'document';
    const out = new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers });
    return rewriteHtml(out, { target, base: target, prefix, safe, mode, isTop });
  }

  if (!noBody && ctype.includes('text/css')) {
    headers.delete('content-length');
    const css = await resp.text();
    return new Response(rewriteCss(css, target, prefix, safe), { status: resp.status, statusText: resp.statusText, headers });
  }

  return new Response(noBody ? null : resp.body, { status: resp.status, statusText: resp.statusText, headers });
}

function buildRequestHeaders(request, target, safe, ref) {
  const h = new Headers();
  for (const [k, v] of request.headers) {
    const l = k.toLowerCase();
    if (DROP_REQ.has(l) || l.startsWith('cf-') || l.startsWith('x-forwarded') || l.startsWith('sec-ch-ua-')) continue;
    h.set(k, v);
  }

  // Referer / Origin を「元サイト上のURL」に戻す（ホットリンク対策やCSRFチェック対策）
  const pageUrl = ref ? ref.target : null;
  if (pageUrl) h.set('referer', safe ? pageUrl.origin + '/' : pageUrl.href);
  if (request.headers.has('origin')) h.set('origin', (pageUrl || target).origin);

  // Cookie（標準モードのみ）：プロキシ用のCookieを除き、名前を元に戻す
  if (!safe) {
    const raw = request.headers.get('cookie');
    if (raw) {
      const kept = raw.split(/;\s*/).filter((p) => p && !p.startsWith('__px_'))
        .map((p) => p.replace(/^__PxH-/, '__Host-'));
      if (kept.length) h.set('cookie', kept.join('; '));
    }
  }
  return h;
}

function emptyFor(request) {
  const dest = request.headers.get('sec-fetch-dest') || '';
  const type = dest === 'script' ? 'text/javascript' : dest === 'style' ? 'text/css' : dest === 'image' ? 'image/gif' : 'text/plain';
  if (dest === 'image') {
    // 1x1 透明GIF
    const gif = Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'), (c) => c.charCodeAt(0));
    return new Response(gif, { headers: { 'content-type': type } });
  }
  return new Response('', { status: 200, headers: { 'content-type': type } });
}

// ================= URL書き換え =================

const SKIP_SCHEME = /^(data|blob|about|mailto|tel|sms|intent|chrome|file):/i;

function rewriteUrl(raw, base, prefix, safe) {
  if (raw == null) return raw;
  const s = raw.trim();
  if (!s || s[0] === '#') return raw;
  if (/^javascript:/i.test(s)) return safe ? '#' : raw;
  if (SKIP_SCHEME.test(s)) return raw;
  let u;
  try { u = new URL(s, base); } catch { return raw; }
  if (u.protocol === 'http:' || u.protocol === 'https:') return prefix + encodeTarget(u) + u.hash;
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
    let desc = '';
    if (url.endsWith(',')) url = url.replace(/,+$/, '');
    else {
      const d = i;
      while (i < n && v[i] !== ',') i++;
      desc = v.slice(d, i).trim();
    }
    out.push(rewriteUrl(url, base, prefix, safe) + (desc ? ' ' + desc : ''));
  }
  return out.join(', ');
}

function rewriteCss(css, base, prefix, safe) {
  return css
    .replace(/url\(\s*(['"]?)([^'")]*?)\1\s*\)/gi, (m, q, u) => `url(${q}${rewriteUrl(u, base, prefix, safe)}${q})`)
    .replace(/@import\s+(['"])([^'"]+)\1/gi, (m, q, u) => `@import ${q}${rewriteUrl(u, base, prefix, safe)}${q}`);
}

function rewriteRefresh(v, base, prefix, safe) {
  return v.replace(/^(\s*\d*\.?\d*\s*[;,]\s*(?:url\s*=\s*)?)(['"]?)(.*?)\2\s*$/i,
    (m, head, q, u) => head + q + rewriteUrl(u, base, prefix, safe) + q);
}

// サイトのCookieは「/p/<サイトのトークン>/」以下だけで有効にする
// （URLのパスがトークン化されているので、元のPathではなくサイト単位で分ける）
function rewriteSetCookie(c, target, prefix) {
  const path = `${prefix}${obf(originOf(target))}/`;
  const parts = c.split(';').map((p) => p.trim()).filter(Boolean);
  const out = [];
  parts.forEach((p, i) => {
    if (i === 0) { out.push(p.replace(/^__Host-/, '__PxH-')); return; }
    const k = p.split('=')[0].trim().toLowerCase();
    if (k === 'domain' || k === 'path') return;
    out.push(p);
  });
  out.push(`Path=${path}`);
  return out.join('; ');
}

// ================= HTML書き換え（HTMLRewriterでストリーミング処理）=================

function rewriteHtml(response, ctx) {
  const { prefix, safe } = ctx;
  const R = (v) => rewriteUrl(v, ctx.base, prefix, safe);
  const attr = (name, fn = R) => ({
    element(el) {
      const v = el.getAttribute(name);
      if (v != null) el.setAttribute(name, fn(v));
    },
  });
  let injected = false;
  const inject = {
    element(el) {
      if (injected || safe) return;
      injected = true;
      // ページの元URLをスクリプトに渡す（JSONなのでASCIIのみ・</script> も出ない）
      const t = JSON.stringify(ctx.target.href).replace(/</g, '\\u003c');
      el.prepend(`<script>window.__lpT=${t};${CLIENT_JS}</script>`, { html: true });
    },
  };

  let rw = new HTMLRewriter()
    .on('base[href]', {
      element(el) {
        try { ctx.base = new URL(el.getAttribute('href'), ctx.target); } catch {}
      },
    })
    .on('head', inject)
    .on('body', inject)
    .on('[href]', attr('href'))
    .on('[src]', attr('src'))
    .on('[srcset]', attr('srcset', (v) => rewriteSrcset(v, ctx.base, prefix, safe)))
    .on('[imagesrcset]', attr('imagesrcset', (v) => rewriteSrcset(v, ctx.base, prefix, safe)))
    .on('[action]', attr('action'))
    .on('[formaction]', attr('formaction'))
    .on('[poster]', attr('poster'))
    .on('[background]', attr('background'))
    .on('object[data]', attr('data'))
    .on('[style]', attr('style', (v) => (v.includes('url(') ? rewriteCss(v, ctx.base, prefix, safe) : v)))
    .on('[integrity]', { element(el) { el.removeAttribute('integrity'); } })
    .on('[referrerpolicy]', { element(el) { el.removeAttribute('referrerpolicy'); } })
    .on('[ping]', { element(el) { el.removeAttribute('ping'); } })
    .on('meta', {
      element(el) {
        const he = (el.getAttribute('http-equiv') || '').toLowerCase();
        const name = (el.getAttribute('name') || '').toLowerCase();
        if (he === 'content-security-policy' || he === 'content-security-policy-report-only' || name === 'referrer') {
          el.remove();
          return;
        }
        if (he === 'refresh') {
          const c = el.getAttribute('content');
          if (c) el.setAttribute('content', rewriteRefresh(c, ctx.base, prefix, safe));
        }
      },
    })
    .on('style', cssText(ctx));

  if (safe) {
    rw = rw
      .on('script', { element(el) { el.remove(); } })
      .on('noscript', {
        element(el) { el.removeAndKeepContent(); },
        // <noscript> の中身はHTMLとしては解析されないので、正規表現で属性だけ書き換える
        text: bufferedText((t) => t.replace(/\b(src|href|poster|action)(\s*=\s*)(["'])(.*?)\3/gi,
          (m, a, eq, q, u) => a + eq + q + rewriteUrl(u, ctx.base, prefix, safe) + q)),
      });
  }

  if (ctx.isTop) {
    rw = rw.onDocument({
      end(end) {
        const otherMode = ctx.mode === 'p' ? 's' : 'p';
        end.append(asciiHtml(toolbar(ctx.target.href, ctx.mode, `/${otherMode}/${encodeTarget(ctx.target)}`)), { html: true });
      },
    });
  }
  return rw.transform(response);
}

function cssText(ctx) {
  return { text: bufferedText((css) => rewriteCss(css, ctx.base, ctx.prefix, ctx.safe)) };
}

// テキストは細切れで届くので、ノードの終わりまで溜めてから一括で変換する
function bufferedText(fn) {
  let buf = '';
  return (t) => {
    buf += t.text;
    if (t.lastInTextNode) {
      t.replace(fn(buf), { html: true });
      buf = '';
    } else {
      t.remove();
    }
  };
}

// ================= 小物 =================

function html(body, status = 200) {
  return new Response(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'x-robots-tag': 'noindex, nofollow',
      'referrer-policy': 'no-referrer',
      'cache-control': 'no-store',
    },
  });
}

function robots() {
  return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain' } });
}

