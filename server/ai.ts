import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

// Two provider modes:
//  - sandbox (default): Perplexity's model proxy, configured by environment.
//  - direct (on Vercel, or AI_PROVIDER_MODE=direct): your own vendor API keys.
export const DIRECT = !!process.env.VERCEL || process.env.AI_PROVIDER_MODE === "direct";

type ModelDef = { id: string; label: string; vendor: string; key: string; model: string; baseURL?: string };
const DEFS: ModelDef[] = [
  { id: "claude_sonnet_5_5", label: "Claude Sonnet 5.5", vendor: "Anthropic", key: "ANTHROPIC_API_KEY", model: process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5" },
  { id: "gpt_5_1", label: "GPT-5.1", vendor: "OpenAI", key: "OPENAI_API_KEY", model: process.env.OPENAI_MODEL || "gpt-5.1" },
  { id: "gemini_3_flash", label: "Gemini 3 Flash", vendor: "Google", key: "GEMINI_API_KEY", model: process.env.GEMINI_MODEL || "gemini-2.5-flash", baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/" },
  { id: "grok_4_3", label: "Grok 4.3", vendor: "xAI", key: "XAI_API_KEY", model: process.env.XAI_MODEL || "grok-4", baseURL: "https://api.x.ai/v1" },
];
// In direct mode, only models with a key are offered, labeled with the real model name in use.
export const MODELS = (DIRECT ? DEFS.filter(d => process.env[d.key]) : DEFS).map(d => ({
  id: d.id,
  label: DIRECT ? `${d.vendor === "OpenAI" ? "ChatGPT" : d.vendor === "Anthropic" ? "Claude" : d.vendor === "Google" ? "Gemini" : "Grok"} (${d.model})` : d.label,
  vendor: d.vendor,
}));
export const DEFAULT_MODEL = MODELS[0]?.id || "claude_sonnet_5_5";

let anthropic: Anthropic | null = null;
let openai: OpenAI | null = null;
const compat: Record<string, OpenAI> = {};
const A = () => (anthropic ||= new Anthropic({ defaultHeaders: { "anthropic-version": "2023-06-01" } }));
const O = () => (openai ||= new OpenAI());

export async function llm(model: string, prompt: string, opts: { system?: string; maxTokens?: number; images?: { media: string; data: string }[] } = {}): Promise<string> {
  const max = opts.maxTokens ?? 1500;
  const def = DEFS.find(d => d.id === model);
  const apiModel = DIRECT && def ? def.model : model;
  if (model.startsWith("claude")) {
    const content: any[] = [];
    for (const im of opts.images || []) content.push({ type: "image", source: { type: "base64", media_type: im.media, data: im.data } });
    content.push({ type: "text", text: prompt });
    const r = await A().messages.create({ model: apiModel, max_tokens: max, system: opts.system, messages: [{ role: "user", content }] });
    return r.content.map((c: any) => (c.type === "text" ? c.text : "")).join("");
  }
  if (DIRECT && def?.baseURL) {
    // Gemini and Grok through their OpenAI-compatible chat endpoints.
    const c = (compat[def.id] ||= new OpenAI({ apiKey: process.env[def.key], baseURL: def.baseURL }));
    const content: any = opts.images?.length
      ? [...opts.images.map(im => ({ type: "image_url", image_url: { url: `data:${im.media};base64,${im.data}` } })), { type: "text", text: prompt }]
      : prompt;
    const messages: any[] = [];
    if (opts.system) messages.push({ role: "system", content: opts.system });
    messages.push({ role: "user", content });
    const r: any = await c.chat.completions.create({ model: apiModel, messages, max_tokens: Math.max(max, 800) } as any);
    return r.choices?.[0]?.message?.content ?? "";
  }
  const input: any = opts.images?.length
    ? [{ role: "user", content: [...opts.images.map(im => ({ type: "input_image", image_url: `data:${im.media};base64,${im.data}` })), { type: "input_text", text: prompt }] }]
    : prompt;
  const r: any = await O().responses.create({ model: apiModel, input, instructions: opts.system, max_output_tokens: Math.max(max, 800) } as any);
  return r.output_text ?? "";
}

export function parseJson<T = any>(s: string): T | null {
  const m = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = (m ? m[1] : s).trim();
  const start = body.search(/[\[{]/);
  if (start < 0) return null;
  const open = body[start], close = open === "{" ? "}" : "]";
  const end = body.lastIndexOf(close);
  try { return JSON.parse(body.slice(start, end + 1)); } catch { return null; }
}

// Image generation via the platform media SDK (Python helper).
export const DATA_DIR = process.env.DATA_DIR || (process.env.VERCEL ? "/tmp/agentready" : ".");
export const MEDIA_DIR = path.resolve(DATA_DIR, "media");
fs.mkdirSync(MEDIA_DIR, { recursive: true });

export async function generateImage(prompt: string, aspect = "16:9"): Promise<string> {
  const id = crypto.randomBytes(8).toString("hex");
  const out = path.join(MEDIA_DIR, `${id}.png`);
  if (DIRECT) {
    if (!process.env.OPENAI_API_KEY) throw new Error("Image generation needs OPENAI_API_KEY. Upload a staff photo instead.");
    const r: any = await O().images.generate({ model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-1", prompt, size: aspect === "16:9" ? "1536x1024" : "1024x1024" } as any);
    const b64 = r.data?.[0]?.b64_json;
    if (!b64) throw new Error("Image generation returned no image");
    fs.writeFileSync(out, Buffer.from(b64, "base64"));
    return `${id}.png`;
  }
  return new Promise((resolve, reject) => {
    const p = spawn("python3", [path.resolve("server/gen_image.py"), prompt, aspect, out], { env: process.env });
    let err = "";
    p.stderr.on("data", d => (err += d.toString()));
    p.on("close", code => (code === 0 && fs.existsSync(out) ? resolve(`${id}.png`) : reject(new Error(err.slice(-400) || "image generation failed"))));
  });
}

export function saveUpload(dataUrl: string): { file: string; media: string; data: string } {
  const m = dataUrl.match(/^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/);
  if (!m) throw new Error("Unsupported image; use PNG, JPEG or WebP");
  const ext = m[2] === "jpeg" ? "jpg" : m[2];
  const file = `${crypto.randomBytes(8).toString("hex")}.${ext}`;
  fs.writeFileSync(path.join(MEDIA_DIR, file), Buffer.from(m[3], "base64"));
  return { file, media: m[1] === "image/jpg" ? "image/jpeg" : m[1], data: m[3] };
}

export async function fetchImageB64(url: string): Promise<{ media: string; data: string } | null> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch(url, { signal: ctrl.signal, headers: { "User-Agent": "AgentReadyBot/1.0" } });
    clearTimeout(t);
    const type = (r.headers.get("content-type") || "").split(";")[0];
    if (!/image\/(png|jpeg|webp|gif)/.test(type)) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 4_900_000 || buf.length < 2000) return null;
    return { media: type, data: buf.toString("base64") };
  } catch { return null; }
}
