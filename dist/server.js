/**
 * 本地轻量 HTTP 控制服务（阶段 2 预览 / 阶段 5 看板真实抓取入口）：
 *  - 静态托管 outputDir 下的 index.html / data.json / assets/
 *  - GET  /api/config 读取订阅配置（subscriptions.json，固定存于默认输出目录）
 *  - POST /api/config 保存订阅配置（清洗校验 + 原子写入）
 *  - POST /api/run        启动真实流水线（后台执行，立即返回）
 *  - GET  /api/run-status 轮询抓取进度（日志尾部 / 结果 / 新期 id）
 *  - POST /api/purge-mock 清除早期演示数据（虚构 arXiv ID 的模拟期）
 *  - GET  /api/status     输出目录 / 期数 / 篇数概览 + 抓取状态
 *  - index.html 带 TEMPLATE_VERSION_TAG，模板升级后自动重写外壳（数据仍只增量更新 data.json）
 */
import http from 'node:http';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { runPipelineOnce } from './pipeline.js';
import { llmChat, psFetchText } from './net.js';
import { parseAtom } from './arxiv.js';
import { renderIndexHtml, TEMPLATE_VERSION_TAG } from './template.js';
import { buildMockSeedData, MOCK_POOL } from './mock.js';
import { ASSETS_DIR, DATA_FILE, INDEX_FILE, SERVER_HOST, SERVER_PORT, defaultDirAbs, ensureDir, loadData, loadConfig, readTextIfExists, resolveOutputDir, sanitizeConfig, saveConfig, saveData, } from './store.js';
function json(res, code, body) {
    const text = JSON.stringify(body);
    res.writeHead(code, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': 'http://127.0.0.1:' + SERVER_PORT,
    });
    res.end(text);
}
function html(res, text) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(text);
}
/** index.html 缺失或模板版本过期时重写外壳（数据在 data.json，不受影响） */
async function ensureIndexHtml(dir) {
    const indexPath = path.join(dir, INDEX_FILE);
    const existing = await readTextIfExists(indexPath);
    if (existing !== null && existing.includes(TEMPLATE_VERSION_TAG))
        return;
    await fsp.writeFile(indexPath, renderIndexHtml(), 'utf8');
    console.log(existing === null ? '[bootstrap] 写入阅读器 ' + indexPath : '[bootstrap] 模板升级，重写阅读器 ' + indexPath);
}
/** 确保输出目录就绪：index.html 按版本写入，data.json 缺失则写入 Mock 种子 */
async function bootstrapDir(dir, mode = 'mock') {
    await ensureDir(dir);
    await ensureIndexHtml(dir);
    const dataPath = path.join(dir, DATA_FILE);
    if ((await readTextIfExists(dataPath)) === null) {
        const seed = buildMockSeedData();
        if (mode === 'live')
            seed.mode = 'live';
        await fsp.writeFile(dataPath, JSON.stringify(seed, null, 2), 'utf8');
        console.log('[bootstrap] 写入数据种子 ' + dataPath);
    }
}
async function readBody(req, limit = 1024 * 1024) {
    return new Promise((resolve, reject) => {
        let size = 0;
        const chunks = [];
        req.on('data', (c) => {
            size += c.length;
            if (size > limit) {
                reject(new Error('请求体过大'));
                req.destroy();
                return;
            }
            chunks.push(c);
        });
        req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        req.on('error', reject);
    });
}
const runState = {
    running: false, startedAt: null, finishedAt: null, ok: null,
    issueId: null, message: '', error: null, log: [],
};
function pushRunLog(line) {
    runState.log.push(line);
    if (runState.log.length > 400)
        runState.log.splice(0, runState.log.length - 400);
}
function runStatusPayload() {
    return {
        ok: true,
        running: runState.running,
        startedAt: runState.startedAt,
        finishedAt: runState.finishedAt,
        result: runState.ok,
        issueId: runState.issueId,
        message: runState.message,
        error: runState.error,
        logTotal: runState.log.length,
        log: runState.log.slice(-14),
    };
}
/** 启动真实流水线（fire-and-forget；进度经 onLog 汇入 runState） */
function startRealRun(top, days) {
    runState.running = true;
    runState.startedAt = new Date().toISOString();
    runState.finishedAt = null;
    runState.ok = null;
    runState.issueId = null;
    runState.message = '';
    runState.error = null;
    runState.log = [];
    pushRunLog('🛰 抓取任务已启动' + (top ? '（本次 top=' + top + '）' : '') + '，检索 → LLM 精选 → PDF 原图 → 深度解读…');
    void (async () => {
        try {
            const result = await runPipelineOnce({ trigger: 'manual', top, days, onLog: pushRunLog });
            runState.ok = result.ok;
            runState.issueId = result.issueId ?? null;
            runState.message = result.message + (result.failed.length ? '；失败 ' + result.failed.length + ' 篇' : '');
            if (result.ok && result.issueId) {
                // 首次真实抓取成功后，自动清掉早期演示期，保持时间线干净
                const cfg2 = await loadConfig();
                const purged = await purgeMockIssues(resolveOutputDir(cfg2));
                if (purged > 0)
                    pushRunLog('🧹 已自动清除 ' + purged + ' 期演示数据');
            }
        }
        catch (e) {
            runState.ok = false;
            runState.error = e instanceof Error ? e.message : String(e);
            runState.message = '抓取失败: ' + runState.error;
            pushRunLog('❌ ' + runState.error);
        }
        finally {
            runState.running = false;
            runState.finishedAt = new Date().toISOString();
            pushRunLog(runState.ok ? '✅ 本期完成' : '⚠️ 本期结束（详见 message）');
        }
    })();
}
/* ---------------- 演示数据清理 ---------------- */
const MOCK_IDS = new Set(MOCK_POOL.map((p) => p.arxivId));
function isMockIssue(issue) {
    if (!issue.papers.length)
        return false;
    return issue.papers.every((p) => MOCK_IDS.has(p.arxivId));
}
/** 移除所有「全部论文均为演示 ID」的期，返回移除数 */
async function purgeMockIssues(dir) {
    const data = await loadData(dir);
    const kept = data.issues.filter((i) => !isMockIssue(i));
    const removed = data.issues.length - kept.length;
    if (removed > 0) {
        data.issues = kept;
        await saveData(dir, data);
        console.log('[purge] 已移除演示期 ' + removed + ' 期');
    }
    return removed;
}
/* ---------------- 论文追问（LLM 答疑） ---------------- */
function sanitizeAskHistory(raw) {
    if (!Array.isArray(raw))
        return [];
    const out = [];
    for (const item of raw.slice(-10)) {
        const o = (item ?? {});
        const role = o.role === 'assistant' ? 'assistant' : 'user';
        const content = typeof o.content === 'string' ? o.content.trim().slice(0, 4000) : '';
        if (content)
            out.push({ role, content });
    }
    return out;
}
/** 把一篇论文的完整解读压缩为追问上下文（超长截断） */
function askPaperContext(p) {
    const abl = p.ablation;
    const ablText = abl
        ? (abl.intro ?? '') + '\n' + (abl.table?.rows ?? []).map((r) => (r ?? []).join(' | ')).join('\n')
            + '\n结论: ' + (abl.conclusion ?? '')
        : '（无消融数据）';
    const parts = [
        '标题: ' + p.title,
        '作者: ' + (p.authors ?? []).join(', '),
        'arXiv: ' + p.arxivId + '（' + p.primaryCategory + '）',
        '一句话主旨: ' + (p.oneLiner ?? '（无）'),
        '入选理由: ' + p.scoreReason,
        '摘要: ' + p.abstract,
        '① 核心痛点:\n' + p.problem,
        '② 方法拆解:\n' + p.method,
        '② 配图: ' + (p.figures ?? []).map((f) => f.caption).join('；'),
        '③ 实验与主结果:\n' + p.experiments,
        '④ 消融:\n' + ablText,
        '⑤ 启发: ' + (p.insights?.positives ?? []).join('；'),
        '局限性: ' + (p.insights?.limitations ?? []).join('；'),
    ];
    return parts.join('\n\n').slice(0, 24000);
}
const ASK_SYSTEM_PROMPT = '你是论文深度解读看板的答疑助手。用户正在阅读一篇论文的中文深度解读，会针对它追问，你拥有两类依据：'
    + 'A) 论文原文片段（编号 §N，来自这篇论文 PDF 的全文）；B) 联网检索到的外部资料（编号 网N，多为相关论文的标题与摘要）。'
    + '回答要求：'
    + '1) 结论先行，再分点展开逻辑链；每个关键论断末尾标注依据——来自论文原文的标【原文§N】，来自检索的标【网N】；无依据的常识性补充需注明"通用知识"；'
    + '2) 原文片段是最强依据：涉及论文本身的问题（细节/数字/设计动机）必须优先引用【原文§N】，可摘引片段中的关键原句；'
    + '3) 检索结果仅供辅助：与问题无关就忽略，禁止编造检索结果里没有的论文、数字或结论；引用【网N】时顺带写出该论文标题；'
    + '4) 资料完全不够时直说"现有资料不足以回答"，并给出建议的检索方向；'
    + '5) 用中文、简洁直接，可用 **加粗**、`代码` 和以 - 开头的短列表。';
/* ---------------- 原文片段检索（本地 RAG） ---------------- */
async function loadPaperFullText(dir, arxivId) {
    if (!/^[\w.\-]+$/.test(arxivId))
        return null;
    try {
        const raw = await fsp.readFile(path.join(dir, 'assets', arxivId, 'extract.json'), 'utf8');
        const parsed = JSON.parse(raw);
        return parsed.text && parsed.text.length > 500 ? parsed.text : null;
    }
    catch {
        return null;
    }
}
function chunkText(text, size = 900) {
    const chunks = [];
    const paras = text.split(/\n{2,}/);
    let buf = '';
    for (const p of paras) {
        const merged = buf ? buf + '\n\n' + p : p;
        if (merged.length > size && buf) {
            chunks.push({ idx: chunks.length, text: buf });
            buf = p;
        }
        else {
            buf = merged;
        }
    }
    if (buf.trim())
        chunks.push({ idx: chunks.length, text: buf });
    return chunks;
}
const ASK_STOPWORDS = new Set([
    'the', 'and', 'what', 'how', 'why', 'this', 'that', 'with', 'for', 'are', 'was', 'were', 'which', 'who',
    'can', 'could', 'does', 'did', 'its', 'their', 'them', 'they', 'you', 'your', 'our', 'from', 'into', 'about',
    '论文', '这篇', '哪些', '什么', '怎么', '如何', '为什么', '可以', '还是', '以及', '然后', '他们', '我们', '是否',
]);
function extractSearchTerms(text) {
    const latin = new Set();
    const cjk = new Set();
    for (const m of text.matchAll(/[A-Za-z][A-Za-z0-9\-]{2,}/g)) {
        const w = m[0].toLowerCase();
        if (!ASK_STOPWORDS.has(w))
            latin.add(w);
    }
    for (const m of text.matchAll(/[\u4e00-\u9fff]{2,8}/g)) {
        if (!ASK_STOPWORDS.has(m[0]))
            cjk.add(m[0]);
    }
    return { latin: [...latin].slice(0, 16), cjk: [...cjk].slice(0, 8) };
}
function scoreChunk(text, latin, cjk) {
    const low = text.toLowerCase();
    let s = 0;
    for (const t of latin) {
        if (low.includes(t))
            s += t.length >= 5 ? 3 : 2;
    }
    for (const t of cjk) {
        let i = low.indexOf(t);
        while (i >= 0) {
            s += 2;
            i = low.indexOf(t, i + t.length);
        }
    }
    return s;
}
function pickEvidence(fullText, question, historyText) {
    const all = chunkText(fullText);
    if (!all.length)
        return [];
    const { latin, cjk } = extractSearchTerms(question + ' ' + historyText);
    const scored = all
        .map((c) => ({ ...c, score: scoreChunk(c.text, latin, cjk) }))
        .sort((a, b) => b.score - a.score);
    const hits = scored.filter((c) => c.score > 0).slice(0, 12);
    const picked = (hits.length ? hits : scored.slice(0, 6)).map(({ idx, text }) => ({ idx, text }));
    picked.sort((a, b) => a.idx - b.idx);
    return picked;
}
function arxivSearchUrl(latinTerms, maxResults) {
    const terms = latinTerms.length ? latinTerms : [];
    const q = terms.map((t) => 'all:' + t.replace(/"/g, '')).join('+OR+');
    return 'https://export.arxiv.org/api/query?search_query=' + q
        + '&sortBy=relevance&sortOrder=descending&max_results=' + maxResults;
}
async function webSearchArxiv(terms) {
    const latin = terms.filter((t) => /^[a-z0-9\-]+$/.test(t));
    if (!latin.length)
        return [];
    const xml = await psFetchText(arxivSearchUrl(latin, 5), 60_000);
    return parseAtom(xml).slice(0, 5).map((e) => ({
        title: e.title,
        url: e.absUrl,
        summary: 'arXiv · ' + (e.published || '').slice(0, 10) + ' · ' + e.summary.slice(0, 320),
        source: 'arxiv',
    }));
}
async function webSearchS2(query) {
    const url = 'https://api.semanticscholar.org/graph/v1/paper/search?query=' + encodeURIComponent(query)
        + '&fields=title,abstract,year,citationCount,externalIds,url&limit=4';
    const raw = await psFetchText(url, 45_000);
    const parsed = JSON.parse(raw);
    return (parsed.data ?? [])
        .map((p) => ({
        title: (p.title ?? '').trim(),
        url: p.externalIds?.ArXiv ? 'https://arxiv.org/abs/' + p.externalIds.ArXiv : (p.url ?? ''),
        summary: 'Semantic Scholar · ' + (p.year ?? '?') + ' · 被引 ' + (p.citationCount ?? 0) + ' · ' + (p.abstract ?? '').slice(0, 280),
        source: 's2',
    }))
        .filter((x) => x.title);
}
async function serveAsset(res, pathname, dir) {
    const rel = decodeURIComponent(pathname).replace(/^\/+/, '');
    if (!rel.startsWith(ASSETS_DIR + '/'))
        return false;
    const abs = path.resolve(dir, rel);
    const assetsRoot = path.resolve(dir, ASSETS_DIR);
    if (!abs.startsWith(assetsRoot + path.sep) && abs !== assetsRoot) {
        json(res, 403, { error: 'forbidden' });
        return true;
    }
    try {
        const buf = await fsp.readFile(abs);
        const ext = path.extname(abs).toLowerCase();
        const types = {
            '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
            '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
        };
        res.writeHead(200, { 'Content-Type': types[ext] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
        res.end(buf);
    }
    catch {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
    }
    return true;
}
const server = http.createServer((req, res) => {
    const started = Date.now();
    const url = new URL(req.url ?? '/', 'http://' + SERVER_HOST + ':' + SERVER_PORT);
    const pathname = url.pathname;
    const done = (label) => {
        console.log('[http] ' + req.method + ' ' + pathname + ' -> ' + label + ' (' + (Date.now() - started) + 'ms)');
    };
    (async () => {
        const config = await loadConfig();
        const dir = resolveOutputDir(config);
        if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
            await bootstrapDir(dir);
            const text = await readTextIfExists(path.join(dir, INDEX_FILE));
            if (text === null) {
                await fsp.writeFile(path.join(dir, INDEX_FILE), renderIndexHtml(), 'utf8');
                html(res, renderIndexHtml());
            }
            else {
                html(res, text);
            }
            done('index');
            return;
        }
        if (req.method === 'GET' && pathname === '/data.json') {
            await bootstrapDir(dir);
            const text = await readTextIfExists(path.join(dir, DATA_FILE));
            if (text === null)
                html(res, '[]');
            else {
                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
                res.end(text);
            }
            done('data');
            return;
        }
        if (req.method === 'GET' && (await serveAsset(res, pathname, dir))) {
            done('asset');
            return;
        }
        if (req.method === 'GET' && pathname === '/favicon.ico') {
            res.writeHead(204);
            res.end();
            return;
        }
        if (req.method === 'GET' && pathname === '/api/config') {
            json(res, 200, { ok: true, config });
            done('config.get');
            return;
        }
        if (req.method === 'POST' && pathname === '/api/config') {
            try {
                const body = await readBody(req);
                const raw = body ? JSON.parse(body) : {};
                const config2 = sanitizeConfig(raw);
                await saveConfig(config2);
                await bootstrapDir(resolveOutputDir(config2));
                console.log('[config] 已保存订阅配置：领域 ' + config2.domains.length + '+' + config2.customDomains.length
                    + '，学者 ' + config2.authors.length + '+' + config2.customAuthors.length
                    + '，周期 ' + config2.schedule + '，TopK ' + config2.topK);
                json(res, 200, { ok: true, config: config2 });
                done('config.save');
            }
            catch (e) {
                json(res, 400, { ok: false, error: e instanceof Error ? e.message : String(e) });
                done('config.save.error');
            }
            return;
        }
        if (req.method === 'POST' && pathname === '/api/run') {
            try {
                if (runState.running) {
                    json(res, 409, { ok: false, error: '抓取已在进行中，请稍候', state: runStatusPayload() });
                    done('run.busy');
                    return;
                }
                let top;
                let days;
                const body = await readBody(req);
                if (body) {
                    const parsed = JSON.parse(body);
                    if (typeof parsed.top === 'number' && parsed.top >= 1)
                        top = Math.round(parsed.top);
                    if (typeof parsed.days === 'number' && parsed.days >= 1)
                        days = Math.round(parsed.days);
                }
                startRealRun(top, days);
                json(res, 200, { ok: true, started: true, state: runStatusPayload() });
                done('run.started');
            }
            catch (e) {
                json(res, 500, { ok: false, error: e instanceof Error ? e.message : String(e) });
                done('run.error');
            }
            return;
        }
        if (req.method === 'GET' && pathname === '/api/run-status') {
            json(res, 200, runStatusPayload());
            done('run-status');
            return;
        }
        if (req.method === 'POST' && pathname === '/api/purge-mock') {
            try {
                const removed = await purgeMockIssues(dir);
                json(res, 200, {
                    ok: true,
                    removed,
                    message: removed ? '已清除 ' + removed + ' 期演示数据' : '没有可清除的演示数据',
                });
                done('purge-mock');
            }
            catch (e) {
                json(res, 500, { ok: false, error: e instanceof Error ? e.message : String(e) });
                done('purge-mock.error');
            }
            return;
        }
        if (req.method === 'POST' && pathname === '/api/ask') {
            try {
                const body = await readBody(req);
                const parsed = JSON.parse(body || '{}');
                const question = typeof parsed.question === 'string' ? parsed.question.trim().slice(0, 2000) : '';
                const arxivId = typeof parsed.arxivId === 'string' ? parsed.arxivId : '';
                if (!question) {
                    json(res, 400, { ok: false, error: '问题为空' });
                    done('ask.empty');
                    return;
                }
                const data = await loadData(dir);
                let paper;
                outer: for (const iss of data.issues) {
                    for (const p of iss.papers) {
                        if (p.arxivId === arxivId) {
                            paper = p;
                            break outer;
                        }
                    }
                }
                if (!paper) {
                    json(res, 404, { ok: false, error: '未找到该论文的解读数据（arxivId: ' + arxivId + '）' });
                    done('ask.notfound');
                    return;
                }
                const history = sanitizeAskHistory(parsed.history);
                const historyText = history.filter((m) => m.role === 'user').map((m) => m.content).join(' ');
                // 1) 本地原文证据检索
                const fullText = await loadPaperFullText(dir, arxivId);
                const evidence = fullText ? pickEvidence(fullText, question, historyText) : [];
                // 2) 联网检索（arXiv 相关论文 + Semantic Scholar 引用信息，失败降级为空）
                const { latin, cjk } = extractSearchTerms(question + ' ' + historyText);
                const queryTerms = latin.length >= 2 ? latin : (() => {
                    const t = extractSearchTerms(paper.title).latin;
                    return t.length ? t : latin;
                })();
                const s2Query = (queryTerms.slice(0, 6).join(' ') || paper.title) + (cjk.length ? '' : '');
                const [aRes, sRes] = await Promise.allSettled([webSearchArxiv(queryTerms), webSearchS2(s2Query)]);
                const web = [];
                if (aRes.status === 'fulfilled')
                    web.push(...aRes.value);
                if (sRes.status === 'fulfilled')
                    web.push(...sRes.value);
                const webCapped = web.slice(0, 6);
                console.log('[ask] ' + arxivId + ' 追问: ' + question.slice(0, 80)
                    + '（原文片段 ' + evidence.length + '，联网 ' + webCapped.length + '）');
                // 3) 组装带编号依据的提示
                const evidenceBlock = evidence.length
                    ? evidence.map((c) => '§' + (c.idx + 1) + '\n' + c.text).join('\n---\n')
                    : '（本篇原文全文不可用，无法提供原文片段——涉及论文细节的问题请如实说明依据不足）';
                const webBlock = webCapped.length
                    ? webCapped.map((w, i) => '网' + (i + 1) + ' [' + w.source + '] ' + w.title + '\n  链接: ' + w.url + '\n  ' + w.summary).join('\n')
                    : '（本次联网检索无结果或不可用）';
                const answer = await llmChat([
                    { role: 'system', content: ASK_SYSTEM_PROMPT },
                    ...history,
                    {
                        role: 'user',
                        content: '【论文解读资料】\n' + askPaperContext(paper)
                            + '\n\n【论文原文片段（引用编号=§N，N=片段号）】\n' + evidenceBlock
                            + '\n\n【联网检索结果（引用编号=网N）】\n' + webBlock
                            + '\n\n【用户问题】\n' + question,
                    },
                ], { maxTokens: 4000, temperature: 0.35, timeoutMs: 240_000 });
                json(res, 200, {
                    ok: true,
                    answer,
                    evidence: evidence.map((c) => ({ idx: c.idx, text: c.text })),
                    web: webCapped,
                    fullTextAvailable: fullText !== null,
                });
                done('ask');
            }
            catch (e) {
                json(res, 500, { ok: false, error: e instanceof Error ? e.message : String(e) });
                done('ask.error');
            }
            return;
        }
        if (req.method === 'GET' && pathname === '/api/paper-text') {
            const arxivId = url.searchParams.get('arxivId') ?? '';
            const text = await loadPaperFullText(dir, arxivId);
            json(res, 200, { ok: true, arxivId, available: text !== null, text: text ?? '' });
            done('paper-text');
            return;
        }
        if (req.method === 'GET' && pathname === '/api/status') {
            const data = await loadData(dir);
            let papers = 0;
            data.issues.forEach((i) => { papers += i.papers.length; });
            json(res, 200, {
                ok: true,
                mode: data.mode,
                outputDir: dir,
                subscriptionsFile: path.join(defaultDirAbs(), 'subscriptions.json'),
                issues: data.issues.length,
                papers,
                run: { running: runState.running, lastIssueId: runState.issueId },
            });
            done('status');
            return;
        }
        json(res, 404, { error: 'not found' });
        done('404');
    })().catch((e) => {
        console.error('[http] 内部错误：', e);
        if (!res.headersSent)
            json(res, 500, { error: e instanceof Error ? e.message : String(e) });
    });
});
server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') {
        console.error('[server] 端口 ' + SERVER_PORT + ' 已被占用（可能已在运行）。预览地址：http://' + SERVER_HOST + ':' + SERVER_PORT);
        process.exit(0);
    }
    console.error('[server] 启动失败：', e);
    process.exit(1);
});
server.listen(SERVER_PORT, SERVER_HOST, () => {
    console.log('[server] dsh-arxiv-digest 本地服务已启动：http://' + SERVER_HOST + ':' + SERVER_PORT);
    // 启动即完成数据目录 bootstrap（写 index.html 模板 + data.json 种子），避免请求竞态
    void (async () => {
        const config = await loadConfig();
        const dir = resolveOutputDir(config);
        await bootstrapDir(dir);
        console.log('[server] 数据目录就绪：' + dir);
    })().catch((e) => console.error('[server] 初始化失败：', e));
});
//# sourceMappingURL=server.js.map