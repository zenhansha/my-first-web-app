// URLを「アドレスバーで読めない文字列」に変換する（Startpage の匿名ビューのような見た目にする）
//
//   https://example.com/path?q=1
//     → /p/<オリジンのトークン>/<パス+クエリのトークン>
//
// ※ 暗号ではなく難読化。履歴やアドレスバーを見られてもサイトがわからない、が目的。
// ※ src/inject.client.js にも同じ処理があるので、変えるときは両方そろえること。

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const KEY = 'LiteProxy';

function checksum(s) {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return B64[h & 63];
}

function xor(s) {
  let o = '';
  for (let i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ (KEY.charCodeAt(i % KEY.length) & 31));
  return o;
}

// ASCII文字列 → トークン
export function obf(s) {
  const t = btoa(xor(s)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return t + checksum(t);
}

// トークン → ASCII文字列（トークンでなければ null）
export function deobf(t) {
  if (!t || t.length < 2 || /[^A-Za-z0-9_-]/.test(t)) return null;
  const body = t.slice(0, -1);
  if (checksum(body) !== t.slice(-1)) return null;
  let bin;
  try {
    bin = atob(body.replace(/-/g, '+').replace(/_/g, '/'));
  } catch {
    return null;
  }
  const s = xor(bin);
  return /[^\x20-\x7e]/.test(s) ? null : s;
}

export function originOf(u) {
  return u.protocol + '//' + u.host;
}

export function decodeOrigin(tok) {
  const o = deobf(tok);
  return o && /^(https?|wss?):\/\/[^/?#\s]+$/i.test(o) ? o : null;
}

// URL → "オリジントークン/パストークン"
export function encodeTarget(u) {
  return obf(originOf(u)) + '/' + obf(u.pathname + u.search);
}
