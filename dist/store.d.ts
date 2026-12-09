import { type SubscriptionConfig } from './presets.js';
import type { DigestData, DigestIssue, PaperRecord } from './types.js';
export declare const SUBSCRIPTIONS_FILE = "subscriptions.json";
export declare const DATA_FILE = "data.json";
export declare const INDEX_FILE = "index.html";
export declare const ASSETS_DIR = "assets";
export declare const SERVER_PORT = 18923;
export declare const SERVER_HOST = "127.0.0.1";
/** 展开 ~ 为用户主目录 */
export declare function expandHome(p: string): string;
/** 默认输出目录的绝对路径（也是 subscriptions.json 的固定家） */
export declare function defaultDirAbs(): string;
export declare function subscriptionsPath(): string;
export declare function resolveOutputDir(config: SubscriptionConfig): string;
export declare function ensureDir(dir: string): Promise<void>;
export declare function readTextIfExists(file: string): Promise<string | null>;
export declare function readJson<T>(file: string): Promise<T | null>;
/** 原子写入 JSON：先写 .tmp 再 rename，避免半截文件 */
export declare function writeJsonAtomic(file: string, value: unknown): Promise<void>;
/** 把任意输入清洗成合法 SubscriptionConfig（不合法字段回退默认值；整体缺失的字段继承默认订阅） */
export declare function sanitizeConfig(raw: unknown): SubscriptionConfig;
/** 读取配置；文件缺失/损坏时回退默认值并自动落盘 */
export declare function loadConfig(): Promise<SubscriptionConfig>;
export declare function saveConfig(config: SubscriptionConfig): Promise<void>;
export declare function loadData(dir: string): Promise<DigestData>;
export declare function saveData(dir: string, data: DigestData): Promise<void>;
/** 本地时间戳：issue id 用（2026-12-08-0900） */
export declare function localStamp(d?: Date): string;
/** 收集 data 中已出现过的所有论文 arxivId（跨期去重用） */
export declare function seenPaperIds(data: DigestData): Set<string>;
export interface AppendResult {
    issue: DigestIssue;
    added: PaperRecord[];
    skipped: PaperRecord[];
}
/** 追加一期（写入时按 arxivId 跨期去重），新期插到最前 */
export declare function appendIssue(data: DigestData, issue: DigestIssue): AppendResult;
