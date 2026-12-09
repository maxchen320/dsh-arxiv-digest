/**
 * dsh-arxiv-digest — 内置推荐订阅库
 *
 * 提供「热门 AI/CS 领域标签池」与「知名学者推荐池」，供 index.html 的
 * 「⚙️ 管理订阅领域与作者」弹窗一键点选，也供 pipeline.ts 构建 arXiv 检索查询。
 *
 * 领域字段说明：
 *  - categories: arXiv 官方分类号（用于 api 分类过滤）
 *  - keywords  : arXiv 全文/标题检索关键词（ti/abs 字段，OR 组合）
 * 学者字段说明：
 *  - arxivQuery: arXiv API 作者检索式（au: 前缀，由 pipeline 拼接）
 */
export interface PresetDomain {
    /** 唯一 id，持久化在 subscriptions.json 的 domains 数组中 */
    id: string;
    /** 英文展示名 */
    label: string;
    /** 中文展示名 */
    labelZh: string;
    emoji: string;
    /** 一句话说明该领域订阅后能看到什么 */
    description: string;
    /** arXiv 分类号 */
    categories: string[];
    /** 检索关键词（OR 组合） */
    keywords: string[];
    /** 是否进「热门推荐」第一屏 */
    popular: boolean;
}
export interface PresetAuthor {
    id: string;
    name: string;
    nameZh: string;
    affiliation: string;
    /** 代表作 / 研究方向 */
    knownFor: string;
    /** arXiv API 作者检索式 */
    arxivQuery: string;
    popular: boolean;
}
export type ScheduleFreq = 'every_12h' | 'daily' | 'every_2d' | 'weekly';
export interface ScheduleOption {
    id: ScheduleFreq;
    label: string;
    /** Vixie 五段 cron（供阶段 4 定时任务绑定） */
    cron: string;
    timezone: string;
}
export interface CustomDomain {
    label: string;
    keywords: string[];
    categories: string[];
}
export interface SubscriptionConfig {
    version: 1;
    /** 已选推荐领域 id 列表 */
    domains: string[];
    /** 用户自定义领域 */
    customDomains: CustomDomain[];
    /** 已选推荐学者 id 列表 */
    authors: string[];
    /** 用户自由输入的学者姓名 */
    customAuthors: string[];
    /** 每期精选 Top-K 篇数 */
    topK: number;
    /** 触发周期 */
    schedule: ScheduleFreq;
    /** 输出目录 */
    outputDir: string;
}
export declare const SCHEDULE_OPTIONS: ScheduleOption[];
/** 每期 Top-K 篇数候选 */
export declare const TOPK_OPTIONS: number[];
export declare const PRESET_DOMAINS: PresetDomain[];
export declare const PRESET_AUTHORS: PresetAuthor[];
export declare const DEFAULT_OUTPUT_DIR = "~/Documents/ArxivDigest";
export declare const DEFAULT_SUBSCRIPTION: SubscriptionConfig;
export declare function findDomain(id: string): PresetDomain | undefined;
export declare function findAuthor(id: string): PresetAuthor | undefined;
/** 统计信息：弹窗展示「N 个领域 / M 位学者」时使用 */
export declare function presetStats(): {
    domains: number;
    authors: number;
};
