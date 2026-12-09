/**
 * 深度解读流水线（阶段 3）：
 *   订阅配置 → arXiv 检索 → 历史去重 → 启发式粗排 → LLM 精选 Top-K
 *   → PDF 下载 → PyMuPDF 原图/全文提取 → LLM 生成结构化深度解读
 *   → 增量写入 data.json（跨期去重，单文件维护）
 *
 * CLI: node dist/pipeline.js --run-once [--top 1] [--days 30] [--arxiv <id>]
 * 库:  await runPipelineOnce({ top: 1, trigger: 'scheduled' })   // 阶段 4 定时任务调用
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildIdQuery,
  buildQueries,
  heuristicScore,
  parseAtom,
  runQueries,
  type ArxivEntry,
} from './arxiv.js';
import { extractJson, llmChat, psDownload, psFetchText } from './net.js';
import { findAuthor, findDomain, type SubscriptionConfig } from './presets.js';
import {
  appendIssue,
  ensureDir,
  loadData,
  loadConfig,
  resolveOutputDir,
  saveData,
  seenPaperIds,
  localStamp,
} from './store.js';
import type { AblationSection, DigestData, DigestIssue, FigureRef, PaperRecord } from './types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCRIPTS_DIR = path.resolve(__dirname, '..', 'scripts');
const EXTRACT_PY = path.join(SCRIPTS_DIR, 'extract_pdf.py');

/** 进度日志订阅：server 侧经 onLog 采集后由 /api/run-status 暴露给看板 */
let logSink: ((line: string) => void) | null = null;

function log(msg: string): void {
  const line = '[' + new Date().toISOString().slice(11, 19) + '] ' + msg;
  console.log(line);
  if (logSink) {
    try { logSink(line); } catch { /* 订阅方异常不影响流水线 */ }
  }
}

/* ---------------- 跨进程运行锁 ---------------- */

const RUN_LOCK_FILE = 'run.lock';
const RUN_LOCK_STALE_MS = 40 * 60_000;

/** 返回 false 表示另一次抓取仍在进行（防止插件进程与 server 进程并发写 data.json） */
async function acquireRunLock(dir: string): Promise<boolean> {
  const file = path.join(dir, RUN_LOCK_FILE);
  try {
    const raw = await fs.promises.readFile(file, 'utf8');
    const info = JSON.parse(raw) as { at?: string };
    const at = info.at ? Date.parse(info.at) : NaN;
    if (!isNaN(at) && Date.now() - at < RUN_LOCK_STALE_MS) return false;
  } catch { /* 无锁文件 */ }
  await fs.promises.writeFile(file, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }), 'utf8');
  return true;
}

async function releaseRunLock(dir: string): Promise<void> {
  try { await fs.promises.unlink(path.join(dir, RUN_LOCK_FILE)); } catch { /* ignore */ }
}

/* ---------------- Python 解析器定位 ---------------- */

let pythonCache: string | null | undefined;

function runCapture(cmd: string, args: string[], timeoutMs: number): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { windowsHide: true });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => child.kill(), timeoutMs);
    child.stdout.on('data', (d: Buffer) => { stdout += d.toString('utf8'); });
    child.stderr.on('data', (d: Buffer) => { stderr += d.toString('utf8'); });
    child.on('error', () => { clearTimeout(timer); resolve({ code: -1, stdout, stderr }); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ code: code ?? -1, stdout, stderr }); });
  });
}

export async function resolvePython(): Promise<string | null> {
  if (pythonCache !== undefined) return pythonCache;
  const candidates = [
    process.env.DIGEST_PYTHON,
    'python',
    'python3',
    'C:\\ProgramData\\miniforge3\\python.exe',
  ].filter((p): p is string => !!p);
  for (const py of candidates) {
    const r = await runCapture(py, ['-c', 'import pymupdf'], 40_000);
    if (r.code === 0) {
      pythonCache = py;
      log('Python 解析器: ' + py);
      return py;
    }
  }
  pythonCache = null;
  log('! 未找到带 PyMuPDF 的 Python，将以纯摘要模式解读');
  return null;
}

/* ---------------- LLM 结构化解读 ---------------- */

const DIGEST_SYSTEM_PROMPT = `你是顶级 AI 会议论文的深度解读专家，为订阅了特定研究领域的工程师撰写中文深度解读。
只输出一个 JSON 对象（禁止 markdown 代码块包裹、禁止多余文字），结构如下：
{
  "scoreReason": "一句话：为什么这篇值得订阅者优先读（结合其订阅领域）",
  "oneLiner": "直白通俗的一句话主旨：这篇论文用【什么做法】解决了【什么问题】。40-70字，写给聪明的非同行看，禁止堆砌术语、禁止照抄摘要首句",
  "problem": "① 核心痛点与要解决的问题，2-3 段，段落间用 \\n\\n 分隔，可用 **加粗** 与 \`代码\`",
  "method": "② 方法原理拆解，3-4 段（\\n\\n 分隔）。在描述对应内容的位置明确写（如图1）引用给出的提取图",
  "experiments": "③ 实验验证与主结果对比，2-3 段，必须引用论文文本中出现的具体数字与基准名称",
  "ablation": {
    "intro": "消融实验设置一句话说明",
    "table": { "columns": ["配置", "主指标", "Δ"], "rows": [["完整模型", "...", "—"], ["-模块A", "...", "-x.x"], ...] },
    "conclusion": "指出哪个组件贡献最大及其依据（1-2 句）"
  },
  "insights": { "positives": ["启发/可复用点 1", ...], "limitations": ["局限 1", ...] },
  "mermaid": "可选。仅当原文提取图不足以表达核心流程时给出 graph TD 或 graph LR 代码，节点文本用中文"
}
硬性规则：
1. 只允许使用论文文本中出现过的数字；若文本未报告消融具体数值，rows 的指标列写定性结果并在 intro 注明"论文未报告具体数值"；
2. ablation.table 至少 3 个变体行，首行为完整模型；Δ 列给出相对变化（数值或定性）；
3. 全文中文（保留必要英文术语与基准名）；
4. 内容必须忠实于论文全文，禁止编造实验结果；
5. oneLiner 是给没读过论文的人看的一句话主旨：主谓宾完整的单句，先说做了什么、再说解决了什么问题，像给同事口头介绍一样说人话。`;

function figureListPrompt(figures: FigureRef[]): string {
  if (!figures.length) return '（本次未从 PDF 提取到插图：请勿使用"如图N"引用；如流程复杂可提供 mermaid）';
  return figures
    .map((f, i) => `图${i + 1}: ${f.caption}（文件 ${f.src}）`)
    .join('\n');
}

function trimText(s: string, max: number): string {
  return s.length > max ? s.slice(0, max) + '\n…[全文过长已截断]' : s;
}

async function llmDigest(entry: ArxivEntry, figures: FigureRef[], config: SubscriptionConfig, hasFullText: boolean): Promise<{
  scoreReason: string; oneLiner: string; problem: string; method: string; experiments: string;
  ablation: AblationSection; insights: { positives: string[]; limitations: string[] }; mermaid?: string;
}> {
  const domainLabels = config.domains
    .map((id) => findDomain(id)?.label ?? findAuthor(id)?.name ?? id)
    .concat(config.customDomains.map((c) => c.label))
    .join(', ');
  const user = [
    '订阅领域：' + domainLabels + '；订阅学者：' + [...config.authors, ...config.customAuthors].join(', '),
    '',
    '论文标题：' + entry.title,
    '作者：' + entry.authors.slice(0, 12).join(', '),
    '分类：' + entry.primaryCategory,
    '摘要：' + entry.summary,
    '',
    hasFullText ? '论文全文（Markdown，可能截断）：' : '【注意】PDF 全文不可用，仅基于摘要解读，各节保持简短并注明"基于摘要"：',
    '-----',
    hasFullText ? trimText(entry.fullText ?? '', 140_000) : entry.summary,
    '-----',
    '',
    '从 PDF 提取的原图（供②方法拆解引用）：',
    figureListPrompt(figures),
    '',
    '现在输出 JSON（只输出 JSON 本体）。',
  ].join('\n');

  const raw = await llmChat(
    [
      { role: 'system', content: DIGEST_SYSTEM_PROMPT },
      { role: 'user', content: user },
    ],
    { maxTokens: 30_000, temperature: 0.2, timeoutMs: 420_000 },
  );
  const parsed = extractJson(raw) as {
    scoreReason?: string; oneLiner?: string; problem?: string; method?: string; experiments?: string;
    ablation?: AblationSection; insights?: { positives?: string[]; limitations?: string[] };
    mermaid?: string;
  };
  if (!parsed.problem || !parsed.method || !parsed.ablation?.table) {
    throw new Error('LLM 解读 JSON 结构不完整');
  }
  return {
    scoreReason: parsed.scoreReason ?? '与订阅领域高度相关。',
    oneLiner: typeof parsed.oneLiner === 'string' ? parsed.oneLiner.trim() : '',
    problem: parsed.problem,
    method: parsed.method,
    experiments: parsed.experiments ?? '见论文实验章节。',
    ablation: parsed.ablation,
    insights: {
      positives: parsed.insights?.positives ?? [],
      limitations: parsed.insights?.limitations ?? [],
    },
    mermaid: typeof parsed.mermaid === 'string' && parsed.mermaid.trim() ? parsed.mermaid.trim() : undefined,
  };
}

interface Pick { arxivId: string; score: number; reason: string }

async function llmSelect(candidates: ArxivEntry[], config: SubscriptionConfig, topK: number): Promise<Pick[]> {
  const list = candidates.map((e) => {
    const h = heuristicScore(e, config);
    return `- ${e.arxivId} | ${e.title} | ${e.primaryCategory} | 粗排:${h.score}${h.matchedAuthors.length ? ' | 订阅学者命中' : ''}\n  摘要: ${e.summary.slice(0, 300)}`;
  }).join('\n');
  const user = [
    '订阅领域：' + config.domains.join(', ') + '；自定义领域：' + config.customDomains.map((c) => c.label).join(', '),
    '订阅学者：' + [...config.authors, ...config.customAuthors].join(', '),
    '',
    '候选论文（按提交时间倒序，已过滤往期已读）：',
    list,
    '',
    '请选出与订阅最相关、信息量最大的 Top-' + topK + ' 篇。优先：方法有实质创新、有完整实验与消融、命中多个订阅领域或订阅学者。',
    '只输出 JSON：{"picks":[{"arxivId":"...","score":0-10,"reason":"一句话入选理由"}]}，按相关分降序。',
  ].join('\n');
  const raw = await llmChat(
    [
      { role: 'system', content: '你是 arXiv 论文筛选助手，只输出 JSON。' },
      { role: 'user', content: user },
    ],
    { maxTokens: 3000, temperature: 0.1, timeoutMs: 180_000 },
  );
  const parsed = extractJson(raw) as { picks?: Pick[] };
  if (!Array.isArray(parsed.picks) || !parsed.picks.length) throw new Error('LLM 精选结果为空');
  return parsed.picks.filter((p) => p && typeof p.arxivId === 'string');
}

/* ---------------- 单篇处理 ---------------- */

interface DigestOptions {
  dir: string;
  config: SubscriptionConfig;
  trigger: 'manual' | 'scheduled';
}

async function digestOne(entry: ArxivEntry, pick: Pick, opts: DigestOptions): Promise<PaperRecord> {
  const id = entry.arxivId;
  const assetsDir = path.join(opts.dir, 'assets', id);
  await fs.promises.mkdir(assetsDir, { recursive: true });

  // 1) PDF 下载（失败则纯摘要模式）
  const pdfPath = path.join(os.tmpdir(), 'arxiv-digest-' + id + '.pdf');
  let hasPdf = false;
  try {
    log('  下载 PDF: ' + entry.pdfUrl);
    await psDownload(entry.pdfUrl, pdfPath);
    const stat = await fs.promises.stat(pdfPath).catch(() => null);
    if (stat && stat.size > 20_000) hasPdf = true;
    else log('  ! PDF 过小或无效，转为纯摘要模式');
  } catch (e) {
    log('  ! PDF 下载失败: ' + (e instanceof Error ? e.message : String(e)));
  }

  // 2) 原文与插图提取
  let figures: FigureRef[] = [];
  let fullText: string | undefined;
  if (hasPdf) {
    const py = await resolvePython();
    if (py) {
      log('  PyMuPDF 提取全文与高清插图…');
      const r = await runCapture(py, [EXTRACT_PY, pdfPath, assetsDir, '--max-figures', '6'], 300_000);
      if (r.code !== 0) {
        log('  ! 提取失败: ' + r.stderr.slice(-300));
      } else {
        try {
          const parsed = JSON.parse(await fs.promises.readFile(path.join(assetsDir, 'extract.json'), 'utf8')) as {
            text: string;
            figures: { file: string; page: number; caption: string; width: number; height: number; area_pt: number }[];
          };
          fullText = parsed.text;
          const top = [...parsed.figures].sort((a, b) => b.area_pt - a.area_pt).slice(0, 3);
          top.sort((a, b) => (a.page - b.page) || (b.area_pt - a.area_pt));
          figures = top.map((f) => ({
            caption: f.caption,
            src: 'assets/' + id + '/' + f.file,
          }));
          log('  -> 全文 ' + (fullText?.length ?? 0) + ' 字符，选用原图 ' + figures.length + ' 张');
        } catch (e) {
          log('  ! extract.json 读取失败: ' + (e instanceof Error ? e.message : String(e)));
        }
      }
    }
  }

  // 3) LLM 深度解读
  log('  LLM 生成深度解读…');
  entry.fullText = fullText;
  const digest = await llmDigest(entry, figures, opts.config, !!fullText);
  const h = heuristicScore(entry, opts.config);

  return {
    arxivId: id,
    title: entry.title,
    authors: entry.authors,
    primaryCategory: entry.primaryCategory,
    score: Math.min(10, Math.max(0, Number(pick.score) || h.score / 2)),
    scoreReason: pick.reason || digest.scoreReason,
    oneLiner: digest.oneLiner || undefined,
    matchedDomains: h.matchedDomains,
    matchedAuthors: h.matchedAuthors,
    abstract: entry.summary,
    absUrl: entry.absUrl,
    pdfUrl: entry.pdfUrl,
    problem: digest.problem,
    method: digest.method,
    figures,
    mermaid: digest.mermaid,
    experiments: digest.experiments,
    ablation: digest.ablation,
    insights: digest.insights,
  };
}

/* ---------------- 主流程 ---------------- */

export interface PipelineResult {
  ok: boolean;
  issueId?: string;
  added: { arxivId: string; title: string }[];
  failed: { arxivId: string; error: string }[];
  candidates: number;
  message: string;
}

export interface PipelineOptions {
  top?: number;
  days?: number;
  arxivId?: string;
  trigger?: 'manual' | 'scheduled';
  config?: SubscriptionConfig;
  /** 进度日志订阅（server 侧采集后经 /api/run-status 暴露给看板） */
  onLog?: (line: string) => void;
}

/**
 * 对外入口：挂载日志订阅、持有跨进程运行锁；真正流程见 runPipelineOnceInner。
 */
export async function runPipelineOnce(options?: PipelineOptions): Promise<PipelineResult> {
  logSink = options?.onLog ?? null;
  let dir: string | null = null;
  try {
    const cfg = options?.config ?? await loadConfig();
    dir = resolveOutputDir(cfg);
    await ensureDir(dir);
    if (!(await acquireRunLock(dir))) {
      return {
        ok: false,
        added: [],
        failed: [],
        candidates: 0,
        message: '已有一次抓取正在进行（run.lock 未释放，40 分钟后自动失效），请稍后再试',
      };
    }
    return await runPipelineOnceInner(options);
  } finally {
    if (dir) await releaseRunLock(dir);
    logSink = null;
  }
}

async function runPipelineOnceInner(options?: PipelineOptions): Promise<PipelineResult> {
  const config = options?.config ?? await loadConfig();
  const dir = resolveOutputDir(config);
  await ensureDir(dir);
  const data: DigestData = await loadData(dir);
  const seen = seenPaperIds(data);
  const days = options?.days ?? 30;
  const topK = Math.max(1, options?.top ?? config.topK);
  const trigger = options?.trigger ?? 'manual';

  // ---- 检索 ----
  let candidates: ArxivEntry[];
  if (options?.arxivId) {
    log('按指定 ID 检索: ' + options.arxivId);
    const xml = await psFetchText(buildIdQuery(options.arxivId).url);
    candidates = parseAtom(xml);
  } else {
    const queries = buildQueries(config);
    log('订阅检索：' + queries.length + ' 个查询（领域/学者）');
    candidates = await runQueries(queries, (s) => log(s));
  }

  const cutoff = Date.now() - days * 86_400_000;
  const fresh = candidates.filter((e) => {
    if (seen.has(e.arxivId)) return false;
    const t = Date.parse(e.published || e.updated);
    return isNaN(t) ? true : t >= cutoff;
  });
  log('候选 ' + candidates.length + ' 篇，去重与 ' + days + ' 天窗口过滤后剩 ' + fresh.length + ' 篇');
  if (!fresh.length) {
    return { ok: true, added: [], failed: [], candidates: candidates.length, message: '没有符合条件的新论文（全部已读或超出时间窗口）' };
  }
  fresh.sort((a, b) => heuristicScore(b, config).score - heuristicScore(a, config).score);
  const shortlist = fresh.slice(0, 10);
  for (const e of shortlist.slice(0, 8)) log('  候选: ' + e.arxivId + ' ' + e.title.slice(0, 66));

  // ---- LLM 精选 ----
  let picks: Pick[];
  try {
    log('LLM 精选 Top-' + topK + '…');
    picks = (await llmSelect(shortlist, config, topK)).slice(0, topK);
    for (const p of picks) log('  选中: ' + p.arxivId + ' (' + p.score + ') ' + p.reason.slice(0, 60));
  } catch (e) {
    log('! LLM 精选失败，退化为启发式排序: ' + (e instanceof Error ? e.message : String(e)));
    picks = shortlist.slice(0, topK).map((e) => ({
      arxivId: e.arxivId,
      score: heuristicScore(e, config).score / 2,
      reason: '启发式相关分入选',
    }));
  }

  // ---- 逐篇解读 ----
  const added: { arxivId: string; title: string }[] = [];
  const failed: { arxivId: string; error: string }[] = [];
  const papers: PaperRecord[] = [];
  for (let i = 0; i < picks.length; i++) {
    const pick = picks[i];
    if (!pick) continue;
    const entry = shortlist.find((e) => e.arxivId === pick.arxivId) ?? fresh.find((e) => e.arxivId === pick.arxivId);
    if (!entry) continue;
    log('(' + (i + 1) + '/' + picks.length + ') 解读 ' + entry.arxivId + ': ' + entry.title.slice(0, 70));
    try {
      const record = await digestOne(entry, pick, { dir, config, trigger });
      papers.push(record);
      added.push({ arxivId: record.arxivId, title: record.title });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      log('  ! 解读失败: ' + msg);
      failed.push({ arxivId: pick.arxivId, error: msg });
    }
  }
  if (!papers.length) {
    return { ok: false, added: [], failed, candidates: candidates.length, message: '所有候选解读失败' };
  }

  // ---- 增量写入 ----
  const now = new Date();
  const issue: DigestIssue = {
    id: localStamp(now),
    title: (trigger === 'scheduled' ? '定时抓取' : '手动抓取') + ' · ' + (now.getMonth() + 1) + ' 月 ' + now.getDate() + ' 日 '
      + localStamp(now).slice(-4).replace(/(\d{2})(\d{2})/, '$1:$2'),
    generatedAt: now.toISOString(),
    trigger,
    subscriptionsSnapshot: config,
    papers,
  };
  const result = appendIssue(data, issue);
  data.mode = 'live';
  await saveData(dir, data);
  log('✅ 新一期 ' + result.issue.id + '：新增 ' + result.added.length + ' 篇，去重跳过 ' + result.skipped.length + ' 篇');
  return {
    ok: true,
    issueId: result.issue.id,
    added: result.added.map((p) => ({ arxivId: p.arxivId, title: p.title })),
    failed,
    candidates: candidates.length,
    message: '新增 ' + result.added.length + ' 篇深度解读',
  };
}

/* ---------------- CLI ---------------- */

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const getOpt = (name: string): string | undefined => {
    const i = args.indexOf('--' + name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  if (!args.includes('--run-once') && !getOpt('arxiv')) {
    console.log('用法: node dist/pipeline.js --run-once [--top 1] [--days 30] [--arxiv <id>]');
    process.exit(args.includes('--help') || args.includes('-h') ? 0 : 2);
  }
  try {
    const result = await runPipelineOnce({
      top: getOpt('top') ? Number(getOpt('top')) : undefined,
      days: getOpt('days') ? Number(getOpt('days')) : undefined,
      arxivId: getOpt('arxiv'),
      trigger: 'manual',
    });
    log('完成: ' + result.message + (result.failed.length ? '；失败 ' + result.failed.length + ' 篇' : ''));
    process.exit(0);
  } catch (e) {
    log('流水线失败: ' + (e instanceof Error ? e.message : String(e)));
    process.exit(1);
  }
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  void main();
}
