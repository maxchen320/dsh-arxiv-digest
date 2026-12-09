import { type SubscriptionConfig } from './presets.js';
export declare function resolvePython(): Promise<string | null>;
export interface PipelineResult {
    ok: boolean;
    issueId?: string;
    added: {
        arxivId: string;
        title: string;
    }[];
    failed: {
        arxivId: string;
        error: string;
    }[];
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
export declare function runPipelineOnce(options?: PipelineOptions): Promise<PipelineResult>;
