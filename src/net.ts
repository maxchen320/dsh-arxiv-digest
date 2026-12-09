/**
 * 网络层：
 *  - 外网（arXiv）：本机为认证代理环境，Node 直连不可用；
 *    通过系统自带 Windows PowerShell 5.1 调用 scripts/http-fetch.ps1，
 *    IWR 自动使用系统代理与登录凭据。
 *  - LLM：内网 OpenAI 兼容端点，Node 原生 fetch 直连。
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SCRIPTS_DIR = path.resolve(__dirname, '..', 'scripts');
const FETCH_PS1 = path.join(SCRIPTS_DIR, 'http-fetch.ps1');

export function resolvePowerShell(): string {
  const candidates = [
    process.env.DIGEST_PWSH,
    'C:\\Program Files\\PowerShell\\7\\pwsh.exe',
    path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    'powershell.exe',
  ].filter((p): p is string => !!p);
  for (const c of candidates) {
    try {
      if (c.endsWith('.exe') && fs.existsSync(c)) return c;
      if (c === 'powershell.exe') return c; // System32 必有
    } catch {
      /* continue */
    }
  }
  return 'powershell.exe';
}

function runPowerShell(args: string[], timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const ps = resolvePowerShell();
    const child = spawn(ps, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', FETCH_PS1, ...args], {
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error('PowerShell 抓取超时（' + Math.round(timeoutMs / 1000) + 's）'));
    }, timeoutMs);
    child.stdout.on('data', (d: Buffer) => { stdout += d.toString('utf8'); });
    child.stderr.on('data', (d: Buffer) => { stderr += d.toString('utf8'); });
    child.on('error', (e) => { clearTimeout(timer); reject(e); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(stdout.trim());
      else reject(new Error('http-fetch 失败(code ' + code + '): ' + stderr.slice(0, 400)));
    });
  });
}

/** 抓取文本内容（HTML/XML），返回 UTF-8 文本 */
export async function psFetchText(url: string, timeoutMs = 180_000): Promise<string> {
  const out = path.join(os.tmpdir(), 'arxiv-digest-fetch-' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.out');
  try {
    await runPowerShell(['-Mode', 'text', '-Url', url, '-OutFile', out], timeoutMs);
    return fs.readFileSync(out, 'utf8');
  } finally {
    try { fs.unlinkSync(out); } catch { /* ignore */ }
  }
}

/** 下载二进制（PDF 等） */
export async function psDownload(url: string, outFile: string, timeoutMs = 240_000): Promise<void> {
  await runPowerShell(['-Mode', 'binary', '-Url', url, '-OutFile', outFile], timeoutMs);
}

/* ------------------------------------------------------------------ */
/* LLM（内网 OpenAI 兼容端点）                                          */
/* ------------------------------------------------------------------ */

export interface ChatMessage { role: 'system' | 'user' | 'assistant'; content: string }

export function llmConfig() {
  return {
    baseURL: process.env.DIGEST_LLM_BASE_URL ?? 'http://10.90.148.208:8102/v1',
    model: process.env.DIGEST_LLM_MODEL ?? '/models/GLM-5.3-Flash',
    apiKey: process.env.DIGEST_LLM_API_KEY ?? '',
    timeoutMs: Number(process.env.DIGEST_LLM_TIMEOUT_MS ?? 300_000),
  };
}

export async function llmChat(messages: ChatMessage[], opts?: { maxTokens?: number; temperature?: number; timeoutMs?: number }): Promise<string> {
  const cfg = llmConfig();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts?.timeoutMs ?? cfg.timeoutMs);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (cfg.apiKey) headers.Authorization = 'Bearer ' + cfg.apiKey;
    const resp = await fetch(cfg.baseURL + '/chat/completions', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: cfg.model,
        messages,
        max_tokens: opts?.maxTokens ?? 8000,
        temperature: opts?.temperature ?? 0.3,
      }),
      signal: controller.signal,
    });
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      throw new Error('LLM HTTP ' + resp.status + ': ' + text.slice(0, 300));
    }
    const json = (await resp.json()) as {
      choices?: { message?: { content?: string; reasoning_content?: string } }[];
    };
    const content = json.choices?.[0]?.message?.content ?? '';
    if (!content.trim()) {
      const reasoning = json.choices?.[0]?.message?.reasoning_content ?? '';
      throw new Error('LLM 返回空 content（reasoning ' + reasoning.length + ' 字符被截断，请增大 maxTokens）');
    }
    return content;
  } finally {
    clearTimeout(timer);
  }
}

/** 从模型输出中稳健提取 JSON 对象 */
export function extractJson(text: string): unknown {
  let t = text.trim();
  t = t.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start >= 0 && end > start) t = t.slice(start, end + 1);
  return JSON.parse(t);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
