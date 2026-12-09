export declare const SCRIPTS_DIR: string;
export declare function resolvePowerShell(): string;
/** 抓取文本内容（HTML/XML），返回 UTF-8 文本 */
export declare function psFetchText(url: string, timeoutMs?: number): Promise<string>;
/** 下载二进制（PDF 等） */
export declare function psDownload(url: string, outFile: string, timeoutMs?: number): Promise<void>;
export interface ChatMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}
export declare function llmConfig(): {
    baseURL: string;
    model: string;
    apiKey: string;
    timeoutMs: number;
};
export declare function llmChat(messages: ChatMessage[], opts?: {
    maxTokens?: number;
    temperature?: number;
    timeoutMs?: number;
}): Promise<string>;
/** 从模型输出中稳健提取 JSON 对象 */
export declare function extractJson(text: string): unknown;
export declare function sleep(ms: number): Promise<void>;
