/**
 * 阅读器模板版本标记：模板内容变化时递增。
 * server 检测到磁盘上的 index.html 缺少该标记时重写（模板外壳升级），
 * 数据依旧只增量更新 data.json——单文件增量维护不受影响。
 */
export declare const TEMPLATE_VERSION_TAG = "<!-- arxiv-digest template v3 \u00B7 real-run + purge-mock (2026-12-09) -->";
/** 生成完整 index.html（阶段 2 只写一次；后续每期只更新 data.json） */
export declare function renderIndexHtml(): string;
