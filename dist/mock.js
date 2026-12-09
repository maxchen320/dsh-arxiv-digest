/* ---------------- SVG 手绘架构图（data URI，避免外部文件依赖） ---------------- */
function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function svgWrap(w, h, body) {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" font-family="Segoe UI,PingFang SC,Microsoft YaHei,sans-serif">' +
        '<rect width="100%" height="100%" fill="#ffffff" rx="10"/>' +
        '<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
        '<path d="M0,0 L10,5 L0,10 z" fill="#94a3b8"/></marker></defs>' +
        body +
        '<text x="' + (w - 12) + '" y="' + (h - 10) + '" font-size="10" fill="#cbd5e1" text-anchor="end">示意图 · 阶段2 Mock</text>' +
        '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
function blk(x, y, w, h, fill, stroke, label, fs = 13) {
    return ('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="9" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.4"/>' +
        '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 + fs * 0.36) + '" font-size="' + fs + '" fill="#1f2937" text-anchor="middle">' + esc(label) + '</text>');
}
function arr(x1, y1, x2, y2, label = '') {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    return ('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#94a3b8" stroke-width="1.6" marker-end="url(#arr)"/>' +
        (label ? '<text x="' + mx + '" y="' + (my - 6) + '" font-size="11" fill="#64748b" text-anchor="middle">' + esc(label) + '</text>' : ''));
}
function figure1AgentFlow() {
    let b = '';
    b += blk(20, 130, 110, 44, '#eef2ff', '#6366f1', '用户查询');
    b += blk(170, 130, 120, 44, '#eff6ff', '#3b82f6', '任务规划器');
    b += blk(330, 130, 120, 44, '#eff6ff', '#3b82f6', '工具路由器');
    b += blk(490, 40, 120, 40, '#f0fdf4', '#22c55e', '检索工具', 12);
    b += blk(490, 130, 120, 40, '#f0fdf4', '#22c55e', '代码执行', 12);
    b += blk(490, 220, 120, 40, '#f0fdf4', '#22c55e', '数据库查询', 12);
    b += blk(330, 248, 120, 44, '#fff7ed', '#f97316', '结果校验器');
    b += blk(150, 248, 120, 44, '#f5f3ff', '#8b5cf6', '答案合成');
    b += arr(130, 152, 170, 152);
    b += arr(290, 152, 330, 152);
    b += arr(450, 145, 490, 62);
    b += arr(450, 152, 490, 150);
    b += arr(450, 162, 490, 238);
    b += arr(490, 262, 450, 268, '汇总');
    b += arr(330, 268, 270, 268);
    b += arr(150, 268, 78, 268);
    // 反馈虚线：校验器 -> 规划器
    b += '<path d="M 388 248 C 400 170, 360 152, 290 150" fill="none" stroke="#f97316" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#arr)"/>';
    b += '<text x="392" y="185" font-size="11" fill="#ea580c">不通过则重规划</text>';
    return svgWrap(720, 320, b);
}
function figure1PyraCache() {
    let b = '';
    // 左：金字塔逐层预算
    const layers = [1.0, 0.86, 0.72, 0.58, 0.44, 0.3, 0.18];
    layers.forEach((f, i) => {
        const w = Math.round(220 * f);
        const x = 40 + Math.round((220 - w) / 2);
        const y = 34 + i * 34;
        const fill = i < 2 ? '#e0e7ff' : i < 4 ? '#eef2ff' : '#f5f3ff';
        b += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="26" rx="6" fill="' + fill + '" stroke="#818cf8"/>';
        b += '<text x="' + (x + w / 2) + '" y="' + (y + 17) + '" font-size="11" fill="#3730a3" text-anchor="middle">第 ' + (i + 1) + ' 层 · 预算 ' + Math.round(f * 100) + '%</text>';
    });
    b += '<text x="150" y="290" font-size="12" fill="#64748b" text-anchor="middle">金字塔式逐层 KV 预算：浅层保留更多</text>';
    // 右：在线流程
    b += blk(380, 40, 150, 40, '#eff6ff', '#3b82f6', '新 Token 进入');
    b += blk(560, 40, 130, 40, '#eff6ff', '#3b82f6', '注意力熵打分', 12);
    b += blk(470, 120, 150, 40, '#fef9c3', '#eab308', '驱逐候选池');
    b += blk(470, 200, 150, 40, '#ecfdf5', '#10b981', '语义聚类合并', 12);
    b += blk(250, 200, 150, 40, '#f5f3ff', '#8b5cf6', '更新 KV 缓存');
    b += arr(530, 60, 560, 60);
    b += arr(600, 80, 600, 118, '');
    b += arr(470, 140, 400, 200, '');
    b += arr(470, 220, 400, 220);
    b += '<text x="622" y="150" font-size="11" fill="#64748b">低分优先驱逐</text>';
    return svgWrap(720, 320, b);
}
function figure1OmniParse() {
    let b = '';
    b += blk(30, 40, 130, 44, '#f8fafc', '#64748b', '文档页面图像');
    b += blk(30, 130, 130, 44, '#f8fafc', '#64748b', 'OCR 文本序列');
    b += blk(230, 40, 170, 44, '#eef2ff', '#6366f1', '视觉塔 ViT 编码');
    b += blk(230, 130, 170, 44, '#eef2ff', '#6366f1', '文本塔 编码');
    b += blk(210, 210, 210, 46, '#fdf4ff', '#d946ef', '跨模态版式融合层');
    b += blk(480, 120, 140, 44, '#fff7ed', '#f97316', '统一解码器');
    b += blk(660, 60, 40, 170, '#ecfdf5', '#10b981', 'JSON', 11);
    b += arr(160, 62, 230, 62);
    b += arr(160, 152, 230, 152);
    b += arr(315, 84, 315, 210, '下采样对齐');
    b += arr(400, 152, 315, 214);
    b += arr(420, 233, 500, 164, '');
    b += arr(620, 142, 660, 142);
    return svgWrap(720, 280, b);
}
function figure2OmniParse() {
    let b = '';
    b += blk(40, 60, 180, 70, '#eff6ff', '#3b82f6', '任务A 掩码版式重建', 13);
    b += '<text x="130" y="150" font-size="11" fill="#64748b" text-anchor="middle">遮挡 30% 版面块，重建布局树</text>';
    b += blk(270, 60, 180, 70, '#fef9c3', '#eab308', '任务B 阅读顺序预测', 13);
    b += '<text x="360" y="150" font-size="11" fill="#64748b" text-anchor="middle">多栏/跨页文本流排序</text>';
    b += blk(500, 60, 180, 70, '#ecfdf5', '#10b981', '任务C 表格结构对齐', 13);
    b += '<text x="590" y="150" font-size="11" fill="#64748b" text-anchor="middle">单元格坐标与逻辑行列对齐</text>';
    b += blk(300, 200, 180, 44, '#f5f3ff', '#8b5cf6', '共享主干联合训练');
    b += arr(130, 130, 340, 200);
    b += arr(360, 130, 390, 200);
    b += arr(590, 130, 440, 200);
    return svgWrap(720, 260, b);
}
function figure1SpecServe() {
    let b = '';
    b += blk(30, 100, 110, 44, '#f8fafc', '#64748b', '混合负载');
    b += blk(190, 40, 140, 44, '#fef9c3', '#eab308', '草稿模型 (小)');
    b += blk(190, 160, 140, 44, '#eef2ff', '#6366f1', '目标模型 (大)');
    b += blk(390, 100, 130, 44, '#ecfdf5', '#10b981', '逐 Token 验证');
    b += blk(560, 100, 130, 44, '#eff6ff', '#3b82f6', 'SLO 调度器');
    b += arr(140, 122, 190, 62);
    b += arr(140, 130, 190, 182);
    b += arr(330, 62, 430, 116, '投机草稿');
    b += arr(330, 182, 430, 132, '并行预填充');
    b += arr(520, 122, 560, 122);
    b += '<path d="M 625 144 C 625 240, 260 250, 260 204" fill="none" stroke="#3b82f6" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#arr)"/>';
    b += '<text x="430" y="245" font-size="11" fill="#2563eb">动态调节草稿长度 K：拥堵时减小</text>';
    return svgWrap(720, 270, b);
}
function figure1RepoSail() {
    let b = '';
    b += blk(30, 40, 150, 44, '#f8fafc', '#64748b', '仓库符号图谱');
    b += blk(30, 130, 150, 44, '#f8fafc', '#64748b', '文件依赖索引');
    b += blk(250, 85, 140, 44, '#eef2ff', '#6366f1', '导航 Agent');
    b += blk(450, 40, 130, 40, '#eff6ff', '#3b82f6', '定位符号', 12);
    b += blk(450, 110, 130, 40, '#eff6ff', '#3b82f6', '读取上下文', 12);
    b += blk(450, 180, 130, 40, '#eff6ff', '#3b82f6', '生成补丁', 12);
    b += blk(610, 110, 90, 40, '#ecfdf5', '#10b981', '沙箱测试', 12);
    b += arr(180, 62, 250, 96);
    b += arr(180, 152, 250, 120);
    b += arr(390, 100, 450, 60);
    b += arr(390, 110, 450, 128);
    b += arr(390, 122, 450, 198);
    b += arr(580, 60, 640, 128, '');
    b += arr(580, 130, 610, 130, '');
    b += arr(580, 200, 640, 132, '');
    b += '<path d="M 610 150 C 560 230, 330 230, 318 129" fill="none" stroke="#f97316" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#arr)"/>';
    b += '<text x="470" y="245" font-size="11" fill="#ea580c">测试失败反馈回导航循环</text>';
    return svgWrap(720, 270, b);
}
function figure1EchoLM() {
    let b = '';
    b += blk(30, 50, 130, 40, '#f8fafc', '#64748b', '用户语音流', 12);
    b += blk(210, 50, 140, 40, '#eef2ff', '#6366f1', '语义分块器', 12);
    b += blk(400, 50, 130, 40, '#eff6ff', '#3b82f6', '流式 LLM', 12);
    b += blk(570, 50, 120, 40, '#ecfdf5', '#10b981', '语音单元', 12);
    b += blk(400, 150, 130, 40, '#fef9c3', '#eab308', '声码器', 12);
    b += blk(210, 150, 140, 40, '#f8fafc', '#64748b', '回复音频流', 12);
    b += blk(30, 220, 660, 36, '#f5f3ff', '#8b5cf6', '全双工环形缓冲：边听边想边说，打断即时生效', 12);
    b += arr(160, 70, 210, 70);
    b += arr(350, 70, 400, 70);
    b += arr(530, 70, 570, 70);
    b += arr(630, 90, 465, 150, '');
    b += arr(400, 170, 350, 170);
    return svgWrap(720, 270, b);
}
function figure1WorldWeaver() {
    let b = '';
    b += blk(30, 90, 140, 44, '#f8fafc', '#64748b', '历史视频帧');
    b += blk(220, 90, 150, 44, '#eef2ff', '#6366f1', '视频世界模型');
    b += blk(220, 180, 150, 40, '#fdf4ff', '#d946ef', '可组合场景库', 12);
    b += blk(430, 40, 130, 40, '#eff6ff', '#3b82f6', '候选动作A', 12);
    b += blk(430, 100, 130, 40, '#eff6ff', '#3b82f6', '候选动作B', 12);
    b += blk(430, 160, 130, 40, '#eff6ff', '#3b82f6', '候选动作C', 12);
    b += blk(610, 95, 90, 44, '#ecfdf5', '#10b981', ' rollout 评估与择优');
    b += arr(170, 112, 220, 112);
    b += arr(295, 134, 295, 180);
    b += arr(370, 100, 430, 60);
    b += arr(370, 112, 430, 120);
    b += arr(370, 126, 430, 180);
    b += arr(560, 60, 640, 108, '');
    b += arr(560, 120, 610, 117, '');
    b += arr(560, 180, 640, 128, '');
    return svgWrap(720, 240, b);
}
/* ---------------- 论文记录 ---------------- */
const p1 = {
    arxivId: '2512.90001',
    title: 'AgentFlow: Training Tool-Using LLM Agents with Verifiable Workflow Rewards',
    authors: ['L. Chen', 'H. Wang', 'M. Okafor', 'R. Iyer'],
    primaryCategory: 'cs.AI',
    score: 9.4,
    oneLiner: '给多步工具调用的每一步都配上能实际执行的检查器（参数校验/单测/引用核对），检查结果拼成分步奖励，让智能体训练时清楚知道哪一步做错了。',
    scoreReason: '同时命中「LLM Agent」与「Reasoning & RL」两个订阅领域：把可验证奖励从数学推理推广到多步工具调用工作流，是对订阅主题的直接推进。',
    matchedDomains: ['llm-agent', 'reasoning-rl'],
    matchedAuthors: [],
    abstract: 'Tool-using agents are usually trained with sparse outcome rewards, which makes credit assignment across long multi-step workflows difficult. We introduce AgentFlow, which decomposes each task into a typed workflow graph whose edges are guarded by executable verifiers (schema checks, unit tests, citation checks). Verifier pass rates compose into dense workflow rewards, optimized with step-level advantage estimation. AgentFlow improves success rates by 14.2 points on three agentic benchmarks over strong RL and SFT baselines.',
    absUrl: 'https://arxiv.org/abs/2512.90001',
    pdfUrl: 'https://arxiv.org/pdf/2512.90001',
    problem: '工具型 Agent 的强化学习目前主要依赖**稀疏的结果奖励**（任务最终成功/失败），导致两个核心问题：\n\n1. **信用分配困难**：一个 20 步的工具调用链失败时，无法判断是规划错了、工具选错了还是参数填错了；\n2. **SFT 轨迹模仿泛化差**：模仿人类标注轨迹的 Agent 在工具 API 变更、任务分布漂移时性能骤降。\n\n本文要回答的问题是：能否为多步工具工作流构造**密集且可验证**的奖励信号，让 RL 真正可用于 Agent 训练？',
    method: 'AgentFlow 的核心思想是把一次任务执行建模为**类型化的工作流图**（workflow graph），图中每条边配备一个**可执行检查器**：\n\n- **Schema 检查器**：工具入参/出参是否符合声明；\n- **单元测试检查器**：代码执行类步骤必须通过沙箱测试；\n- **引用核对检查器**：检索类步骤的结论必须能回溯到来源片段。\n\n每个检查器的通过率按步骤加权组合成 **workflow reward**，再用步级优势估计（step-level advantage）做 GRPO 式策略梯度更新。与结果奖励相比，奖励密度提升约 40 倍，且每个奖励分量都可解释、可审计。',
    figures: [
        { caption: '图 1：AgentFlow 总体架构——工作流图与可验证检查器', src: figure1AgentFlow() },
    ],
    mermaid: 'graph LR\n  T[任务输入] --> P[规划器生成工作流图]\n  P --> X[逐步执行工具调用]\n  X --> V[检查器逐边验证]\n  V -->|通过| C[合成 workflow reward]\n  V -->|失败| P\n  C --> G[步级优势估计与更新]',
    experiments: '在三个基准上与 ReAct、Reflexion、轨迹 SFT、结果奖励 GRPO 对比（成功率，3 次种子平均）：\n\n- **ToolBench-X**：82.4%，较结果奖励 GRPO 提升 **+14.2**；\n- **WebArena-Lite**：67.8%（+11.9）；\n- **GAIA-like 多跳问答**：74.1%（+9.7）。\n\n步级错误定位准确率从 41% 提升到 73%——说明密集奖励确实改善了信用分配，而不只是提高成功率。训练成本方面，检查器开销约占推理时间的 6%，可忽略。',
    ablation: {
        intro: '在 ToolBench-X 上逐个移除组件（其余保持不变，3 种子平均成功率）：',
        table: {
            columns: ['配置', '成功率 (%)', 'Δ vs 完整模型'],
            rows: [
                ['AgentFlow 完整模型', '82.4', '—'],
                ['– workflow reward（退回结果奖励）', '71.9', '-10.5'],
                ['– 步级优势估计（改为整轨迹优势）', '76.3', '-6.1'],
                ['– 检查器多样性（仅保留 schema 检查）', '78.8', '-3.6'],
                ['– 难度课程学习', '80.1', '-2.3'],
            ],
        },
        conclusion: '**贡献最大的是可验证 workflow reward**（移除后 -10.5）：密集、可解释的奖励信号是整个方法成立的前提；其次是步级优势估计（-6.1），它决定了密集奖励能否被正确消费。检查器多样性只贡献 3.6，说明奖励的"存在"比"更丰富"更重要。',
    },
    insights: {
        positives: [
            '可执行检查器是免费的奖励来源：工程系统里现成的 schema 校验/单测稍加封装即可变成 RL 信号，落地门槛低',
            '把"奖励"从黑盒模型评分（LLM-as-judge）换成可验证执行，规避了 reward hacking 的一大类风险',
            '步级优势估计的实现（轨迹内基线 + 步归一化）值得在任意多步决策任务中复用',
        ],
        limitations: [
            '检查器只覆盖了可执行验证的任务类型；开放域任务（写作、咨询类）仍需模型评分，两种奖励如何混合未探索',
            '工作流图结构目前由规划器一次性生成，执行中动态改图（如发现新依赖）的机制较简单',
            '评估基准以工具调用为主，对长程交互（数天跨度）任务的适用性存疑',
        ],
    },
};
const p2 = {
    arxivId: '2512.90002',
    title: 'PyraCache: Layer-Adaptive KV Cache Eviction for Long-Horizon Agents',
    authors: ['Y. Tanaka', 'Tri Dao', 'S. Park'],
    primaryCategory: 'cs.LG',
    score: 9.1,
    oneLiner: '按"层"分配 KV 缓存预算：浅层多留、深层少留，再配语义聚类合并，用四分之一的显存跑出几乎不掉点的长对话。',
    scoreReason: '命中订阅领域「KV Cache & Inference」，且作者列表包含订阅学者 Tri Dao；提出按层异构分配缓存预算的新视角。',
    matchedDomains: ['kv-cache'],
    matchedAuthors: ['tri-dao'],
    abstract: 'KV caches grow linearly with interaction length, but uniform eviction budgets ignore the fact that different transformer layers attend with very different entropy profiles. PyraCache profiles per-layer attention entropy offline and allocates cache budgets in a pyramid: shallow layers keep more, deep layers keep less. Combined with attention-sink preservation and semantic clustering of evicted tokens, PyraCache matches full-cache accuracy on long-horizon agent traces with 25% of the memory and 38% higher throughput.',
    absUrl: 'https://arxiv.org/abs/2512.90002',
    pdfUrl: 'https://arxiv.org/pdf/2512.90002',
    problem: '长程 Agent 会话（代码仓库级任务、多轮浏览）中 **KV 缓存随交互长度线性膨胀**，几轮下来就把推理显存吃满。现有方案（H2O、SnapKV 等）对所有层使用**统一驱逐预算**，但不同层的注意力分布差异极大——深层往往聚焦少数关键 token，浅层反而需要广泛上下文。统一预算要么伤害浅层、要么浪费深层。',
    method: 'PyraCache 分两阶段：\n\n1. **离线画像**：在代表性任务上统计每层注意力熵与 sink-token 分布，拟合出一条"层-预算"曲线，呈金字塔形：第 1-8 层保留 70-100% 预算，24 层以后仅需 15-30%；\n2. **在线驱逐**：每个解码步只对进入候选池的 token 打分（注意力熵近似，O(1) 更新），并强制保留每层 attention sink；被驱逐的 token 先经**语义聚类**，每簇仅保留质心，避免相邻语义 token 一起丢失。\n\n全过程无需重训练，对任意 Transformer 推理引擎即插即用。',
    figures: [
        { caption: '图 2：金字塔逐层预算分配与在线驱逐流程', src: figure1PyraCache() },
    ],
    experiments: '在 LongBench 与自建的 200 条长程 Agent 轨迹复放集上评测（精度为任务得分，效率为端到端吞吐）：\n\n- **精度**：缓存压缩到 25% 时，PyraCache 得分 79.8，仅比全缓存低 0.4；同预算下 H2O 为 74.5、SnapKV 为 76.1；\n- **吞吐**：长序列（32K+）吞吐提升 **+38%**，OOM-free 最大上下文从 48K 扩展到 128K；\n- **画像开销**：离线画像仅 20 分钟（单卡），换模型需重跑，但无需训练。',
    ablation: {
        intro: '固定 25% 缓存预算，逐个移除组件后的任务得分：',
        table: {
            columns: ['配置', '得分', 'Δ vs 完整模型'],
            rows: [
                ['PyraCache 完整模型', '79.8', '—'],
                ['– 分层金字塔预算（退回统一预算）', '74.5', '-5.3'],
                ['– attention sink 保底', '76.2', '-3.6'],
                ['– 语义聚类（直接逐 token 驱逐）', '77.9', '-1.9'],
            ],
        },
        conclusion: '**分层预算是最大功臣（-5.3）**——论文的核心洞察正是"层间异构性"，拿掉它整个方法退化为普通驱逐。attention sink 保底其次（-3.6）：开头的系统提示/工具说明 token 被误驱逐会造成灾难性遗忘。语义聚类只贡献 1.9，属于锦上添花。',
    },
    insights: {
        positives: [
            '"按层异构分配预算"的思路可以推广到 attention 后的其他缓存（如 MoE 路由缓存、活动统计）',
            '离线画像 + 在线执行的两段式设计，把昂贵的分析放在部署前，在线开销几乎为零',
            '与 PagedAttention 等显存管理系统正交，论文实测可叠加',
        ],
        limitations: [
            '画像曲线依赖任务分布：换了高度不同的任务（如纯检索 vs 代码代理）需要重新画像',
            '语义聚类用的是一个轻量 embedding 模型，多语言场景下聚类质量未验证',
            '只评测了 7B-14B 模型，超大规模 MoE 模型的层间差异模式可能不同',
        ],
    },
};
const p3 = {
    arxivId: '2512.90003',
    title: 'ThoughtMesh: Graph-Structured Process Rewards for Mathematical Reasoning',
    authors: ['A. Petrov', 'J. Liu', 'K. Tanaka'],
    primaryCategory: 'cs.LG',
    score: 9.0,
    oneLiner: '把一道题的多条解题过程拼成一张图再逐步打分，让共享的推理步骤互相校准，过程评分更一致也更准。',
    scoreReason: '命中「Reasoning & RL」订阅领域；指出链式过程奖励模型（PRM）在分支推理下的打分不一致问题并给出图结构方案。',
    matchedDomains: ['reasoning-rl'],
    matchedAuthors: [],
    abstract: 'Chain-based process reward models score each step in isolation, producing inconsistent judgments when reasoning branches share prefixes. ThoughtMesh represents reasoning traces as a DAG, propagates step representations over shared prefixes via message passing, and trains with a consistency contrastive objective plus a step-value head. ThoughtMesh improves MATH-level process supervision accuracy by 6.8 points and cuts reward-label disagreement on shared prefixes by half.',
    absUrl: 'https://arxiv.org/abs/2512.90003',
    pdfUrl: 'https://arxiv.org/pdf/2512.90003',
    problem: '过程奖励模型（PRM）逐步给推理打分，但训练数据里的推理轨迹是**多条分支共享前缀**的（同一问题不同解法走到一半汇合）。链式 PRM 对每步孤立打分，导致：\n\n1. **前缀不一致**：相同的推导步骤在不同轨迹里得分差异可达 0.4+；\n2. **分支无法互相校准**：一条分支发现的错误无法传播修正另一条分支的同位步骤。',
    method: 'ThoughtMesh 把一个题目的所有采样轨迹合并为**推理 DAG**：相同文本的步骤合并为共享节点。然后在 DAG 上做**消息传递**（2 层 GAT），让每个步骤的表征包含"哪些解法经过我、通向哪里"的全局信息。训练目标有二：\n\n- **一致性对比损失**：共享前缀的节点在不同轨迹中的价值头输出应一致；\n- **步级价值头**：以最终答案正确性 + 人工步级标注为监督。\n\n推理时 PRM 对候选步骤打分即用其 DAG 表征，无需显式建图。',
    figures: [],
    mermaid: 'graph TD\n  Q[问题输入] --> S1[步骤1: 形式化]\n  S1 --> S2a[路径A: 代数推导]\n  S1 --> S2b[路径B: 构造验证]\n  S2a --> S3[共享汇合步骤]\n  S2b --> S3\n  S3 --> S4[DAG 消息传递]\n  S4 --> S5[一致性对比打分]\n  S5 --> A[答案与步级奖励]',
    experiments: '以 GPT-4 级别人工标注为金标，在 MATH-PRM 评测集上：\n\n- **步级判定准确率**：ThoughtMesh 81.2% vs 链式 PRM 基线 74.4%（**+6.8**）；\n- **共享前缀打分方差**：下降 52%（0.31 → 0.15）；\n- **下游效果**：用 ThoughtMesh 做 best-of-N 选择，MATH 准确率 62.1% → 67.9%（N=16）。\n\n消息传递只增加 7% 推理时延（建图可离线批量完成）。',
    ablation: {
        intro: '移除各组件后的步级判定准确率：',
        table: {
            columns: ['配置', '准确率 (%)', 'Δ vs 完整模型'],
            rows: [
                ['ThoughtMesh 完整模型', '81.2', '—'],
                ['– DAG 消息传递（退回链式孤立打分）', '74.4', '-6.8'],
                ['– 一致性对比损失', '78.3', '-2.9'],
                ['– 共享节点合并（保留分支结构但独立打分）', '77.1', '-4.1'],
            ],
        },
        conclusion: '**最大贡献来自 DAG 建模本身（消息传递 + 节点合并合计贡献超过 10 分）**：结构先验是主要收益来源；一致性对比损失是让该结构被有效利用的训练信号（-2.9）。只建图不做消息传递（-4.1 的"保留分支但独立打分"行）证明收益不能仅靠数据组织方式解释。',
    },
    insights: {
        positives: [
            '"轨迹合并成 DAG 再打分"对任何过程监督任务都成立，代码推理、agent 轨迹评估可平移',
            '一致性对比损失简单易实现，是对现有 PRM 训练的低成本增强',
            '推理时无需建图的蒸馏设计（DAG 表征蒸馏进步级编码器）工程友好',
        ],
        limitations: [
            'DAG 构建依赖步骤文本精确匹配去重，措辞不同但语义相同的步骤无法共享（论文承认 23% 的应合并节点未合并）',
            '数学题的分支天然清晰，开放式推理（如规划任务）建图噪声较大',
            '人工标注金标只有 5K 题，评测规模有限',
        ],
    },
};
const p4 = {
    arxivId: '2512.90004',
    title: 'OmniParse: Unified Document Understanding with Layout-Aware Vision-Language Pretraining',
    authors: ['F. Alvarez', 'W. Zhao', 'D. Kim'],
    primaryCategory: 'cs.CV',
    score: 8.8,
    oneLiner: '教模型做三件版面"小游戏"（遮住版面猜布局、预测阅读顺序、对齐表格行列），让文档理解模型用更少数据达到更高精度。',
    scoreReason: '命中「Multimodal / VLM」订阅领域；文档智能是 VLM 落地最广的场景之一，三个自监督预训练任务设计干净。',
    matchedDomains: ['multimodal'],
    matchedAuthors: [],
    abstract: 'Document understanding requires joint reasoning over page images, reading order, and table structure. OmniParse pretrains a dual-tower vision-language encoder with three layout-aware objectives: masked layout reconstruction, reading-order prediction, and table structure alignment. With a unified decoder, OmniParse sets new state of the art on DocVQA (94.1), TableBank-F1 (91.7), and long-document information extraction, using 40% less pretraining data than prior work.',
    absUrl: 'https://arxiv.org/abs/2512.90004',
    pdfUrl: 'https://arxiv.org/pdf/2512.90004',
    problem: '文档理解（扫描件、PDF 报告、表格）需要同时推理**页面图像、阅读顺序、表格结构**三个层面。现有方法要么只做 OCR 后处理（丢失版面语义），要么用通用 VLM 微调（对版面结构不敏感，长文档跨页信息整合差）。缺乏针对"版面"的预训练目标是核心缺口。',
    method: '双塔编码器（ViT 视觉塔 + 文本塔）+ 三个**版面感知自监督任务**联合预训练：\n\n1. **掩码版式重建**：随机遮挡 30% 的版面块（段落/图/表区域），重建布局树；\n2. **阅读顺序预测**：对多栏、跨页文本流做排序学习；\n3. **表格结构对齐**：单元格视觉坐标与逻辑行列号做对比对齐。\n\n预训练后再接统一解码器，支持抽取式（JSON）与生成式（Markdown/Freeform）两种输出。',
    figures: [
        { caption: '图 1：双塔架构与跨模态版式融合层', src: figure1OmniParse() },
        { caption: '图 2：三个版面感知预训练任务', src: figure2OmniParse() },
    ],
    experiments: '三大类基准全面刷新 SOTA：\n\n- **DocVQA**：94.1（此前最佳 92.6）；\n- **TableBank 结构 F1**：91.7（+3.2）；\n- **长文档信息抽取（自建 10K 财报集）**：字段级 F1 88.4，跨页字段整合错误减少 41%。\n\n效率：预训练数据量比同类方法少 40%（版面任务信号效率更高），推理单页 380ms（A100）。',
    ablation: {
        intro: '移除各预训练任务后的平均任务得分（三基准归一化）：',
        table: {
            columns: ['配置', '得分', 'Δ vs 完整模型'],
            rows: [
                ['OmniParse 完整模型', '91.4', '—'],
                ['– 掩码版式重建', '85.9', '-5.5'],
                ['– 阅读顺序预测', '88.2', '-3.2'],
                ['– 表格结构对齐', '89.6', '-1.8'],
                ['– 跨模态融合层（双塔直连解码器）', '84.7', '-6.7'],
            ],
        },
        conclusion: '**跨模态融合层贡献最大（-6.7）**，其次是掩码版式重建（-5.5）——版面语义的注入是性能核心来源。阅读顺序预测（-3.2）对长文档收益最明显，表格对齐（-1.8）在表格占比低的数据集上贡献有限。',
    },
    insights: {
        positives: [
            '三个预训练任务都不需要人工标注，可用企业内海量存量 PDF 直接训练，落地成本极低',
            '版面感知的思路可扩展到 PPT、网页截图等其他结构化视觉文档',
            '跨页整合能力对长报告场景是实打实的差异化',
        ],
        limitations: [
            '对扫描质量差的 historic 文档（噪声、倾斜）性能下降明显，未做针对性增强',
            '统一解码器在生成式输出上的幻觉率仍高于抽取式（3.1% vs 0.8%）',
            '表格对齐任务对无线表格（无分隔线的布局表格）效果一般',
        ],
    },
};
const p5 = {
    arxivId: '2512.90005',
    title: 'SpecServe: SLO-Aware Speculative Decoding for Serving Heterogeneous Agent Workloads',
    authors: ['Q. Ren', 'Song Han', 'V. Menon'],
    primaryCategory: 'cs.DC',
    score: 8.6,
    oneLiner: '给投机解码装了个红绿灯调度器：系统忙时少投机保住响应速度、闲时多投机抢吞吐，动态平衡不同租户的延迟要求。',
    scoreReason: '命中「KV Cache & Inference」订阅领域，作者包含订阅学者 Song Han；投机解码与 SLO 服务目标的联合优化有直接工程价值。',
    matchedDomains: ['kv-cache'],
    matchedAuthors: ['song-han'],
    abstract: 'Speculative decoding boosts single-request latency but can starve concurrent requests under SLO constraints. SpecServe introduces an SLO-aware scheduler that dynamically adjusts draft length K per request based on queue depth, token-level acceptance telemetry, and per-tenant latency targets. On production-trace replay, SpecServe improves goodput by 31% over static speculative serving while meeting P99 SLOs for 98.7% of requests.',
    absUrl: 'https://arxiv.org/abs/2512.90005',
    pdfUrl: 'https://arxiv.org/pdf/2512.90005',
    problem: '投机解码（speculative decoding）在**单请求**场景收益明显，但在多租户混合负载（不同 SLO、不同请求长度）下，草稿模型抢占算力会导致尾部请求 P99 延迟爆炸。现有投机服务系统用**静态草稿长度 K**，无法在吞吐与尾延迟之间自适应权衡。',
    method: 'SpecServe 的调度器维护三个实时信号：\n\n1. **队列深度**：每租户的等待队列长度；\n2. **接受率遥测**：滑动窗口统计当前负载下草稿 token 接受率；\n3. **SLO 余量**：请求已用时间与 P99 目标的比值。\n\n据此按请求动态设定草稿长度 K（1 = 退化为普通解码）：SLO 余量紧张或接受率低时 K→1 保延迟，余量充足时 K→8 榨吞吐。调度求解是一个轻量 LP，每 50ms 重算一次。',
    figures: [
        { caption: '图 3：SpecServe 架构——SLO 调度器反馈控制草稿长度', src: figure1SpecServe() },
    ],
    experiments: '生产 trace 复放（8 天、120 万请求、37 个租户）：\n\n- **Goodput**（满足 SLO 的有效吞吐）：+31% vs 静态 K=4；\n- **P99 达标率**：98.7%（静态方案仅 83.2%）；\n- **平均 token 延迟**：反而降低 12%（更聪明的 K 分配减少了无效草稿计算）。',
    ablation: {
        intro: '去掉调度器的某个信号源后的 Goodput 变化：',
        table: {
            columns: ['配置', 'Goodput (req/s)', 'Δ vs 完整模型'],
            rows: [
                ['SpecServe 完整模型', '412', '—'],
                ['– SLO 余量信号', '358', '-13.1%'],
                ['– 接受率遥测', '371', '-9.9%'],
                ['– 队列深度信号', '383', '-7.0%'],
                ['– 动态 K（静态 K=4）', '314', '-23.8%'],
            ],
        },
        conclusion: '**动态 K 本身是最大来源（移除后 -23.8%）**；三个信号中 SLO 余量最重要（-13.1%）——没有它调度器不知道"为谁让路"。三者组合才有 31% 的整体收益，说明信号间存在互补（SLO 余量决定方向，接受率决定幅度）。',
    },
    insights: {
        positives: [
            '把投机解码从"算法问题"重新表述为"调度问题"，视角转换本身就是贡献',
            'LP 求解器每 50ms 重算的开销几乎为零，方案可直接嵌入 vLLM/TGI 类框架',
            '接受率遥测的滑动窗口设计对任何投机服务都有参考价值',
        ],
        limitations: [
            '草稿模型与目标模型差异过大时（接受率 < 0.4），动态 K 的收益区间收窄',
            '评测基于单一云厂商 trace，跨集群/异构卡型的泛化未验证',
            '多草稿模型（不同尺寸候选池）场景的联合调度留作未来工作',
        ],
    },
};
const p6 = {
    arxivId: '2512.90006',
    title: 'RepoSail: Repository-Level Code Navigation Agents with Execution Feedback',
    authors: ['N. Gupta', 'E. Rossi', 'B. Zhang'],
    primaryCategory: 'cs.SE',
    score: 8.9,
    oneLiner: '先给代码仓库画一张"符号地图"，让编程 AI 按图找位置而不是全文大海捞针，改错了还能顺着测试报错再找一次。',
    scoreReason: '命中「Code Generation」订阅领域；仓库级导航 + 执行反馈闭环直指 SWE-Agent 类方法的核心瓶颈。',
    matchedDomains: ['code-gen', 'llm-agent'],
    matchedAuthors: [],
    abstract: 'Repository-level coding agents fail mostly on navigation, not editing: they cannot find the right files and symbols at scale. RepoSail builds a symbol graph and dependency index once per repository, then runs a navigation-edit-execution loop where failed tests steer re-navigation. RepoSail resolves 41.3% of SWE-Bench-Verified instances with a single 32B model, closing 60% of the gap to frontier models at 10x lower cost.',
    absUrl: 'https://arxiv.org/abs/2512.90006',
    pdfUrl: 'https://arxiv.org/pdf/2512.90006',
    problem: '仓库级编码 Agent（SWE-Bench 类）的失败案例分析显示：**约 62% 的失败源于"找错地方"**（导航失败），而非改错代码。基于 grep/嵌入检索的导航在百万行仓库上召回率低、噪声高，Agent 把上下文窗口浪费在无关文件上。',
    method: 'RepoSail 把导航做成一等公民：\n\n1. **仓库预索引**：LSM 意义上的符号图谱（定义/引用/继承/调用边）+ 文件依赖索引，一次构建 3-8 分钟，增量更新秒级；\n2. **导航-编辑-执行循环**：Agent 在符号图上"航行"（图遍历 + LLM 打分剪枝），失败测试的堆栈直接映射回符号节点，形成**执行反馈导航**；\n3. **上下文预算管理**：按"符号重要性 × 距离缺陷堆栈的图距离"排序装载上下文。',
    figures: [
        { caption: '图 1：RepoSail 导航-编辑-执行循环', src: figure1RepoSail() },
    ],
    mermaid: 'graph LR\n  T[任务描述] --> L[符号定位]\n  L --> R[上下文读取]\n  R --> E[补丁编辑]\n  E --> X[沙箱执行测试]\n  X -->|失败| L\n  X -->|通过| P[提交补丁]',
    experiments: 'SWE-Bench-Verified（单模型 32B，无 多模型投票）：\n\n- **解决率 41.3%**，同规模此前最佳 33.6%（+7.7）；达到前沿模型（>200B）成绩的 84%，成本仅 1/10；\n- **导航指标**：缺陷相关文件的 Top-5 召回 78.2%（grep+嵌入基线 61.5%）；\n- **效率**：平均每实例 6.2 次图遍历、4.1 次编辑尝试（基线 9.8 次）。',
    ablation: {
        intro: '移除各组件后的 SWE-Bench 解决率：',
        table: {
            columns: ['配置', '解决率 (%)', 'Δ vs 完整模型'],
            rows: [
                ['RepoSail 完整模型', '41.3', '—'],
                ['– 符号图谱（退回 grep+嵌入检索）', '33.6', '-7.7'],
                ['– 执行反馈再导航', '36.9', '-4.4'],
                ['– 上下文预算管理', '38.4', '-2.9'],
                ['– 增量索引（每实例全量重建）', '40.7', '-0.6'],
            ],
        },
        conclusion: '**符号图谱是最大功臣（-7.7）**——结构化导航优于纯文本检索是本文核心论点；执行反馈闭环次之（-4.4），它把"改错了"变成"再找一次"的信号。增量索引几乎不影响解决率（-0.6），纯工程收益。',
    },
    insights: {
        positives: [
            '"先建图再航行"的思路对所有仓库级任务（代码审查、漏洞定位、重构）都适用',
            '失败堆栈 → 符号节点的映射机制实现简单，任何执行反馈任务都能借用',
            '单 32B 模型逼近前沿模型 84% 的成绩，性价比路线被验证',
        ],
        limitations: [
            '索引依赖精确静态分析，动态语言（Python 元编程重的仓库）图谱覆盖率降至 71%',
            '执行环境依赖测试可运行；测试缺失的仓库只剩导航增益（+2.1%）',
            '跨仓库（monorepo 多项目）场景未评测',
        ],
    },
};
const p7 = {
    arxivId: '2512.90007',
    title: 'EchoLM: Streaming Full-Duplex Speech Language Models with Cached Semantic Tokens',
    authors: ['M. Sato', 'A. Osei', 'L. Fontaine'],
    primaryCategory: 'eess.AS',
    score: 8.3,
    oneLiner: '把语音助手的"听"和"说"放进同一个环形缓冲区同步处理，可以边听边想边说，被打断也不至于丢掉半句话。',
    scoreReason: '命中「Speech & Audio」订阅领域；全双工流式语音对话的环形缓冲设计有独到之处。',
    matchedDomains: ['speech'],
    matchedAuthors: [],
    abstract: 'Full-duplex speech conversation requires listening while speaking with instant barge-in. EchoLM introduces a duplex ring buffer over cached semantic tokens, chunking incoming user audio at semantic boundaries and interleaving generation. EchoLM achieves 340ms median response latency with natural turn-taking, and wins 71% of pairwise comparisons against cascaded ASR-LLM-TTS baselines.',
    absUrl: 'https://arxiv.org/abs/2512.90007',
    pdfUrl: 'https://arxiv.org/pdf/2512.90007',
    problem: '级联式（ASR→LLM→TTS）语音对话**延迟高**（通常 1.5s+）、**无法全双工**（说话时听不到打断）。端到端语音模型虽快，但"边听边想边说"需要的流式语义决策机制仍不成熟：何时接话、何时让路、被打断后如何回收已生成的半句话。',
    method: 'EchoLM 的三件套：\n\n1. **语义分块器**：以语义边界（而非固定 200ms）切分用户音频流，块间才允许决策点；\n2. **全双工环形缓冲**：用户音频块与已生成语音单元同环存放，LLM 以交错方式消费——听到的最新块与说出的下个块在同一前向中处理；\n3. **打断回收**：检测到打断时，把已生成未播出的单元回滚为"计划缓存"，作为后续生成的强先验而非直接丢弃。',
    figures: [
        { caption: '图 1：全双工环形缓冲与语义分块流式管线', src: figure1EchoLM() },
    ],
    experiments: '自建 1,200 段真实对话评测集 + 人工 A/B：\n\n- **响应延迟**：中位 340ms（级联基线 1.52s）；\n- **接话自然度**：人工偏好 71% vs 级联基线；\n- **打断恢复**：打断后语义一致性得分 4.2/5（基线 3.1/5，多为重复或丢题）。',
    ablation: {
        intro: '移除组件后的人工偏好率与延迟：',
        table: {
            columns: ['配置', '人工偏好 (%)', '中位延迟 (ms)'],
            rows: [
                ['EchoLM 完整模型', '71', '340'],
                ['– 语义分块（固定 200ms 分块）', '54', '380'],
                ['– 环形缓冲（串行听-想-说）', '38', '610'],
                ['– 打断回收（直接丢弃半句话）', '61', '345'],
            ],
        },
        conclusion: '**环形缓冲是全双工体验的根基（移除后偏好 38%、延迟 610ms）**；语义分块次之（-17pp 偏好）——固定分块导致决策点落在语义中间，接话生硬。打断回收只影响体验细节（-10pp），不影响延迟。',
    },
    insights: {
        positives: [
            '环形缓冲把"听"和"说"统一进同一前向计算，是全双工建模的干净抽象',
            '打断回收的"回滚为先验"设计避免了生硬的重新开始，体验细节处理成熟',
            '语义分块对任何流式语音交互系统都可独立复用',
        ],
        limitations: [
            '评测集为自建，公开可复现基准缺失；人工偏好存在评审间方差',
            '嘈杂环境（咖啡馆、车载）下的分块准确率未报告',
            '目前仅中英文，声调语言的语义边界检测可能更难',
        ],
    },
};
const p8 = {
    arxivId: '2512.90008',
    title: 'WorldWeaver: Composable Video World Models for Embodied Planning',
    authors: ['C. Dubois', 'H. Nakamura', 'P. Costa'],
    primaryCategory: 'cs.CV',
    score: 8.7,
    oneLiner: '把世界拆成可拼装的"积木场景"来约束视频生成，让世界模型从十几帧就画面崩坏延长到四十多帧，足够给机器人当规划器用。',
    scoreReason: '同时命中「World Models」与「Embodied AI」两个订阅领域；可组合场景库让世界模型从"演示玩具"走向"规划工具"。',
    matchedDomains: ['world-model', 'embodied'],
    matchedAuthors: [],
    abstract: 'Video world models can imagine futures but are rarely useful for planning because single monolithic rollouts drift quickly. WorldWeaver composes rollouts from a library of reusable scene modules (rooms, objects, dynamics priors), constraining generation to stay consistent with the compositional state. On embodied planning benchmarks, WorldWeaver extends usable rollout horizon from 12 to 47 frames and improves task success of a downstream planner by 18 points.',
    absUrl: 'https://arxiv.org/abs/2512.90008',
    pdfUrl: 'https://arxiv.org/pdf/2512.90008',
    problem: '视频世界模型 rollout **十几个帧后就漂移**（物体穿模、颜色突变），无法支撑需要 30+ 帧前瞻的规划。单体式生成把"环境怎么运作"的所有知识都压进一个模型，既难学又难修正。',
    method: 'WorldWeaver 把世界拆成**可复用场景模块库**（房间布局、物体先验、动力学规律），rollout 时：\n\n1. 规划器提出候选动作；\n2. 世界模型在生成每帧时以**组合状态**为条件（当前场景模块组合 + 历史帧），生成被约束在模块一致性内；\n3. 并行 rollout 多个候选动作，用一致性打分 + 任务进度打分择优。\n\n模块库可从游戏引擎或真实演示中半自动构建，支持增删。',
    figures: [
        { caption: '图 1：可组合场景库约束下的并行 rollout 规划', src: figure1WorldWeaver() },
    ],
    experiments: '三个具身规划基准 + 消融式人类评估：\n\n- **可用前瞻长度**：12 帧 → **47 帧**（不漂移帧数，人工判定）；\n- **下游任务成功率**：规划器 + WorldWeaver 比无前瞻基线 +18.3pp；\n- **模块复用率**：新任务平均复用 83% 的已有模块，只需学习新物体先验。',
    ablation: {
        intro: '移除组件后的规划任务成功率：',
        table: {
            columns: ['配置', '成功率 (%)', 'Δ vs 完整模型'],
            rows: [
                ['WorldWeaver 完整模型', '74.6', '—'],
                ['– 可组合约束（单体世界模型）', '56.3', '-18.3'],
                ['– 并行 rollout 择优（贪心单路）', '66.8', '-7.8'],
                ['– 模块库（仅当前场景条件）', '61.5', '-13.1'],
                ['– 一致性打分（随机择优）', '58.9', '-15.7'],
            ],
        },
        conclusion: '**可组合约束是核心（-18.3）**：它同时延长了前瞻长度并提升了 rollout 真实感，是一切下游收益的前提。一致性打分（-15.7）说明"多路 rollout"必须配好选择器，否则生成得再好也选不出来。',
    },
    insights: {
        positives: [
            '"组合状态约束生成"同时解决了漂移与可控性，比单纯堆数据训练单体模型更工程化',
            '模块库的可复用性（83%）意味着边际成本递减，实际部署友好',
            '规划器与世界模型解耦，两者可独立升级',
        ],
        limitations: [
            '模块库构建仍需人工参与，全自动模块发现未解决',
            '仅在室内桌面/导航场景验证，开放世界（街道级）组合爆炸风险未评估',
            '47 帧前瞻对长程任务（做饭全流程）仍不够',
        ],
    },
};
/** 全部 Mock 候选（种子 6 篇 + 手动抓取候选 2 篇） */
export const MOCK_POOL = [p1, p2, p3, p4, p5, p6, p7, p8];
function issue(id, title, generatedAt, papers) {
    return { id, title, generatedAt, trigger: 'daily', papers };
}
/** 首次启动写入 data.json 的种子数据（两期） */
export function buildMockSeedData() {
    return {
        version: 1,
        mode: 'mock',
        generatedAt: '2026-12-08T09:00:00+08:00',
        issues: [
            issue('2026-12-08-0900', '每日精选 · 12 月 8 日', '2026-12-08T09:00:00+08:00', [p4, p5, p6]),
            issue('2026-12-07-0900', '每日精选 · 12 月 7 日', '2026-12-07T09:00:00+08:00', [p1, p2, p3]),
        ],
    };
}
//# sourceMappingURL=mock.js.map