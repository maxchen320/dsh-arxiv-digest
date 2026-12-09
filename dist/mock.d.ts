/**
 * Mock 模拟数据：阶段 2 UI 预览用。
 * MOCK_SEED_DATA —— 首次启动写入 data.json 的两期种子（共 6 篇）。
 * MOCK_POOL     —— 演示数据全量清单：server 侧据此识别并清理演示期（/api/purge-mock，
 *                  以及首次真实抓取成功后的自动清理）；看板横幅用 ID 前缀 2512.900xx 识别。
 */
import type { DigestData, PaperRecord } from './types.js';
/** 全部 Mock 候选（种子 6 篇 + 手动抓取候选 2 篇） */
export declare const MOCK_POOL: PaperRecord[];
/** 首次启动写入 data.json 的种子数据（两期） */
export declare function buildMockSeedData(): DigestData;
