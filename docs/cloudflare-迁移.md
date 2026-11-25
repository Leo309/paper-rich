# 从 Vercel 搬到 Cloudflare Workers

## 为什么要搬

Vercel 免费版（Hobby）条款只允许"非商业、个人用途"。放推广链接（affiliate）或广告就算商业用途，
要升级 Pro（每人每月约 20 美元）。Cloudflare Workers 免费版没有这条限制，而且域名本来就在 Cloudflare。

**用的是 Workers 付费版（每月 5 美元，2026-11-25 已订阅）。** 免费版每次请求只给 10 毫秒 CPU，
而生成一张分享图要 200–300 毫秒，会被掐断、返回空图。付费版每次请求最多 5 分钟 CPU，
每月含 1000 万次请求，这个网站正常用不会超出 5 美元。

## 技术上怎么做的

- 用 Cloudflare 官方推荐的 **vinext**（在 Vite 上重新实现 Next.js），代码基本不用改。
- 新增文件：`vite.config.ts`、`cloudflare.config.ts`、`postcss.config.mjs`、`src/proxy.ts`。
- 原来的 Next.js 命令（`npm run dev`、`npm run build`）照样能用，所以合并前后 Vercel 都不会坏。
- 已在本地的 Workers 运行环境里验证：首页、计算、分享页 `/r`、分享图 `/api/og`（横图和竖图）、
  `sitemap.xml`、`robots.txt`、旧网址跳转、www 跳转（保留分享参数）、GA4 脚本都正常。

**有区别的地方**

- 关掉了 Next.js 的 `cacheComponents`（它在 vinext 里只是实验性支持，开着会要求额外配一个 KV 缓存，
  而本项目根本没有要缓存的数据）。分享页和分享图每次访问由 Worker 现算，很快。
- Cloudflare 的日志已设置为**去掉网址里的参数**，用户输入的金额不会出现在日志里。

## 第一步：先部署到测试网址（不影响正式网站）

1. 打开 Cloudflare 后台 → **Workers & Pages** → **Create** → **Import a repository**
2. 选 GitHub 仓库 `Leo309/paper-rich`
3. 填写：
   - Project name：`paper-rich`
   - Production branch：先填 `claude/project-thread-295yze`（测完、合并后再改成 `main`）
   - Build command：留空
   - Deploy command：`npm run deploy:vinext`
   - GA4 的 ID 已经写在仓库的 `.env.production` 里，不用再填变量
4. 点 **Deploy**，等几分钟，会得到一个 `paper-rich.xxx.workers.dev` 的网址
5. 用手机打开这个网址，算一笔、点分享，看看是否正常。把网址发给我，我也能帮你检查

## 第二步：正式切换（2026-11-25 已完成）

1. 删掉了 `paperrich.app` DNS 里指向 Vercel 的两条 CNAME（`paperrich.app` 和 `www`，
   目标都是 `870b9df76c99ea6e.vercel-dns-017.com`，灰云）
2. 在 Worker `paper-rich` → **Domains** 里加了 `paperrich.app` 和 `www.paperrich.app`
3. 合并 PR，Workers Builds 的 Production branch 改回 `main`
4. 旧网址 `realreturns.skynexdigital.com` **没动**：它仍指向 Vercel，由 Vercel 跳转到
   paperrich.app。所以 Vercel 项目 `paper-rich` 不要删、不要暂停。以后想全搬过来：
   在 `skynexdigital.com` 的 DNS 里删掉 realreturns 那条 CNAME，再在 Worker → Domains 里加上它
   （`src/proxy.ts` 已经会把它跳转到 paperrich.app）

**出问题怎么退回**：Worker → Domains 里删掉两个自定义域名，在 `paperrich.app` 的 DNS 里
把上面两条 CNAME 加回去（灰云），几分钟后就回到 Vercel。
