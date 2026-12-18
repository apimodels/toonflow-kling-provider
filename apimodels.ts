type MediaInput =
  | { type: "url"; url: string; mimeType?: string; name?: string }
  | { type: "base64"; data: string; mimeType: string; name?: string }
  | { type: "binary"; data: Uint8Array; mimeType: string; name?: string };

type MediaAsset = MediaInput & { mediaType: "image" | "video" | "audio" };
type TaskData = { [key: string]: null | boolean | number | string | TaskData[] | { [key: string]: TaskData } };

type Context = {
  config: { apiKey?: string };
  signal?: AbortSignal;
  saveTaskData?: (data: TaskData) => Promise<void>;
  tool: {
    fetch: typeof globalThis.fetch;
    errorMessage: (value: unknown) => string;
  };
};

type ImageRequest = {
  model: string;
  prompt: string;
  images?: MediaInput[];
  mask?: MediaInput;
  n?: number;
  ratio?: string;
  size?: string;
  quality?: string;
  outputFormat?: string;
  other?: Record<string, unknown>;
};

type VideoRequest = {
  model: string;
  prompt: string;
  mode?: unknown;
  images?: MediaInput[];
  videos?: MediaInput[];
  audios?: MediaInput[];
  firstFrame?: MediaInput;
  lastFrame?: MediaInput;
  duration?: number;
  ratio?: string;
  resolution?: string;
  generateAudio?: boolean;
  watermark?: boolean;
  other?: Record<string, unknown>;
};

type PriceRequest = {
  type: "image" | "video" | "audio";
  model: string;
  n?: number;
  size?: string;
  duration?: number;
  resolution?: string;
};

const BASE_URL = "https://api.apimodels.app/v1";

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new Error("操作已取消"));
      return;
    }
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(signal?.reason ?? new Error("操作已取消"));
    }
    if (signal) signal.addEventListener("abort", onAbort, { once: true });
  });
}

async function ensurePublicUrl(ctx: Context, apiKey: string, item: MediaInput): Promise<string> {
  if (item.type === "url") return item.url;
  let bytes: Uint8Array;
  let mime = item.mimeType || "application/octet-stream";
  if (item.type === "base64") {
    const clean = item.data.replace(/^data:[^;]+;base64,/, "");
    bytes = Uint8Array.from(Buffer.from(clean, "base64"));
  } else {
    bytes = item.data;
  }
  const ext = mime.split("/")[1]?.split(";")[0]?.replace("jpeg", "jpg") || "bin";
  const filename = item.name || `toonflow_${Date.now()}.${ext}`;
  const boundary = `----ToonflowApimodels${Date.now().toString(16)}`;
  const enc = new TextEncoder();
  const head = enc.encode(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mime}\r\n\r\n`
  );
  const tail = enc.encode(`\r\n--${boundary}--\r\n`);
  const body = new Blob([head, bytes, tail]);

  const res = await ctx.tool.fetch(`${BASE_URL}/files`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": `multipart/form-data; boundary=${boundary}`,
    },
    body,
    signal: ctx.signal,
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const data = (json.data ?? json) as Record<string, unknown>;
  const url = String(data.publicUrl ?? data.url ?? "").trim();
  if (!res.ok || !url) {
    throw new Error(`上传参考素材失败：${ctx.tool.errorMessage(json) || `HTTP ${res.status}`}`);
  }
  return url;
}

async function pollTask(
  ctx: Context,
  apiKey: string,
  kind: "images" | "video",
  taskId: string,
  mediaType: "image" | "video"
): Promise<MediaAsset[]> {
  const endpoint = `${BASE_URL}/${kind}/generations?task_id=${encodeURIComponent(taskId)}`;
  const deadline = Date.now() + 30 * 60 * 1000;

  while (Date.now() < deadline) {
    ctx.signal?.throwIfAborted();
    const res = await ctx.tool.fetch(endpoint, {
      method: "GET",
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: ctx.signal,
    });
    if (!res.ok && ![429, 500, 502, 503, 504].includes(res.status)) {
      const errBody = await res.text().catch(() => "");
      throw new Error(`查询任务状态失败（HTTP ${res.status}）：${ctx.tool.errorMessage(errBody)}`);
    }
    if (res.ok) {
      const json = (await res.json()) as Record<string, unknown>;
      const data = (json.data ?? json) as Record<string, unknown>;
      const state = String(data.state ?? data.status ?? "").toLowerCase();
      if (state === "completed" || state === "succeeded") {
        const urls = Array.isArray(data.resultUrls) ? data.resultUrls : [];
        const assets: MediaAsset[] = urls
          .filter((u): u is string => typeof u === "string" && u.startsWith("http"))
          .map((u) => ({ mediaType, type: "url", url: u }));
        if (!assets.length) {
          throw Object.assign(new Error("任务完成但未返回媒体地址"), { code: "MEDIA_TASK_FAILED" });
        }
        return assets;
      }
      if (["failed", "error", "cancelled", "canceled", "expired"].includes(state)) {
        const reason = ctx.tool.errorMessage(data.failMsg ?? data.failCode ?? json.msg ?? "生成失败（未扣费）");
        throw Object.assign(new Error(`生成失败（失败不扣费）：${reason}`), { code: "MEDIA_TASK_FAILED" });
      }
    }
    await sleep(5000, ctx.signal);
  }
  throw new Error(`等待超时（任务 ${taskId} 仍在后台运行，可在历史中恢复等待）`);
}

export default {
  id: "apimodels",
  label: "APIMODELS (Kling 4.5 / Kling 4.0 / Nano Banana 3 / Wan 4.0)",
  version: "3.0.0",
  readme:
    "APIMODELS (https://apimodels.app) 一站式 AI 漫剧/动态漫/短剧多模态供应商：单一按量美元余额（$10 起充、新号赠 $0.20 体验金、无 31 天积分清零、失败任务计 $0.00）直连 Kling 4.5（3-45秒 2D动漫作画与长镜头 · $0.04165/秒 480p样片试镜 · 14天内输入 [upgrade:taskId] 原帧升格 1080p 省 64%）、Kling 4.0、Kling 4.0 Flash、Kling 3.0 动作控制、Kling 对口型、Kling 5分钟数字人、Nano Banana 3（1K $0.02起）与阿里 HappyWan 45秒长镜头。密钥获取：https://apimodels.app/console/api-keys",
  rules: [
    {
      type: "input",
      field: "apiKey",
      title: "APIMODELS API Key",
      value: "",
      props: { type: "password", showPassword: true, autocomplete: "off", placeholder: "sk-..." },
      validate: [{ required: true, message: "请填写 APIMODELS API Key（https://apimodels.app/console/api-keys）" }],
    },
  ],
  models: [
    {
      id: "nano-banana-3",
      label: "Nano Banana 3 (1K $0.02 · 2K $0.03 · 4K $0.06 · 8K $0.10)",
      type: "image",
      mode: ["text", "singleImage", "multiReference"],
      imageSizes: ["1K", "2K", "4K", "8K"],
      imageRatios: ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "21:9"],
    },
    {
      id: "kling-image-4.0",
      label: "Kling Image 4.0 (2K $0.0628 · 4K $0.0942 · 8K $0.157)",
      type: "image",
      mode: ["text", "singleImage", "multiReference"],
      imageSizes: ["2K", "4K", "8K"],
      imageRatios: ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "21:9"],
    },
    {
      id: "kling-4.5",
      label: "Kling 4.5 (3-45s 2D动漫作画/长镜头 · $0.04165/s 480p样片 · $0.16745/s 1080p)",
      type: "video",
      audio: true,
      mode: ["text", "singleImage", "endFrameOptional"],
      durationResolutionMap: [
        { duration: [3, 5, 8, 10, 15, 20, 30, 45], resolution: ["480p", "1080p"] },
      ],
    },
    {
      id: "kling-4.0",
      label: "Kling 4.0 (3-30s 音画同出 · $0.157/s 720p · $0.235/s 1080p)",
      type: "video",
      audio: true,
      mode: ["text", "singleImage", "endFrameOptional", ["imageReference:10", "videoReference:5"]],
      durationResolutionMap: [
        { duration: [3, 5, 8, 10, 15, 20, 30], resolution: ["720p", "1080p"] },
      ],
    },
    {
      id: "kling-4.0-flash",
      label: "Kling 4.0 Flash (3-20s 音画同出 · $0.094/s 720p)",
      type: "video",
      audio: true,
      mode: ["text", "singleImage", ["imageReference:10", "videoReference:5"]],
      durationResolutionMap: [
        { duration: [3, 5, 8, 10, 15, 20], resolution: ["720p"] },
      ],
    },
    {
      id: "kling-3.0-motion-control",
      label: "Kling 3.0 动作控制 (1张角色图 + 1段动作视频 · $0.10/s)",
      type: "video",
      mode: [["imageReference:1", "videoReference:1"]],
      durationResolutionMap: [
        { duration: [5, 10, 15, 30], resolution: ["720p", "1080p"] },
      ],
    },
    {
      id: "kling-lip-sync",
      label: "Kling AI 对口型 (1段原视频 + 1段新配音 · $0.067/5s)",
      type: "video",
      mode: [["videoReference:1", "audioReference:1"]],
    },
    {
      id: "kling-avatar",
      label: "Kling AI 数字人 (1张人像 + 最长300秒音频 · $0.054/s)",
      type: "video",
      mode: [["imageReference:1", "audioReference:1"]],
      durationResolutionMap: [
        { duration: [10, 30, 60, 120, 300], resolution: ["720p", "1080p"] },
      ],
    },
    {
      id: "happywan",
      label: "HappyWan / 万相 4.0 (2-45s 一镜到底有声 · $0.05/s起)",
      type: "video",
      audio: true,
      mode: ["text", "singleImage", "endFrameOptional", ["imageReference:10", "videoReference:5", "audioReference:5"]],
      durationResolutionMap: [
        { duration: [5, 10, 15, 30, 45], resolution: ["480P", "720P", "1080P"] },
      ],
    },
  ],

  async getPrice(this: Context, request: PriceRequest) {
    const n = request.n ?? 1;
    if (request.type === "image") {
      if (request.model === "nano-banana-3") {
        const table: Record<string, number> = { "1K": 0.02, "2K": 0.03, "4K": 0.06, "8K": 0.1 };
        const unit = table[request.size || "1K"] ?? 0.02;
        return { price: `$${(unit * n).toFixed(3)}`, tips: "失败不扣费 ($0.00)" };
      }
      if (request.model === "kling-image-4.0") {
        const table: Record<string, number> = { "2K": 0.0628, "4K": 0.0942, "8K": 0.157 };
        const unit = table[request.size || "2K"] ?? 0.0628;
        return { price: `$${(unit * n).toFixed(4)}`, tips: "+$0.00314/参考图" };
      }
    }
    if (request.type === "video") {
      const sec = request.duration ?? 5;
      const res = (request.resolution || "720p").toLowerCase();
      if (request.model === "kling-4.5" || request.model === "kling-4.5-preview") {
        const rate = res === "480p" ? 0.065 : 0.25;
        return {
          price: `$${(sec * rate).toFixed(3)}`,
          tips: res === "480p" ? "480p样片试镜，输入 [upgrade:任务ID] 原帧升1080p" : "1080p含44.1kHz原生立体声，失败 $0",
        };
      }
      if (request.model === "kling-4.0") {
        const rate = res === "1080p" ? 0.235 : 0.157;
        return { price: `$${(sec * rate).toFixed(3)}`, tips: "含同轨原生声音，失败 $0" };
      }
      if (request.model === "kling-4.0-flash") {
        return { price: `$${(sec * 0.094).toFixed(3)}`, tips: "720p 音画同出，失败 $0" };
      }
      if (request.model === "kling-3.0-motion-control") {
        const rate = res === "1080p" ? 0.15 : 0.1;
        return { price: `$${(sec * rate).toFixed(2)}`, tips: "按参考动作视频秒数计费" };
      }
      if (request.model === "kling-lip-sync") {
        return { price: "$0.067 / 5s", tips: "按原视频每 5 秒计费（含免费人脸识别）" };
      }
      if (request.model === "kling-avatar") {
        const rate = res === "1080p" ? 0.11 : 0.054;
        return { price: `$${(sec * rate).toFixed(3)}`, tips: "按驱动音频向上取整秒数计费" };
      }
      if (request.model === "happywan") {
        const rate = res === "1080p" ? 0.2 : res === "480p" ? 0.05 : 0.1;
        return { price: `$${(sec * rate).toFixed(2)}`, tips: "支持最长 45 秒单镜直出" };
      }
    }
    return null;
  },

  async generateImage(this: Context, request: ImageRequest): Promise<MediaAsset[]> {
    this.signal?.throwIfAborted();
    const apiKey = this.config.apiKey?.trim();
    if (!apiKey) throw new Error("请先填写 APIMODELS API Key");
    if (!request.prompt?.trim()) throw new Error("图片提示词不能为空");

    const payload: Record<string, unknown> = {
      model: request.model,
      prompt: request.prompt.trim(),
      async: true,
      response_format: "url",
    };
    if (request.n && request.n > 1) payload.num_images = request.n;
    if (request.ratio) payload.aspect_ratio = request.ratio;
    if (request.size) payload.resolution = request.size;
    if (request.outputFormat) payload.output_format = request.outputFormat;

    if (request.images?.length) {
      const urls: string[] = [];
      for (const img of request.images) {
        urls.push(await ensurePublicUrl(this, apiKey, img));
      }
      payload.image_urls = urls;
    }
    if (request.mask) {
      payload.mask_url = await ensurePublicUrl(this, apiKey, request.mask);
    }

    const res = await this.tool.fetch(`${BASE_URL}/images/generations`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: this.signal,
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const data = (json.data ?? json) as Record<string, unknown>;
    const taskId = String(data.taskId ?? data.task_id ?? "").trim();
    if (!res.ok || !taskId) {
      throw new Error(`提交生图任务失败：${this.tool.errorMessage(json) || `HTTP ${res.status}`}`);
    }
    await this.saveTaskData?.({ kind: "images", mediaType: "image", taskId });
    return await pollTask(this, apiKey, "images", taskId, "image");
  },

  async generateVideo(this: Context, request: VideoRequest): Promise<MediaAsset[]> {
    this.signal?.throwIfAborted();
    const apiKey = this.config.apiKey?.trim();
    if (!apiKey) throw new Error("请先填写 APIMODELS API Key");

    const model = request.model;
    const payload: Record<string, unknown> = { model };

    if (model === "kling-lip-sync") {
      if (!request.videos?.length || !request.audios?.length) {
        throw new Error("Kling 对口型需要同时提供 1 段原视频与 1 段配音音频");
      }
      payload.video_url = await ensurePublicUrl(this, apiKey, request.videos[0]);
      payload.audio_url = await ensurePublicUrl(this, apiKey, request.audios[0]);
    } else if (model === "kling-avatar") {
      const portrait = request.firstFrame ?? request.images?.[0];
      if (!portrait || !request.audios?.length) {
        throw new Error("Kling 数字人需要同时提供 1 张人像图片与 1 段驱动音频");
      }
      payload.image_url = await ensurePublicUrl(this, apiKey, portrait);
      payload.audio_url = await ensurePublicUrl(this, apiKey, request.audios[0]);
      payload.mode = (request.resolution || "720p").toLowerCase() === "1080p" ? "pro" : "std";
      if (request.prompt?.trim()) payload.prompt = request.prompt.trim();
    } else if (model === "kling-3.0-motion-control") {
      const charImg = request.firstFrame ?? request.images?.[0];
      if (!charImg || !request.videos?.length) {
        throw new Error("Kling 动作控制需要同时提供 1 张角色图片与 1 段动作参考视频");
      }
      payload.input_urls = [await ensurePublicUrl(this, apiKey, charImg)];
      payload.video_urls = [await ensurePublicUrl(this, apiKey, request.videos[0])];
      payload.mode = (request.resolution || "720p").toLowerCase() === "1080p" ? "1080p" : "720p";
      payload.character_orientation = "video";
      if (request.prompt?.trim()) payload.prompt = request.prompt.trim();
    } else if (model === "kling-4.5" || model === "kling-4.5-preview") {
      const rawPrompt = (request.prompt || "").trim();
      const upgradeMatch = rawPrompt.match(/^\[?upgrade\s*:\s*([A-Za-z0-9_-]+)\]?$/i);
      const explicitDraftId =
        typeof request.other?.draft_task_id === "string"
          ? request.other.draft_task_id.trim()
          : upgradeMatch?.[1] || "";

      if (explicitDraftId) {
        payload.draft_task_id = explicitDraftId;
      } else {
        const firstInput = request.firstFrame ?? request.images?.[0];
        if (!rawPrompt && !firstInput && !request.lastFrame) {
          throw new Error("Kling 4.5 需要填写提示词、传入首尾帧图片，或输入 [upgrade:草稿taskId] 升格 1080p");
        }
        if (rawPrompt) payload.prompt = rawPrompt;
        if (request.duration) payload.duration = request.duration;
        payload.resolution = (request.resolution || "480p").toLowerCase() === "1080p" ? "1080p" : "480p";
        if (firstInput) {
          payload.first_frame_url = await ensurePublicUrl(this, apiKey, firstInput);
        }
        if (request.lastFrame) {
          payload.last_frame_url = await ensurePublicUrl(this, apiKey, request.lastFrame);
        }
        if (!firstInput && !request.lastFrame && request.ratio) {
          payload.aspect_ratio = request.ratio;
        }
      }
    } else {
      if (!request.prompt?.trim()) throw new Error("视频提示词不能为空");
      payload.prompt = request.prompt.trim();
      if (request.duration) payload.duration = request.duration;
      if (request.resolution) payload.resolution = request.resolution;
      if (request.firstFrame) {
        payload.first_frame_url = await ensurePublicUrl(this, apiKey, request.firstFrame);
      }
      if (request.lastFrame) {
        payload.last_frame_url = await ensurePublicUrl(this, apiKey, request.lastFrame);
      }
      if (!request.firstFrame && request.ratio) {
        payload.aspect_ratio = request.ratio;
      }
      if (request.images?.length) {
        const imgUrls: string[] = [];
        for (const img of request.images) imgUrls.push(await ensurePublicUrl(this, apiKey, img));
        payload[model.startsWith("kling-4.0") ? "image_urls" : "reference_image_urls"] = imgUrls;
      }
      if (request.videos?.length) {
        const vidUrls: string[] = [];
        for (const v of request.videos) vidUrls.push(await ensurePublicUrl(this, apiKey, v));
        payload[model.startsWith("kling-4.0") ? "video_urls" : "reference_video_urls"] = vidUrls;
      }
      if (request.audios?.length) {
        const audUrls: string[] = [];
        for (const a of request.audios) audUrls.push(await ensurePublicUrl(this, apiKey, a));
        payload.reference_audio_urls = audUrls;
      }
    }

    const res = await this.tool.fetch(`${BASE_URL}/video/generations`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: this.signal,
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const data = (json.data ?? json) as Record<string, unknown>;
    const taskId = String(data.taskId ?? data.task_id ?? "").trim();
    if (!res.ok || !taskId) {
      throw new Error(`提交视频任务失败：${this.tool.errorMessage(json) || `HTTP ${res.status}`}`);
    }
    await this.saveTaskData?.({ kind: "video", mediaType: "video", taskId });
    return await pollTask(this, apiKey, "video", taskId, "video");
  },

  async resumeTask(this: Context, data: TaskData): Promise<MediaAsset[]> {
    const apiKey = this.config.apiKey?.trim();
    if (!apiKey) throw new Error("请先填写 APIMODELS API Key");
    const taskId = typeof data?.taskId === "string" ? data.taskId.trim() : "";
    const kind = data?.kind === "images" ? "images" : data?.kind === "video" ? "video" : null;
    const mediaType = data?.mediaType === "image" ? "image" : "video";
    if (!taskId || !kind) throw new Error("无效的任务恢复元数据");
    return await pollTask(this, apiKey, kind, taskId, mediaType);
  },
};
