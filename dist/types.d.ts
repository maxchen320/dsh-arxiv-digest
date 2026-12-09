/** dsh-arxiv-digest 数据模型：data.json 的结构定义 */
export interface FigureRef {
    /** 图注，如 "图 2：整体架构" */
    caption: string;
    /** 相对路径 assets/<arxiv_id>/xxx.png 或 data: URI（Mock 用） */
    src: string;
}
export interface AblationTable {
    columns: string[];
    /** 每行一个模块配置；惯例：首行为完整模型，其后为移除某模块的变体，末列为增益变化 */
    rows: string[][];
}
export interface AblationSection {
    intro: string;
    table: AblationTable;
    /** 指出哪个组件贡献最大 + 原因 */
    conclusion: string;
}
export interface PaperRecord {
    arxivId: string;
    title: string;
    authors: string[];
    primaryCategory: string;
    /** LLM 相关性打分 0-10 */
    score: number;
    /** 为什么入选（一句话） */
    scoreReason: string;
    /** 直白通俗的一句话主旨：论文用什么做法解决了什么问题（旧数据无此字段） */
    oneLiner?: string;
    /** 命中的订阅领域 id（对应 presets.PresetDomain.id） */
    matchedDomains: string[];
    /** 命中的订阅学者 id（对应 presets.PresetAuthor.id） */
    matchedAuthors: string[];
    abstract: string;
    absUrl: string;
    pdfUrl: string;
    /** ① 核心痛点与要解决的问题（支持 \n\n 分段、**加粗**、`code`、[文本](链接)） */
    problem: string;
    /** ② 方法原理拆解 */
    method: string;
    /** ② 配图（论文原图，阶段 3 从 PDF 提取；Mock 为内嵌 SVG） */
    figures: FigureRef[];
    /** ② 原图不足时补充的 Mermaid 流程图（graph TD/LR） */
    mermaid?: string;
    /** ③ 实验验证与主结果对比 */
    experiments: string;
    /** ④ 消融实验深度剖析 */
    ablation: AblationSection;
    /** ⑤ 启发与局限性 */
    insights: {
        positives: string[];
        limitations: string[];
    };
}
export interface DigestIssue {
    /** 唯一 id，如 2026-12-08-0900 */
    id: string;
    title: string;
    generatedAt: string;
    /** daily | manual | scheduled */
    trigger: string;
    /** 本期使用的订阅配置快照 */
    subscriptionsSnapshot?: unknown;
    papers: PaperRecord[];
}
export interface DigestData {
    version: 1;
    /** mock = 模拟演示数据；live = 真实抓取 */
    mode: 'mock' | 'live';
    generatedAt: string;
    issues: DigestIssue[];
}
