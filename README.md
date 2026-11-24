# 🕶 Lite Proxy

**Cloudflare Workers の無料枠だけで動く、軽量なリンク書き換え型Webプロキシ**
Startpage の「匿名ビュー」みたいに、サイトをプロキシ経由で表示できるよ。サーバーもPCも不要、全部クラウドで完結！

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/zenhansha/my-first-web-app)

## できること

| 機能 | 中身 |
| --- | --- |
| 🔗 リンク書き換え | `href` `src` `srcset` `action` `style` `<style>` CSS内の `url()` `@import`、`<meta refresh>`、リダイレクト先などを全部プロキシ経由に変換 |
| ⚡ 標準モード `/p/` | 小さなスクリプトを差し込んで、JSが後から作るURL（`fetch` / XHR / `img.src` / `innerHTML` / `pushState` / WebSocket など）もプロキシ経由にする。互換性重視 |
| 🛡 セーフモード `/s/` | JSを完全に削除＋CSPでブロック、Cookieも送受信しない。Startpageの匿名ビューに近い |
| 🍪 Cookie分離 | Cookieを `/p/https://サイト/` のパスに閉じ込めて、サイト同士で混ざらないようにする |
| 🙈 プライバシー | 相手サイトにはあなたのIPが見えない（Cloudflareのものになる）。主要な広告・トラッカーは中継せずブロック |
| 🇯🇵 日本語サイト対応 | Shift_JIS / EUC-JP のページでも文字化けしない |
| 🔒 合言葉（任意） | `ACCESS_KEY` を設定すると、合言葉を知ってる人しか使えなくなる |
| 🧭 ツールバー | 右下に小さな「匿名ビュー」ボタン。URL移動・モード切替ができる（JS不要） |

## デプロイ方法（ぜんぶブラウザで完結）

### いちばん簡単：ボタンで

1. 上の **Deploy to Cloudflare** ボタンを押す
2. Cloudflareアカウントでログイン（なければ無料で作成）
3. GitHubと連携して「デプロイ」を押す
4. `https://lite-proxy.<あなたのサブドメイン>.workers.dev` が発行されたら完成 🎉

### ダッシュボードから

1. [Cloudflare ダッシュボード](https://dash.cloudflare.com/) → **Workers & Pages** → **作成** → **リポジトリをインポート**
2. このリポジトリを選ぶ → そのままデプロイ
3. 以後、GitHubにpushするたびに自動で更新される

### GitHubなしで：コピペで

1. [Cloudflare ダッシュボード](https://dash.cloudflare.com/) → **Workers & Pages** → **作成** → **Hello World から始める** → デプロイ
2. **コードを編集** を押して、中身を全部消す
3. [`dist/worker.js`](dist/worker.js) の中身をまるごと貼り付けて **デプロイ**

（`dist/worker.js` は `npm run build:single` で `src/` から自動生成している1ファイル版だよ）

> ※ 上の Deploy ボタンはリポジトリが **公開（public）** のときだけ使えるよ。

### 合言葉を付ける（強くおすすめ）

誰でも使える公開プロキシのままだと、悪用されて Cloudflare に止められたり、
フィッシング判定されたりすることがあるよ。

ダッシュボード → 作ったWorker → **設定** → **変数とシークレット** → **追加**

- 種類：**シークレット**
- 名前：`ACCESS_KEY`
- 値：好きな合言葉

## 使い方

- トップページでURLを入力（`example.com` だけでもOK）。URLじゃない言葉を入れると DuckDuckGo で検索
- URLを直接打つなら：`https://<あなたのworker>/p/https://example.com/`
- セーフモード：`/p/` を `/s/` に変えるだけ

検索エンジンを変えたいときは、環境変数 `SEARCH_URL` に `https://search.brave.com/search?q=` などを入れてね。

## 無料枠の目安

Cloudflare Workers 無料プラン：**1日10万リクエスト**、1リクエストあたりCPU時間10ms。
1ページ表示で画像やCSSなど数十リクエスト使うので、個人で使うぶんには十分だよ。
（動画サイトをずっと見るような使い方は向いてないかも）

## 苦手なこと（軽量方式なので）

- `location.href = "https://別サイト"` のようにJSが**絶対URLで**移動すると、プロキシから外れることがある
- `location.hostname` を見て動作を変えるサイト、強力なBot対策（Cloudflare Turnstile・reCAPTCHAなど）があるサイト
- Googleログインなど大事なアカウントのログイン（**プロキシ経由でのログインはおすすめしないよ**）
- YouTube などの重い動画

もっと完璧な互換性が欲しい場合は、JSそのものを書き換える Ultraviolet / Scramjet 系の方式が必要になるけど、そのぶん重くなるよ。

## ファイル構成

```
src/index.js          … Worker本体（ルーティング・ヘッダー処理・HTML/CSS書き換え）
src/inject.client.js  … 標準モードでページに差し込むスクリプト
src/pages.js          … ホーム・ログイン・エラー・ツールバーの画面
dist/worker.js        … 貼り付け用の1ファイル版（自動生成）
scripts/build-single.mjs … 1ファイル版を作るスクリプト
wrangler.toml         … Cloudflare Workers の設定
```

## ライセンス

MIT
