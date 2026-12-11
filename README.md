# 漢字クイズ

出会った漢字を登録して、読みをクイズで練習するWebアプリです（留学生向け・個人プロジェクト）。

## 機能
- 漢字カードの登録・一覧・編集・削除（削除の前に確認）
- クイズ（漢字を見て読みを入力→正解・不正解、今日の正答率）
- 級（N5〜N1）での絞り込み、間違えた漢字だけの「苦手モード」
- AIで入力（漢字を打って「AIで入力」を押すと、読み・意味・級・例文が入る。Cloudflare Workers AI を使用。公開後だけ動く）
- 入力チェック（漢字は1〜4文字の漢字のみ、読みはひらがなのみ、意味は30文字まで）

## データの保存
ブラウザの localStorage に保存します。別の端末では見えません。ブラウザのデータを削除すると消えます。
名前や住所などの個人情報は保存しません。

## 動かし方
```
npm install
npm run dev      # 開発
npm run build    # dist に出力
```

## AI機能のしくみ
ブラウザ → `/api/explain`（`worker/index.js`）→ Workers AI。APIキーもトークンも使いません。
`notebook/kanji_ai_test.ipynb` で、同じプロンプトを先にPythonで試せます（`env.example` を `.env` にコピーして使う。`.env` はGitHubに上げない）。

## 公開（Cloudflare）
GitHubにpushし、Cloudflare の Workers & Pages で「Import a repository」。
Build command: `npm run build` ／ Deploy command: `npx wrangler deploy` ／ Worker名: `kanji-quiz`（wrangler.jsonc の name と同じ）

## 使っているもの
React 18 / Vite 5 / Cloudflare Workers + Workers AI（@cf/meta/llama-3.1-8b-instruct）

※ 無料枠は1日10,000ニューロン。URLは広く公開せず、クラスの中だけで共有する。
