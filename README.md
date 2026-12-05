# Decision Mirror

Think Deeper. Decide Better.

## 本地執行

```bash
npm install
npm run dev
```

## GitHub Pages 自動部署

本專案已內建 `.github/workflows/deploy.yml` 與相對路徑設定（`vite.config.ts` 中 `base: './'`）。

1. 將專案推送至 GitHub Repository（`main` 或 `master` 分支）。
2. 前往 GitHub Repository 的 **Settings → Pages**。
3. 將 **Build and deployment → Source** 改為 **GitHub Actions**。
4. 之後每次 push，GitHub Actions 會自動建置並發布至 GitHub Pages 網址。

## API 使用說明

- 預設為免金鑰 **Demo 預覽模式**，可體驗完整六階段流程、共構面板、MCDA 比較與一般 AI 對照模式。
- 如需連接真實 LLM，請在網頁右上角「API 設定」選擇 **Google Gemini** 或 **OpenAI 相容**，並輸入自己的 API Key（僅保存於使用者瀏覽器本地 `localStorage`）。
