/**
 * arXiv 检索层：根据订阅配置构建查询 → 调用 export.arxiv.org Atom API → 解析条目。
 * 查询语法：https://arxiv.org/help/api/user-manual
 */
import { psFetchText, sleep } from './net.js';
import type { SubscriptionConfig } from './presets.js';
import { findAuthor, findDomain } from './presets.js';

export interface ArxivEntry {
  arxivId: string;
  title: string;
  summary: string;
  authors: string[];
  primaryCategory: string;
  categories: string[];
  published: string;
  updated: string;
  absUrl: string;
  pdfUrl: string;
  /** PDF 提取的全文（pipeline 内部填充，不持久化到检索结果） */
  fullText?: string;
}

export interface ArxivQuery { label: string; url: string }

function enc(s: string): string {
  return encodeURIComponent(s);
}

/** arXiv API search_query 编码：冒号/括号/AND/OR 保持字面，引号→%22，空格→+ */
function encQuery(q: string): string {
  return q.replace(/"/g, '%22').replace(/ /g, '+');
}

function keywordGroup(keywords: string[]): string {
  const parts = keywords.slice(0, 10).map((kw) => `(abs:${enc('"' + kw + '"')} OR ti:${enc('"' + kw + '"')})`);
  return '(' + parts.join(' OR ') + ')';
}

function categoryGroup(categories: string[]): string {
  return '(' + categories.map((c) => 'cat:' + c).join(' OR ') + ')';
}

function apiQuery(query: string, maxResults: number): string {
  return 'https://export.arxiv.org/api/query?search_query=' + encQuery(query)
    + '&sortBy=submittedDate&sortOrder=descending&max_results=' + maxResults;
}

/** 由订阅配置构建检索查询：每个已选领域一条、每位学者一条 */
export function buildQueries(config: SubscriptionConfig, perQuery = 12): ArxivQuery[] {
  const queries: ArxivQuery[] = [];
  for (const id of config.domains) {
    const d = findDomain(id);
    if (!d) continue;
    const parts: string[] = [];
    if (d.categories.length) parts.push(categoryGroup(d.categories));
    if (d.keywords.length) parts.push(keywordGroup(d.keywords));
    if (parts.length) {
      queries.push({ label: '领域:' + d.label, url: apiQuery(parts.join(' AND '), perQuery) });
    }
  }
  for (const cd of config.customDomains) {
    if (!cd.keywords.length && !cd.categories.length) continue;
    const parts: string[] = [];
    if (cd.categories.length) parts.push(categoryGroup(cd.categories));
    if (cd.keywords.length) parts.push(keywordGroup(cd.keywords));
    queries.push({ label: '自定义:' + cd.label, url: apiQuery(parts.join(' AND '), perQuery) });
  }
  for (const id of config.authors) {
    const a = findAuthor(id);
    if (!a) continue;
    queries.push({ label: '学者:' + a.name, url: apiQuery('au:' + enc('"' + a.name + '"'), 10) });
  }
  for (const name of config.customAuthors) {
    queries.push({ label: '自定义学者:' + name, url: apiQuery('au:' + enc('"' + name + '"'), 10) });
  }
  return queries;
}

/** 按 id 精确获取（调试/强制指定论文用） */
export function buildIdQuery(id: string): ArxivQuery {
  return { label: '指定:' + id, url: 'https://export.arxiv.org/api/query?id_list=' + enc(id) + '&max_results=1' };
}

/* ---------------- Atom 解析 ---------------- */

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, '&');
}

function tagText(block: string, tag: string): string {
  const m = block.match(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>', 'i'));
  return m ? decodeEntities(m[1] ?? '').replace(/\s+/g, ' ').trim() : '';
}

function allTagText(block: string, tag: string): string[] {
  const out: string[] = [];
  const re = new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>', 'gi');
  let m: RegExpExecArray | null;
  while ((m = re.exec(block)) !== null) out.push(decodeEntities(m[1] ?? '').replace(/\s+/g, ' ').trim());
  return out;
}

export function parseAtom(xml: string): ArxivEntry[] {
  const entries: ArxivEntry[] = [];
  const seen = new Set<string>();
  const re = /<entry>([\s\S]*?)<\/entry>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    const block = m[1];
    if (!block) continue;
    const idUrl = tagText(block, 'id');
    const idMatch = idUrl.match(/abs\/([\w.\-]+)/);
    if (!idMatch || !idMatch[1]) continue;
    const fullId = idMatch[1];              // 2612.11687v1
    const baseId = fullId.replace(/v\d+$/, '');
    if (seen.has(baseId)) continue;
    seen.add(baseId);
    const primary = block.match(/<arxiv:primary_category[^>]*term="([^"]+)"/);
    const categories: string[] = [];
    const catRe = /<category[^>]*term="([^"]+)"/g;
    let cm: RegExpExecArray | null;
    while ((cm = catRe.exec(block)) !== null) categories.push(cm[1] ?? '');
    entries.push({
      arxivId: baseId,
      title: tagText(block, 'title'),
      summary: tagText(block, 'summary'),
      authors: allTagText(block, 'name'),
      primaryCategory: primary?.[1] ?? categories[0] ?? '',
      categories,
      published: tagText(block, 'published'),
      updated: tagText(block, 'updated'),
      absUrl: 'https://arxiv.org/abs/' + baseId,
      pdfUrl: 'https://arxiv.org/pdf/' + baseId,
    });
  }
  return entries;
}

/** 执行一组查询（串行 + arXiv 礼貌限速 3s），合并去重 */
export async function runQueries(queries: ArxivQuery[], log?: (s: string) => void): Promise<ArxivEntry[]> {
  const byId = new Map<string, ArxivEntry>();
  for (let i = 0; i < queries.length; i++) {
    const q = queries[i];
    if (!q) continue;
    try {
      if (log) log('[' + (i + 1) + '/' + queries.length + '] ' + q.label + ' 检索中…');
      const xml = await psFetchText(q.url);
      const entries = parseAtom(xml);
      if (log) log('    -> ' + entries.length + ' 条');
      for (const e of entries) if (!byId.has(e.arxivId)) byId.set(e.arxivId, e);
    } catch (e) {
      if (log) log('    ! 查询失败: ' + (e instanceof Error ? e.message : String(e)));
    }
    if (i < queries.length - 1) await sleep(5000);
  }
  return [...byId.values()];
}

/** 启发式相关分：标题/摘要关键词命中 + 订阅学者匹配 */
export function heuristicScore(entry: ArxivEntry, config: SubscriptionConfig): {
  score: number;
  matchedDomains: string[];
  matchedAuthors: string[];
} {
  const hay = (entry.title + ' ' + entry.summary).toLowerCase();
  let score = 0;
  const matchedDomains: string[] = [];
  for (const id of config.domains) {
    const d = findDomain(id);
    if (!d) continue;
    let hits = 0;
    for (const kw of d.keywords) if (hay.includes(kw.toLowerCase())) hits++;
    const catHit = d.categories.some((c) => entry.categories.includes(c));
    if (hits > 0 || catHit) matchedDomains.push(id);
    score += Math.min(hits, 4) * 2 + (catHit ? 1 : 0);
  }
  for (const cd of config.customDomains) {
    const hits = cd.keywords.filter((kw) => hay.includes(kw.toLowerCase())).length;
    if (hits > 0) {
      score += Math.min(hits, 4) * 2;
      matchedDomains.push('custom:' + cd.label);
    }
  }
  const matchedAuthors: string[] = [];
  const authorLower = entry.authors.map((a) => a.toLowerCase());
  for (const id of config.authors) {
    const a = findAuthor(id);
    if (!a) continue;
    if (authorLower.some((x) => x.includes(a.name.toLowerCase()))) {
      matchedAuthors.push(id);
      score += 8;
    }
  }
  for (const name of config.customAuthors) {
    if (authorLower.some((x) => x.includes(name.toLowerCase()))) {
      matchedAuthors.push('custom:' + name);
      score += 8;
    }
  }
  return { score, matchedDomains, matchedAuthors };
}
