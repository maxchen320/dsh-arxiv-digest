/**
 * dsh-arxiv-digest —— DSH Desktop 插件主入口（阶段 4）
 *
 * 职责：
 *  1. 周期定时任务：按 subscriptions.json 的 schedule 每 60s 检查到期，
 *     到期自动执行真实流水线（检索→LLM精选→原图→深度解读→增量写入 data.json）
 *  2. 本地预览服务自托管：127.0.0.1:18923 未运行时自动拉起（看板 UI）
 *  3. Agent Tool `arxiv_digest`：对话式管理订阅（领域/学者增删、周期、Top-K、
 *     输出目录、立即抓取）——模型调用本工具即可替代页面弹窗操作
 *
 * Cordis 插件约定（对齐 @deepseek-ai/dsh-tool-todo）：
 *   导出 name / inject / Config(schemastery) / apply(ctx, config)
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import z from '@deepseek-ai/schemastery';
import { defineTool } from '@deepseek-ai/dsh-tools';
import { runPipelineOnce, resolvePython } from './pipeline.js';
import { SERVER_HOST, SERVER_PORT, ensureDir, loadData, loadConfig, resolveOutputDir, saveConfig, seenPaperIds, } from './store.js';
import { PRESET_AUTHORS, PRESET_DOMAINS, SCHEDULE_OPTIONS, TOPK_OPTIONS, findAuthor, findDomain, } from './presets.js';
export const name = 'arxiv-digest';
export const inject = ['tools'];
// eslint-disable-next-line @typescript-eslint/no-var-requires
export const Config = z.object({
    autoStartServer: z.boolean().required().description('插件启动时自动拉起 127.0.0.1:18923 本地看板服务'),
    autoRunOnBoot: z.boolean().required().description('首次挂载且无运行记录时是否立即抓取一期'),
});
const __dirname = path.dirname(fileURLToPath(import.meta.url));
function stateFile(dir) {
    return path.join(dir, 'schedule-state.json');
}
async function readState(dir) {
    try {
        const raw = await fs.promises.readFile(stateFile(dir), 'utf8');
        const parsed = JSON.parse(raw);
        return { lastRunAt: parsed.lastRunAt ?? null, lastIssueId: parsed.lastIssueId ?? null };
    }
    catch {
        return { lastRunAt: null, lastIssueId: null };
    }
}
async function writeState(dir, state) {
    await fs.promises.writeFile(stateFile(dir), JSON.stringify(state, null, 2), 'utf8');
}
function dateKey(d) {
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}
function isDue(schedule, lastRunAt) {
    const now = new Date();
    if (!lastRunAt)
        return false; // 首次由 autoRunOnBoot 决定，避免意外抓取
    const last = new Date(lastRunAt);
    if (isNaN(last.getTime()))
        return false;
    const elapsed = now.getTime() - last.getTime();
    switch (schedule) {
        case 'every_12h':
            return elapsed >= 12 * 3_600_000;
        case 'every_2d':
            return elapsed >= 48 * 3_600_000;
        case 'daily':
            return now.getHours() >= 9 && dateKey(now) !== dateKey(last) && elapsed >= 6 * 3_600_000;
        case 'weekly': {
            const sameWeek = (a, b) => {
                const monday = (d) => {
                    const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
                    return t.getTime();
                };
                return monday(a) === monday(b);
            };
            return now.getDay() === 1 && now.getHours() >= 9 && !sameWeek(now, last) && elapsed >= 6 * 3_600_000;
        }
        default:
            return false;
    }
}
/* ------------------------------------------------------------------ */
/* 预览服务自托管                                                       */
/* ------------------------------------------------------------------ */
async function serverAlive() {
    try {
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 1500);
        const r = await fetch('http://' + SERVER_HOST + ':' + SERVER_PORT + '/api/status', { signal: controller.signal });
        clearTimeout(t);
        return r.ok;
    }
    catch {
        return false;
    }
}
function startDetachedServer(logger) {
    const serverJs = path.join(__dirname, 'server.js');
    if (!fs.existsSync(serverJs)) {
        logger.info('[arxiv-digest] dist/server.js 缺失，跳过服务自托管');
        return;
    }
    const child = spawn(process.execPath, [serverJs], {
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
    });
    child.on('error', (e) => logger.info('[arxiv-digest] 服务拉起失败: ' + e.message));
    child.unref();
    logger.info('[arxiv-digest] 已后台拉起看板服务 http://' + SERVER_HOST + ':' + SERVER_PORT);
}
/* ------------------------------------------------------------------ */
/* Agent Tool                                                          */
/* ------------------------------------------------------------------ */
function summarizeConfig(cfg) {
    return {
        domains: cfg.domains.map((id) => {
            const d = findDomain(id);
            return d ? d.id + ' (' + d.label + ')' : id;
        }),
        customDomains: cfg.customDomains.map((c) => c.label + ' [' + c.keywords.join('/') + ']'),
        authors: cfg.authors.map((id) => {
            const a = findAuthor(id);
            return a ? a.id + ' (' + a.name + ')' : id;
        }),
        customAuthors: cfg.customAuthors,
        topK: cfg.topK,
        schedule: cfg.schedule,
        outputDir: cfg.outputDir,
    };
}
function describeTool() {
    const presetDomains = PRESET_DOMAINS.map((d) => d.id + '=' + d.label).join(', ');
    const presetAuthors = PRESET_AUTHORS.map((a) => a.id + '=' + a.name).join(', ');
    return ('管理并运行 arXiv 深度解读订阅（dsh-arxiv-digest）。' +
        'actions: status=查看订阅与看板状态; list_presets=列出推荐领域/学者标签池; ' +
        'add=添加订阅领域或学者(domains/authors 传预设 id，也支持 custom_domain/custom_authors); ' +
        'remove=移除订阅(domains 传领域 id 或 "custom:标签", authors 传学者 id 或 "custom:姓名"); ' +
        'set_schedule=设置触发周期(schedule: every_12h|daily|every_2d|weekly); set_topk=设置每期精选篇数; ' +
        'set_output_dir=设置输出目录; run=立即后台抓取一期并增量写入看板(top/days 可选)。' +
        '推荐领域池: ' + presetDomains + '。推荐学者池: ' + presetAuthors + '。');
}
/* ------------------------------------------------------------------ */
/* 插件主体                                                             */
/* ------------------------------------------------------------------ */
export function apply(ctx, config) {
    let logger;
    try {
        logger = ctx.logger('arxiv-digest');
    }
    catch {
        logger = {
            info: (s) => console.log('[arxiv-digest] ' + s),
            warn: (s) => console.warn('[arxiv-digest] ' + s),
            error: (s) => console.error('[arxiv-digest] ' + s),
        };
    }
    let busy = false;
    let disposed = false;
    const outDirReady = async () => {
        const cfg = await loadConfig();
        const dir = resolveOutputDir(cfg);
        await ensureDir(dir);
        return dir;
    };
    const runOnce = async (trigger, top, days) => {
        if (busy)
            return '抓取已在进行中，请稍后用 status 查看。';
        busy = true;
        try {
            const result = await runPipelineOnce({ top, days, trigger });
            const dir = await outDirReady();
            await writeState(dir, { lastRunAt: new Date().toISOString(), lastIssueId: result.issueId ?? null });
            return result.ok
                ? '✅ ' + result.message + (result.issueId ? '（期 id: ' + result.issueId + '，打开 http://' + SERVER_HOST + ':' + SERVER_PORT + ' 查看）' : '')
                : '⚠️ ' + result.message;
        }
        catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            logger.error('抓取失败: ' + msg);
            return '❌ 抓取失败: ' + msg;
        }
        finally {
            busy = false;
        }
    };
    /* ---- 1) 预览服务 ---- */
    if (config.autoStartServer) {
        void serverAlive().then((alive) => {
            if (!alive && !disposed)
                startDetachedServer(logger);
        });
    }
    /* ---- 2) 启动时预热 Python 解析器（可选，失败不阻塞） ---- */
    void resolvePython().then((py) => {
        if (py)
            logger.info('Python 解析器就绪: ' + py);
    });
    /* ---- 3) 周期调度（60s 心跳） ---- */
    const heartbeat = setInterval(() => {
        void (async () => {
            if (busy || disposed)
                return;
            try {
                const cfg = await loadConfig();
                const dir = await outDirReady();
                const state = await readState(dir);
                if (!state.lastRunAt && config.autoRunOnBoot) {
                    logger.info('首次挂载，autoRunOnBoot=true，立即抓取一期');
                    await runOnce('scheduled');
                    return;
                }
                if (isDue(cfg.schedule, state.lastRunAt)) {
                    logger.info('周期 ' + cfg.schedule + ' 到期，自动抓取一期…');
                    await runOnce('scheduled');
                }
            }
            catch (e) {
                logger.warn('调度心跳异常: ' + (e instanceof Error ? e.message : String(e)));
            }
        })();
    }, 60_000);
    ctx.on('dispose', () => {
        disposed = true;
        clearInterval(heartbeat);
        logger.info('插件已卸载，定时任务停止');
    });
    /* ---- 4) Agent Tool ---- */
    ctx.tools.register(defineTool({
        name: 'arxiv_digest',
        description: describeTool(),
        parameters: {
            action: {
                type: 'string', required: true, enum: [
                    'status', 'list_presets', 'add', 'remove', 'set_schedule',
                    'set_topk', 'set_output_dir', 'get_config', 'run',
                ],
                description: '操作类型',
            },
            domains: {
                type: 'array', description: 'add/remove：领域预设 id 数组，自定义领域用 "custom:标签"',
                items: { type: 'string' },
            },
            authors: {
                type: 'array', description: 'add/remove：学者预设 id 数组，自定义学者用 "custom:姓名"',
                items: { type: 'string' },
            },
            custom_domain: {
                type: 'object', description: 'add：自定义领域 {label, keywords[], categories[]?}',
            },
            custom_authors: {
                type: 'array', description: 'add：自定义学者姓名数组', items: { type: 'string' },
            },
            schedule: {
                type: 'string', enum: SCHEDULE_OPTIONS.map((s) => s.id),
                description: 'set_schedule：触发周期',
            },
            topk: { type: 'number', description: 'set_topk：每期精选篇数 (1-20)' },
            output_dir: { type: 'string', description: 'set_output_dir：输出目录（支持 ~）' },
            top: { type: 'number', description: 'run：本次抓取篇数（默认取订阅 topK）' },
            days: { type: 'number', description: 'run：检索时间窗口天数（默认 30）' },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    ok: { type: 'boolean', required: true },
                    message: { type: 'string', required: true },
                    detail: { type: 'object' },
                },
            },
            render: (_args, value) => [{ type: 'text', text: value.message }],
        },
        async execute(args) {
            const cfg = await loadConfig();
            const dir = resolveOutputDir(cfg);
            switch (args.action) {
                case 'status': {
                    const data = await loadData(dir);
                    let papers = 0;
                    data.issues.forEach((i) => { papers += i.papers.length; });
                    const state = await readState(dir);
                    return {
                        ok: true,
                        message: '📊 arXiv 订阅状态\n' + JSON.stringify({
                            mode: data.mode,
                            issues: data.issues.length,
                            papers,
                            latestIssue: data.issues[0]?.id ?? null,
                            lastScheduledRun: state.lastRunAt,
                            schedule: cfg.schedule,
                            dashboard: 'http://' + SERVER_HOST + ':' + SERVER_PORT,
                            subscriptions: summarizeConfig(cfg),
                        }, null, 2),
                    };
                }
                case 'list_presets': {
                    return {
                        ok: true,
                        message: '推荐领域（' + PRESET_DOMAINS.length + '）：\n' +
                            PRESET_DOMAINS.map((d) => d.id + ' = ' + d.emoji + d.label + '（' + d.labelZh + '）').join('\n') +
                            '\n\n推荐学者（' + PRESET_AUTHORS.length + '）：\n' +
                            PRESET_AUTHORS.map((a) => a.id + ' = ' + a.name + (a.nameZh ? '（' + a.nameZh + '）' : '') + ' @ ' + a.affiliation).join('\n'),
                    };
                }
                case 'add': {
                    const unknownD = [];
                    for (const d of (args.domains ?? [])) {
                        if (d.startsWith('custom:'))
                            continue;
                        if (!findDomain(d))
                            unknownD.push(d);
                    }
                    const unknownA = [];
                    for (const a of (args.authors ?? [])) {
                        if (a.startsWith('custom:'))
                            continue;
                        if (!findAuthor(a))
                            unknownA.push(a);
                    }
                    if (unknownD.length || unknownA.length) {
                        return { ok: false, message: '❌ 未知预设 id：' + [...unknownD, ...unknownA].join(', ') + '（用 action=list_presets 查看可用 id）' };
                    }
                    for (const d of (args.domains ?? [])) {
                        if (d.startsWith('custom:')) {
                            const label = d.slice(7);
                            if (!cfg.customDomains.some((c) => c.label === label)) {
                                cfg.customDomains.push({ label, keywords: [label], categories: [] });
                            }
                        }
                        else if (!cfg.domains.includes(d))
                            cfg.domains.push(d);
                    }
                    for (const a of (args.authors ?? [])) {
                        if (a.startsWith('custom:')) {
                            const name2 = a.slice(7);
                            if (!cfg.customAuthors.includes(name2))
                                cfg.customAuthors.push(name2);
                        }
                        else if (!cfg.authors.includes(a))
                            cfg.authors.push(a);
                    }
                    const cd = args.custom_domain;
                    if (cd && cd.label) {
                        if (!cfg.customDomains.some((c) => c.label === cd.label)) {
                            cfg.customDomains.push({
                                label: String(cd.label),
                                keywords: Array.isArray(cd.keywords) ? cd.keywords.map(String) : [],
                                categories: Array.isArray(cd.categories) ? cd.categories.map(String) : [],
                            });
                        }
                    }
                    for (const a of (args.custom_authors ?? [])) {
                        if (!cfg.customAuthors.includes(String(a)))
                            cfg.customAuthors.push(String(a));
                    }
                    await saveConfig(cfg);
                    return { ok: true, message: '✅ 已添加订阅\n' + JSON.stringify(summarizeConfig(cfg), null, 2) };
                }
                case 'remove': {
                    const before = JSON.stringify(cfg);
                    for (const d of (args.domains ?? [])) {
                        if (d.startsWith('custom:')) {
                            const label = d.slice(7);
                            cfg.customDomains = cfg.customDomains.filter((c) => c.label !== label);
                        }
                        else {
                            cfg.domains = cfg.domains.filter((x) => x !== d);
                        }
                    }
                    for (const a of (args.authors ?? [])) {
                        if (a.startsWith('custom:')) {
                            const name2 = a.slice(7);
                            cfg.customAuthors = cfg.customAuthors.filter((x) => x !== name2);
                        }
                        else {
                            cfg.authors = cfg.authors.filter((x) => x !== a);
                        }
                    }
                    if (JSON.stringify(cfg) === before)
                        return { ok: true, message: '没有匹配到要移除的条目' };
                    await saveConfig(cfg);
                    return { ok: true, message: '✅ 已移除\n' + JSON.stringify(summarizeConfig(cfg), null, 2) };
                }
                case 'set_schedule': {
                    const s = String(args.schedule);
                    if (!SCHEDULE_OPTIONS.some((o) => o.id === s)) {
                        return { ok: false, message: '❌ 无效周期，可用: ' + SCHEDULE_OPTIONS.map((o) => o.id).join(', ') };
                    }
                    cfg.schedule = s;
                    await saveConfig(cfg);
                    const opt = SCHEDULE_OPTIONS.find((o) => o.id === s);
                    return { ok: true, message: '✅ 触发周期已设为 ' + opt?.label + '（cron: ' + opt?.cron + ' ' + opt?.timezone + '）' };
                }
                case 'set_topk': {
                    const k = Math.round(Number(args.topk));
                    if (!Number.isFinite(k) || k < 1 || k > 20) {
                        return { ok: false, message: '❌ topk 需在 1-20 之间，候选: ' + TOPK_OPTIONS.join(', ') };
                    }
                    cfg.topK = k;
                    await saveConfig(cfg);
                    return { ok: true, message: '✅ 每期精选篇数已设为 ' + k };
                }
                case 'set_output_dir': {
                    if (!args.output_dir || typeof args.output_dir !== 'string') {
                        return { ok: false, message: '❌ 缺少 output_dir' };
                    }
                    cfg.outputDir = args.output_dir.trim();
                    await saveConfig(cfg);
                    await ensureDir(resolveOutputDir(cfg));
                    return { ok: true, message: '✅ 输出目录已设为 ' + cfg.outputDir };
                }
                case 'get_config': {
                    return { ok: true, message: JSON.stringify(summarizeConfig(cfg), null, 2) };
                }
                case 'run': {
                    const data = await loadData(dir);
                    const seen = seenPaperIds(data);
                    void runOnce('manual', args.top ? Math.round(Number(args.top)) : undefined, args.days ? Math.round(Number(args.days)) : undefined)
                        .then((msg) => logger.info('run 结果: ' + msg));
                    return {
                        ok: true,
                        message: '🛰 已开始后台抓取（当前已读 ' + seen.size + ' 篇，抓取约需 3-5 分钟）。稍后用 action=status 查看进度与新期 id。',
                    };
                }
                default:
                    return { ok: false, message: '❌ 未知 action: ' + String(args.action) };
            }
        },
        presentCall: (args) => ({
            card: 'generic',
            title: 'arXiv 订阅管理: ' + String(args.action),
            kind: 'other',
            rawInput: args,
        }),
    }));
    logger.info('插件已挂载：定时调度（' + (config.autoRunOnBoot ? 'boot 即抓' : '按订阅周期') + '）+ arxiv_digest 工具 + 看板服务'
        + ' http://' + SERVER_HOST + ':' + SERVER_PORT);
}
//# sourceMappingURL=index.js.map