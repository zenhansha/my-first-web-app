// 画面（ホーム・ログイン・エラー・ツールバー）のHTML

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

const BASE_CSS = `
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
<footer>Lite Proxy — Cloudflare Workers で動くリンク書き換え型プロキシ</footer></body></html>`;
}

export function homePage({ error } = {}) {
  return layout('Lite Proxy', `<main>
<h1>🕶 <span>Lite Proxy</span></h1>
<p class="lead">URLを入れると、そのページをプロキシ経由で匿名表示するよ。キーワードなら検索になる！</p>
<div class="card">
<form action="/_/go" method="get">
<div class="go" style="display:flex;gap:8px">
<input type="text" name="url" placeholder="https://example.com または 検索ワード" autofocus autocomplete="off" required>
<button type="submit">開く</button>
</div>
<div class="modes">
<label><input type="radio" name="mode" value="p" checked> ⚡ 標準モード（JSあり・互換性重視）</label>
<label><input type="radio" name="mode" value="s"> 🛡 セーフモード（JS・Cookie完全ブロック）</label>
</div>
</form>
${error ? `<p style="color:#e5484d;margin:12px 0 0">${esc(error)}</p>` : ''}
</div>
<ul>
<li>相手のサイトに見えるのはプロキシ（Cloudflare）のIPで、あなたのIPは見えないよ。</li>
<li>セーフモードは Startpage の「匿名ビュー」に近い動き。スクリプトを一切実行しないから安全だけど、崩れるサイトもあるよ。</li>
<li>Googleアカウントなど大事なログインはプロキシ経由ではしないでね。</li>
</ul>
</main>`);
}

export function loginPage(failed) {
  return layout('Lite Proxy — ログイン', `<main>
<h1>🔒 <span>Lite Proxy</span></h1>
<p class="lead">このプロキシは合言葉で保護されているよ。</p>
<div class="card"><form class="go" action="/_/login" method="post">
<input type="password" name="key" placeholder="合言葉" autofocus required><button type="submit">入る</button>
</form>${failed ? '<p style="color:#e5484d;margin:12px 0 0">合言葉がちがうみたい…</p>' : ''}</div>
</main>`);
}

export function errorPage(title, detail, status = 502) {
  return new Response(layout('Lite Proxy — エラー', `<main>
<h1>😵 <span>${esc(title)}</span></h1>
<div class="card"><p style="margin:0;word-break:break-all">${esc(detail)}</p></div>
<p><a href="/_/">← ホームに戻る</a></p></main>`), {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex' },
  });
}

// プロキシ中のページ右下に出る小さなバー（JS不要・Shadow DOMでサイトのCSSから隔離）
export function toolbar(targetHref, mode) {
  const other = mode === 'p' ? 's' : 'p';
  let host = targetHref;
  try { host = new URL(targetHref).host; } catch {}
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
</style><details><summary>${mode === 'p' ? '🕶' : '🛡'} 匿名ビュー</summary><div class="b">
<div class="h" title="${esc(targetHref)}">表示中: ${esc(host)}</div>
<form action="/_/go" method="get" target="_top" accept-charset="utf-8"><input name="url" value="${esc(targetHref)}" aria-label="URL"><input type="hidden" name="mode" value="${mode}"><button>移動</button></form>
<div class="r"><a href="/${other}/${esc(targetHref)}" target="_top">${mode === 'p' ? '🛡 セーフモードで開く' : '⚡ 標準モードで開く'}</a><a href="/_/" target="_top">🏠 ホーム</a></div>
</div></details></template></lite-proxy-bar>`;
}
