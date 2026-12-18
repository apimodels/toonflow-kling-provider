# Toonflow v3.0.0 Kling 4.5 (45s 2D Anime Sakuga + Draft-to-1080p), Kling 4.0 & Nano Banana 3 Provider (`apimodels.ts`)

[简体中文说明](./README.zh-CN.md) · [Interactive 2D Anime Studio](https://apimodels.app/kling-4-5-anime) · [60-Episode AI Short-Drama Guide](https://apimodels.app/blog/ai-short-drama-kling-4-0-toonflow-storyboard-guide) · [Next.js Anime SaaS Starter](https://github.com/apimodels/nextjs-kling-4-5-anime-saas-starter)

1-click `v3.0.0` Media Provider file for **[Toonflow](https://github.com/HBAI-Ltd/Toonflow-app)** (open-source AI Short-Drama, Motion-Comic & Anime Infinite Canvas). Import [`apimodels.ts`](./apimodels.ts) in **Toonflow -> Settings -> Media Model -> Add Custom Provider -> Import File** to unlock **Kling 4.5 (`3–45s` 2D Anime Sakuga + `$0.04165/s` 480p Draft -> `draft_task_id` 1080p Master)**, **Kling 4.0**, **Nano Banana 3**, and **HappyWan 45s** from one `$10` pay-as-you-go **[APIMODELS (`apimodels.app`)](https://apimodels.app)** balance (`$0.20` free signup trial credit, `$0.00` on failed tasks, crash-safe `resumeTask` support, and live canvas node price estimation).

## New in `v3.0.0` — Cut 60-Episode AI Anime / Motion-Comic Spend by 64.0%

1. **Stage-1 480p Sample Audition (`$0.04165/s`)**: Select `kling-4.5` at `480p` inside Toonflow canvas nodes (`3s = $0.125`, `15s = $0.625`, `45s = $1.874`) with native 44.1 kHz Japanese/English/Chinese dialogue and zero 3D CGI face drift.
2. **Stage-2 Frame-Locked 1080p Upgrade (`[upgrade:taskId]`)**: Once an episode shot lands, pass `[upgrade:<480p_taskId>]` (or `other.draft_task_id`) within 14 days to render the exact same animation timeline in `1080p` (`$0.16745/s`), cutting 10-take storyboard spend from `$25.12` to `$8.76` (**-64.0%**).

## Models Unlocked Inside Toonflow Canvas Nodes

| Model ID | Canvas Node Type | Pricing on `apimodels.app` | Anime & Short-Drama Storyboard Role |
|---|---|---|---|
| **`kling-4.5`** | **Video (`3–45s` + 44.1 kHz Audio)** | **`$0.04165/s` (480p Draft) · `$0.16745/s` (1080p / Upgrade)** | **2D anime sakuga fight cuts, 45s continuous episodes & 14-day `draft_task_id` promotion** |
| `nano-banana-3` | Image (`1K`–`8K` + RGBA) | **$0.02** (1K) · **$0.03** (2K) · **$0.06** (4K) · **$0.10** (8K) | 4-angle character turnarounds, transparent RGBA layers & props |
| `kling-image-4.0` | Image (`2K`–`8K` + `series`) | **$0.0628** (2K) · **$0.0942** (4K) · **$0.157** (8K) | Multi-frame coherent `series` storyboards & `@Name` elements |
| `kling-4.0` | Video (`3–30s` + Audio) | **$0.157/s** (720p) · **$0.235/s** (1080p) | Multi-image `@subject` / `@voice` reference acting |
| `kling-4.0-flash` | Video (`3–20s` + Audio) | **$0.094/s** (720p) | Fast storyboard pre-vis & 9:16 vertical episodes |
| `kling-3.0-motion-control` | Video (`Image + Video`) | **$0.10/s** (720p) · **$0.15/s** (1080p) | Retarget live-action fight/dance choreography onto anime characters |
| `kling-lip-sync` | Video (`Video + Audio`) | **$0.067 / started 5s** (`$0` face detect) | Re-voice rendered anime/drama shots in EN / JA / ES / PT / KO / ZH |
| `kling-avatar` | Video (`Image + Audio`) | **$0.054/s** (720p) · **$0.11/s** (1080p) | Up to 5-minute expressive narrator / close-up monologues |
| `happywan` | Video (`2–45s` + 70 Refs) | **$0.05/s** (480P) · **$0.10/s** (720P) · **$0.20/s** (1080P) | 3–50 multi-character ensemble scenes & 1080P video editing |

## 60-Second Installation in Toonflow

1. Download [`apimodels.ts`](./apimodels.ts) and claim your API key (`$0.20` free trial credit) at **[apimodels.app/console/api-keys](https://apimodels.app/console/api-keys)**.
2. Open **Toonflow -> Settings (设置) -> Media Model (媒体模型) -> Add Custom Provider (添加自定义供应商)**.
3. Select **File Import (文件导入)** -> choose `apimodels.ts` -> paste your `sk-...` key -> **Save**.
4. In **Settings -> Language Model**, add `https://api.apimodels.app/v1` (OpenAI protocol) with the exact same key so Toonflow's AI Screenwriter Agent and Canvas Media Nodes share one balance.
