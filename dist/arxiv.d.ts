import type { SubscriptionConfig } from './presets.js';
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
export interface ArxivQuery {
    label: string;
    url: string;
}
/** 由订阅配置构建检索查询：每个已选领域一条、每位学者一条 */
export declare function buildQueries(config: SubscriptionConfig, perQuery?: number): ArxivQuery[];
/** 按 id 精确获取（调试/强制指定论文用） */
export declare function buildIdQuery(id: string): ArxivQuery;
export declare function parseAtom(xml: string): ArxivEntry[];
/** 执行一组查询（串行 + arXiv 礼貌限速 3s），合并去重 */
export declare function runQueries(queries: ArxivQuery[], log?: (s: string) => void): Promise<ArxivEntry[]>;
/** 启发式相关分：标题/摘要关键词命中 + 订阅学者匹配 */
export declare function heuristicScore(entry: ArxivEntry, config: SubscriptionConfig): {
    score: number;
    matchedDomains: string[];
    matchedAuthors: string[];
};
