/**
 * 存储层：subscriptions.json / data.json 的读写、校验、原子写入与论文去重。
 *
 * 位置约定：
 *  - subscriptions.json 固定存放在「默认输出目录」（~/Documents/ArxivDigest），
 *    作为插件的家目录配置，改 outputDir 不会丢配置；
 *  - data.json / index.html / assets/ 存放在配置解析出的 outputDir。
 */
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  DEFAULT_SUBSCRIPTION,
  SCHEDULE_OPTIONS,
  TOPK_OPTIONS,
  findAuthor,
  findDomain,
  type SubscriptionConfig,
} from './presets.js';
import type { DigestData, DigestIssue, PaperRecord } from './types.js';

export const SUBSCRIPTIONS_FILE = 'subscriptions.json';
export const DATA_FILE = 'data.json';
export const INDEX_FILE = 'index.html';
export const ASSETS_DIR = 'assets';
export const SERVER_PORT = 18923;
export const SERVER_HOST = '127.0.0.1';

/** 展开 ~ 为用户主目录 */
export function expandHome(p: string): string {
  if (p === '~') return os.homedir();
  if (p.startsWith('~/') || p.startsWith('~\\')) return path.join(os.homedir(), p.slice(2));
  return p;
}

/** 默认输出目录的绝对路径（也是 subscriptions.json 的固定家） */
export function defaultDirAbs(): string {
  return expandHome(DEFAULT_SUBSCRIPTION.outputDir);
}

export function subscriptionsPath(): string {
  return path.join(defaultDirAbs(), SUBSCRIPTIONS_FILE);
}

export function resolveOutputDir(config: SubscriptionConfig): string {
  return expandHome(config.outputDir || DEFAULT_SUBSCRIPTION.outputDir);
}

/* ---------------- 基础 IO ---------------- */

export async function ensureDir(dir: string): Promise<void> {
  await fsp.mkdir(dir, { recursive: true });
  await fsp.mkdir(path.join(dir, ASSETS_DIR), { recursive: true });
}

export async function readTextIfExists(file: string): Promise<string | null> {
  try {
    return await fsp.readFile(file, 'utf8');
  } catch {
    return null;
  }
}

export async function readJson<T>(file: string): Promise<T | null> {
  const text = await readTextIfExists(file);
  if (text === null) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/** 原子写入 JSON：先写 .tmp 再 rename，避免半截文件 */
export async function writeJsonAtomic(file: string, value: unknown): Promise<void> {
  const tmp = file + '.tmp';
  await fsp.writeFile(tmp, JSON.stringify(value, null, 2), 'utf8');
  await fsp.rename(tmp, file);
}

/* ---------------- 配置校验 ---------------- */

function strArray(v: unknown, max = 64): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .map((x) => x.trim())
    .slice(0, max);
}

/** 把任意输入清洗成合法 SubscriptionConfig（不合法字段回退默认值；整体缺失的字段继承默认订阅） */
export function sanitizeConfig(raw: unknown): SubscriptionConfig {
  const r = (raw ?? {}) as Record<string, unknown>;
  const d = DEFAULT_SUBSCRIPTION;

  const domains = r.domains === undefined
    ? [...d.domains]
    : strArray(r.domains).filter((id) => findDomain(id) !== undefined);
  const authors = r.authors === undefined
    ? [...d.authors]
    : strArray(r.authors).filter((id) => findAuthor(id) !== undefined);

  const customDomainsRaw = r.customDomains === undefined
    ? JSON.parse(JSON.stringify(d.customDomains)) as unknown
    : r.customDomains;
  const customDomains = Array.isArray(customDomainsRaw)
    ? customDomainsRaw
      .map((c) => {
        const o = (c ?? {}) as Record<string, unknown>;
        const label = typeof o.label === 'string' ? o.label.trim() : '';
        if (!label) return null;
        return {
          label: label.slice(0, 40),
          keywords: strArray(o.keywords).slice(0, 16),
          categories: strArray(o.categories).slice(0, 8),
        };
      })
      .filter((c): c is { label: string; keywords: string[]; categories: string[] } => c !== null)
      .slice(0, 16)
    : [];

  const scheduleId = typeof r.schedule === 'string' && SCHEDULE_OPTIONS.some((s) => s.id === r.schedule)
    ? (r.schedule as SubscriptionConfig['schedule'])
    : d.schedule;

  const topKRaw = typeof r.topK === 'number' ? Math.round(r.topK) : d.topK;
  const topK = Math.min(Math.max(topKRaw, 1), 20);

  const outputDir = typeof r.outputDir === 'string' && r.outputDir.trim() ? r.outputDir.trim() : d.outputDir;

  return {
    version: 1,
    domains,
    customDomains,
    authors,
    customAuthors: r.customAuthors === undefined ? [...d.customAuthors] : strArray(r.customAuthors, 32),
    topK,
    schedule: scheduleId,
    outputDir,
  };
}

/** 读取配置；文件缺失/损坏时回退默认值并自动落盘 */
export async function loadConfig(): Promise<SubscriptionConfig> {
  const file = subscriptionsPath();
  await ensureDir(defaultDirAbs());
  const raw = await readJson<unknown>(file);
  const config = sanitizeConfig(raw ?? DEFAULT_SUBSCRIPTION);
  if (raw === null || JSON.stringify(raw) !== JSON.stringify(config)) {
    await writeJsonAtomic(file, config);
  }
  return config;
}

export async function saveConfig(config: SubscriptionConfig): Promise<void> {
  await ensureDir(defaultDirAbs());
  await writeJsonAtomic(subscriptionsPath(), config);
}

/* ---------------- data.json ---------------- */

export async function loadData(dir: string): Promise<DigestData> {
  const file = path.join(dir, DATA_FILE);
  const data = await readJson<DigestData>(file);
  if (data && Array.isArray(data.issues) && data.version === 1) return data;
  // 空数据骨架（真实流水线首次运行时也是从这个骨架开始追加）
  const empty: DigestData = { version: 1, mode: 'live', generatedAt: new Date().toISOString(), issues: [] };
  await writeJsonAtomic(file, empty);
  return empty;
}

export async function saveData(dir: string, data: DigestData): Promise<void> {
  data.generatedAt = new Date().toISOString();
  await writeJsonAtomic(path.join(dir, DATA_FILE), data);
}

/** 本地时间戳：issue id 用（2026-12-08-0900） */
export function localStamp(d: Date = new Date()): string {
  const z = (n: number) => (n < 10 ? '0' : '') + n;
  return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes());
}

/** 收集 data 中已出现过的所有论文 arxivId（跨期去重用） */
export function seenPaperIds(data: DigestData): Set<string> {
  const seen = new Set<string>();
  for (const issue of data.issues) {
    for (const p of issue.papers) seen.add(p.arxivId);
  }
  return seen;
}

export interface AppendResult {
  issue: DigestIssue;
  added: PaperRecord[];
  skipped: PaperRecord[];
}

/** 追加一期（写入时按 arxivId 跨期去重），新期插到最前 */
export function appendIssue(data: DigestData, issue: DigestIssue): AppendResult {
  const seen = seenPaperIds(data);
  const added: PaperRecord[] = [];
  const skipped: PaperRecord[] = [];
  for (const p of issue.papers) {
    if (seen.has(p.arxivId)) skipped.push(p);
    else {
      added.push(p);
      seen.add(p.arxivId);
    }
  }
  issue.papers = added;
  data.issues.unshift(issue);
  return { issue, added, skipped };
}
