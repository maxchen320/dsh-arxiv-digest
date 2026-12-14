/**
 * 单文件阅读器模板：生成自包含的 index.html（内嵌 CSS/JS，零外部依赖）。
 * 数据通过 fetch('./data.json') 读取，配置通过 /api/config 读写——
 * 因此每期更新只改 data.json，index.html 永不重写。
 */
import { DEFAULT_SUBSCRIPTION, PRESET_AUTHORS, PRESET_DOMAINS, SCHEDULE_OPTIONS, TOPK_OPTIONS, } from './presets.js';
/**
 * 阅读器模板版本标记：模板内容变化时递增。
 * server 检测到磁盘上的 index.html 缺少该标记时重写（模板外壳升级），
 * 数据依旧只增量更新 data.json——单文件增量维护不受影响。
 */
export const TEMPLATE_VERSION_TAG = '<!-- arxiv-digest template v7 · ask-rag + paper-view (2026-12-14) -->';
const TEMPLATE = '<!doctype html>'
    + '<html lang="zh-CN">'
    + '<head>'
    + '<meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width, initial-scale=1">'
    + TEMPLATE_VERSION_TAG
    + '<title>arXiv 深度解读看板 · dsh-arxiv-digest</title>'
    + '<style>'
    + ':root{--bg:#f5f6fa;--card:#ffffff;--ink:#1f2430;--muted:#6b7280;--line:#e5e7eb;'
    + '--acc:#4f46e5;--acc-soft:#eef2ff;--good:#059669;--good-soft:#ecfdf5;--warn:#d97706;--warn-soft:#fffbeb;'
    + '--bad:#dc2626;--bad-soft:#fef2f2;--cyan:#0891b2;}'
    + '*{box-sizing:border-box}html,body{margin:0;padding:0}'
    + 'body{background:var(--bg);color:var(--ink);font:14px/1.65 "Segoe UI","PingFang SC","Microsoft YaHei",system-ui,sans-serif;}'
    + 'a{color:var(--acc);text-decoration:none}a:hover{text-decoration:underline}'
    + 'code{background:#f1f5f9;border:1px solid var(--line);border-radius:5px;padding:1px 6px;font-size:12.5px;font-family:Consolas,Menlo,monospace;}'
    + 'header.top{position:sticky;top:0;z-index:50;background:rgba(255,255,255,.94);backdrop-filter:blur(8px);border-bottom:1px solid var(--line);padding:12px 22px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;}'
    + 'header.top .logo{font-size:18px;font-weight:700;letter-spacing:.2px;}'
    + 'header.top .logo small{font-weight:400;color:var(--muted);font-size:12px;margin-left:8px;}'
    + 'header.top .meta{color:var(--muted);font-size:12px;flex:1;min-width:200px;}'
    + '.btn{border:1px solid var(--acc);background:var(--acc);color:#fff;border-radius:9px;padding:8px 14px;font-size:13px;cursor:pointer;transition:.15s;font-family:inherit;}'
    + '.btn:hover{filter:brightness(1.08)}.btn:disabled{opacity:.55;cursor:not-allowed}'
    + '.btn.ghost{background:#fff;color:var(--acc);}'
    + '.btn.plain{background:#fff;color:var(--ink);border-color:var(--line);}'
    + '.layout{display:flex;align-items:flex-start;min-height:calc(100vh - 62px);}'
    + 'aside#timeline{width:300px;flex:none;background:var(--card);border-right:1px solid var(--line);height:calc(100vh - 62px);position:sticky;top:62px;overflow-y:auto;padding:14px;}'
    + 'aside#timeline h3{margin:4px 4px 10px;font-size:13px;color:var(--muted);font-weight:600;letter-spacing:.06em;}'
    + '.day{font-size:12px;color:var(--muted);margin:14px 4px 6px;font-weight:600;}'
    + '.tl-item{padding:9px 10px;border-radius:10px;cursor:pointer;border:1px solid transparent;display:block;width:100%;text-align:left;background:none;font-family:inherit;}'
    + '.tl-item:hover{background:#f8fafc;}'
    + '.tl-item.active{background:var(--acc-soft);border-color:#c7d2fe;}'
    + '.tl-item .row1{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;}'
    + '.tl-item .row2{font-size:11.5px;color:var(--muted);margin-top:2px;}'
    + '.tw{display:inline-block;width:12px;color:var(--muted);font-size:10px;line-height:1;transition:transform .15s;cursor:pointer;user-select:none;}'
    + '.tw.open{transform:rotate(90deg);}'
    + '.paper.flash{animation:flashcard 1.6s ease;}'
    + '@keyframes flashcard{0%{box-shadow:0 0 0 3px rgba(79,70,229,.55)}70%{box-shadow:0 0 0 3px rgba(79,70,229,.35)}100%{box-shadow:0 1px 2px rgba(15,23,42,.05)}}'
    + '.tl-dhead{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:700;color:#4338ca;margin:9px 2px 3px;}'
    + '.tl-dhead .dn{margin-left:auto;font-weight:400;color:var(--muted);font-size:10.5px;}'
    + '.tl-paper.active{background:var(--acc-soft);box-shadow:inset 3px 0 0 var(--acc);}'
    + '.pv-top{display:flex;align-items:center;gap:12px;margin:2px 0 14px;flex-wrap:wrap;}'
    + '.pv-issue{color:var(--muted);font-size:12.5px;}'
    + '.btn.sm{padding:5px 11px;font-size:12px;}'
    + '#content.solo{max-width:1040px;}'
    + '#content.solo .figs{grid-template-columns:1fr;}'
    + '.pn-nav{display:flex;gap:10px;margin-top:8px;}'
    + '.pn-nav .btn{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;}'
    + '.ov-hint{margin-top:8px;color:var(--muted);font-size:12.5px;}'
    + '.ov-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 18px;margin-bottom:12px;cursor:pointer;transition:.15s;}'
    + '.ov-card:hover{border-color:var(--acc);box-shadow:0 3px 14px rgba(79,70,229,.1);transform:translateY(-1px);}'
    + '.ov-card .trow{display:flex;gap:12px;align-items:flex-start;}'
    + '.ov-card .t{font-size:15px;font-weight:600;line-height:1.45;flex:1;min-width:0;margin-top:2px;}'
    + '.ov-card .why{font-size:12.5px;color:#3f3f9e;background:#fafaff;border:1px solid #e0e7ff;border-radius:9px;padding:6px 10px;margin-top:9px;}'
    + '.ov-card .go{color:var(--acc);font-size:12.5px;font-weight:600;margin-top:9px;}'
    + '.tl-expand{margin:2px 6px 8px 18px;padding:2px 10px 10px;border:1px dashed var(--line);border-radius:10px;background:#fbfcff;}'
    + '.tl-sec{font-size:10.5px;color:var(--muted);margin:8px 2px 4px;font-weight:700;letter-spacing:.05em;}'
    + '.tl-doms{display:flex;flex-wrap:wrap;gap:5px;}'
    + '.tl-domchip{font-size:10.5px;padding:1.5px 8px;cursor:default;}'
    + '.tl-paper{display:flex;gap:7px;align-items:baseline;font-size:12px;padding:4px 7px;border-radius:7px;cursor:pointer;margin-top:2px;}'
    + '.tl-paper:hover{background:var(--acc-soft);}'
    + '.tl-paper .sc{flex:none;font-weight:700;color:var(--acc);font-size:11px;min-width:24px;text-align:right;}'
    + '.tl-paper .ti{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#475569;}'
    + '.badge{display:inline-block;font-size:10.5px;border-radius:99px;padding:1px 8px;font-weight:600;line-height:1.6;}'
    + '.badge.daily{background:var(--acc-soft);color:#4338ca;}'
    + '.badge.manual{background:#ccfbf1;color:#0f766e;}'
    + '.badge.scheduled{background:#fae8ff;color:#86198f;}'
    + '.badge.mock{background:var(--warn-soft);color:#b45309;}'
    + 'main#content{flex:1;min-width:0;padding:20px 26px 60px;max-width:1180px;margin:0 auto;}'
    + '.banner{background:var(--warn-soft);border:1px solid #fde68a;color:#92400e;border-radius:12px;padding:10px 16px;font-size:13px;margin-bottom:16px;}'
    + '.issue-head{margin:6px 2px 18px;}'
    + '.issue-head h2{margin:0 0 6px;font-size:22px;}'
    + '.issue-head .sub{color:var(--muted);font-size:12.5px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;}'
    + '.paper{background:var(--card);border:1px solid var(--line);border-radius:16px;box-shadow:0 1px 2px rgba(15,23,42,.05);margin-bottom:22px;overflow:hidden;}'
    + '.paper-head{padding:18px 22px 14px;border-bottom:1px dashed var(--line);}'
    + '.paper-head .row{display:flex;gap:14px;align-items:flex-start;}'
    + '.score{flex:none;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;font-weight:700;font-size:15px;border-radius:12px;padding:8px 12px;line-height:1.2;text-align:center;min-width:56px;}'
    + '.score small{display:block;font-weight:400;font-size:10px;opacity:.85;}'
    + '.paper-head h3{margin:2px 0 4px;font-size:17px;line-height:1.45;}'
    + '.paper-head h3 a{color:var(--ink);}'
    + '.paper-head .ids{font-size:12px;color:var(--muted);margin-bottom:6px;}'
    + '.authors{font-size:12.5px;color:#475569;margin-bottom:8px;}'
    + '.chips{display:flex;flex-wrap:wrap;gap:6px;}'
    + '.chip{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--line);border-radius:99px;padding:2.5px 10px;font-size:12px;background:#fafafa;color:#374151;cursor:default;}'
    + '.chip.dom{background:var(--acc-soft);border-color:#c7d2fe;color:#4338ca;}'
    + '.chip.author{background:#ecfdf5;border-color:#a7f3d0;color:#065f46;}'
    + '.why{margin-top:10px;background:#fafaff;border:1px solid #e0e7ff;border-radius:10px;padding:8px 12px;font-size:12.5px;color:#3f3f9e;}'
    + 'section.sec{padding:16px 22px;border-bottom:1px dashed var(--line);}'
    + 'section.sec:last-of-type{border-bottom:none;}'
    + 'section.sec h4{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-size:14.5px;}'
    + '.num{flex:none;width:22px;height:22px;border-radius:7px;background:var(--acc);color:#fff;font-size:12px;display:inline-flex;align-items:center;justify-content:center;font-weight:700;}'
    + '.num.g{background:var(--good)}.num.o{background:var(--warn)}.num.c{background:var(--cyan)}.num.r{background:#e11d48}'
    + 'section.sec p{margin:0 0 9px;font-size:13.5px;}'
    + '.figs{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;margin:12px 0 4px;}'
    + '.figs figure{margin:0;border:1px solid var(--line);border-radius:12px;padding:10px;background:#fcfcfd;}'
    + '.figs img{width:100%;height:auto;border-radius:8px;display:block;}'
    + '.figs figcaption{font-size:12px;color:var(--muted);text-align:center;margin-top:8px;}'
    + '.mermaid-box{margin:12px 0 4px;border:1.5px dashed #c7d2fe;background:#f8faff;border-radius:12px;padding:14px;overflow-x:auto;}'
    + '.mermaid-box .cap{font-size:12px;color:var(--muted);text-align:center;margin-top:8px;}'
    + '.abl-note{font-size:12.5px;color:var(--muted);margin:0 0 10px;}'
    + 'table.abl{width:100%;border-collapse:collapse;font-size:13px;margin:6px 0 10px;}'
    + 'table.abl th{background:#f8fafc;text-align:left;font-weight:600;color:#475569;}'
    + 'table.abl th,table.abl td{padding:8px 12px;border-bottom:1px solid var(--line);}'
    + 'table.abl tr.total td{font-weight:700;background:#fafaff;}'
    + 'table.abl tr.best td{background:var(--good-soft);font-weight:600;}'
    + 'table.abl tr.best td:first-child::before{content:"▲ ";color:var(--good);}'
    + '.abl-concl{background:var(--good-soft);border:1px solid #a7f3d0;border-radius:10px;padding:10px 14px;font-size:13px;color:#065f46;}'
    + '.two-col{display:grid;grid-template-columns:1fr 1fr;gap:18px;}'
    + '.two-col h5{margin:0 0 8px;font-size:13px;}'
    + '.two-col ul{margin:0;padding-left:18px;font-size:13px;}'
    + '.two-col li{margin-bottom:6px;}'
    + '.li-pos h5{color:var(--good)}.li-neg h5{color:var(--bad)}'
    + '.paper-foot{padding:12px 22px;background:#fafbfc;display:flex;gap:10px;}'
    + '.paper-foot .btn{padding:6px 12px;font-size:12.5px;}'
    + '.empty{padding:70px 20px;text-align:center;color:var(--muted);}'
    + '.empty .big{font-size:44px;margin-bottom:10px;}'
    + '.overlay{position:fixed;inset:0;background:rgba(15,23,42,.48);z-index:100;display:flex;align-items:center;justify-content:center;padding:20px;}'
    + '.dialog{background:#fff;border-radius:18px;width:min(900px,96vw);max-height:88vh;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(15,23,42,.3);}'
    + '.dialog-head{padding:18px 24px 12px;border-bottom:1px solid var(--line);display:flex;align-items:center;}'
    + '.dialog-head h3{margin:0;font-size:17px;flex:1;}'
    + '.dialog-head .x{border:none;background:none;font-size:20px;cursor:pointer;color:var(--muted);padding:4px 8px;}'
    + '.dialog-body{padding:8px 24px 16px;overflow-y:auto;}'
    + '.dialog-foot{padding:14px 24px;border-top:1px solid var(--line);display:flex;gap:10px;justify-content:flex-end;align-items:center;}'
    + '.dialog-foot .hint{margin-right:auto;font-size:12px;color:var(--muted);}'
    + '.m-sec{margin-top:14px;}'
    + '.m-sec > h4{margin:0 0 4px;font-size:14px;display:flex;align-items:center;gap:8px;}'
    + '.m-sec .desc{font-size:12px;color:var(--muted);margin:0 0 10px;}'
    + '.pool{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 4px;}'
    + '.chip.pick{cursor:pointer;transition:.12s;user-select:none;background:#fff;}'
    + '.chip.pick:hover{border-color:var(--acc);color:var(--acc);}'
    + '.chip.pick.on{background:var(--acc);border-color:var(--acc);color:#fff;font-weight:600;}'
    + '.chip.pick.custom{border-style:dashed;}'
    + '.chip.pick .x{margin-left:2px;opacity:.6;font-size:11px;}'
    + '.chip.pick .sub{opacity:.75;font-weight:400;font-size:11px;}'
    + '.pool-label{font-size:11.5px;color:var(--muted);margin:10px 0 4px;font-weight:600;letter-spacing:.04em;}'
    + '.inline-add{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center;}'
    + '.inline-add input,.inline-add select{border:1px solid var(--line);border-radius:9px;padding:7px 10px;font-size:12.5px;font-family:inherit;outline:none;}'
    + '.inline-add input:focus,.inline-add select:focus{border-color:var(--acc);box-shadow:0 0 0 3px var(--acc-soft);}'
    + '.inline-add input{min-width:180px;}'
    + '.cfg-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin-top:10px;}'
    + '.cfg-grid label{display:block;font-size:12px;color:var(--muted);margin-bottom:5px;font-weight:600;}'
    + '.cfg-grid select,.cfg-grid input{width:100%;border:1px solid var(--line);border-radius:9px;padding:8px 10px;font-size:13px;font-family:inherit;outline:none;}'
    + '.cfg-grid select:focus,.cfg-grid input:focus{border-color:var(--acc);box-shadow:0 0 0 3px var(--acc-soft);}'
    + '.toast-wrap{position:fixed;bottom:26px;left:50%;transform:translateX(-50%);z-index:200;display:flex;flex-direction:column;gap:8px;align-items:center;}'
    + '.toast{background:#111827;color:#fff;border-radius:99px;padding:10px 20px;font-size:13px;box-shadow:0 8px 24px rgba(0,0,0,.25);animation:tin .25s ease;max-width:80vw;}'
    + '.toast.ok{background:#065f46}.toast.err{background:#991b1b}'
    + '@keyframes tin{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}'
    + '.spin{display:inline-block;width:13px;height:13px;border:2px solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;animation:sp .7s linear infinite;vertical-align:-2px;margin-right:6px;}'
    + '@keyframes sp{to{transform:rotate(360deg)}}'
    + '@media (max-width:920px){aside#timeline{width:100%;height:auto;position:static;border-right:none;border-bottom:1px solid var(--line);}.two-col{grid-template-columns:1fr;}}'
    + '#mock-banner{display:none;align-items:center;gap:12px;background:var(--warn-soft);border:1px solid #fde68a;color:#92400e;border-radius:12px;padding:9px 16px;font-size:13px;margin:0 26px 14px;max-width:1032px;}'
    + '#mock-banner.show{display:flex;flex-wrap:wrap;}'
    + '#mock-banner .btn{margin-left:auto;flex:none;}'
    + '#run-panel{position:fixed;right:18px;bottom:18px;z-index:150;width:370px;max-width:92vw;background:rgba(15,23,42,.93);color:#e2e8f0;border:1px solid #334155;border-radius:14px;padding:12px 14px;box-shadow:0 12px 34px rgba(2,6,23,.45);font-size:12px;backdrop-filter:blur(6px);}'
    + '#run-panel h5{margin:0 0 8px;font-size:13px;display:flex;align-items:center;gap:8px;color:#fff;font-weight:600;}'
    + '#run-panel .dot{flex:none;width:9px;height:9px;border-radius:50%;background:#22d3ee;box-shadow:0 0 0 0 rgba(34,211,238,.6);animation:pulse 1.4s infinite;}'
    + '@keyframes pulse{70%{box-shadow:0 0 0 9px rgba(34,211,238,0)}100%{box-shadow:0 0 0 0 rgba(34,211,238,0)}}'
    + '#run-log{margin:0;max-height:210px;overflow-y:auto;white-space:pre-wrap;word-break:break-all;font-family:Consolas,Menlo,monospace;font-size:11px;line-height:1.55;color:#a5f3fc;}'
    + '#run-panel .rp-hint{margin:8px 0 0;color:#94a3b8;font-size:11px;}'
    + '.zoom-ctl{display:flex;align-items:center;border:1px solid var(--line);border-radius:9px;overflow:hidden;background:#fff;flex:none;}'
    + '.zoom-ctl button{border:none;background:transparent;padding:7px 11px;font-size:12.5px;cursor:pointer;font-family:inherit;color:var(--ink);line-height:1;}'
    + '.zoom-ctl button:hover{background:var(--acc-soft);color:var(--acc);}'
    + '.zoom-ctl button:disabled{opacity:.35;cursor:not-allowed;background:transparent;color:var(--ink);}'
    + '.zoom-ctl .zp{min-width:52px;text-align:center;color:var(--muted);font-variant-numeric:tabular-nums;}'
    + '.oneliner{margin:14px 22px 0;padding:10px 14px;background:#f8fafc;border:1px solid var(--line);border-left:4px solid var(--acc);border-radius:10px;font-size:13.5px;line-height:1.75;color:#1e293b;}'
    + '.oneliner .ol-tag{font-weight:700;color:var(--acc);margin-right:8px;white-space:nowrap;}'
    + '.ov-ol{font-size:12.5px;color:#334155;background:#f8fafc;border:1px dashed var(--line);border-radius:9px;padding:6px 10px;margin-top:9px;line-height:1.6;}'
    + '#ask-panel{position:fixed;top:62px;right:0;bottom:0;width:420px;max-width:92vw;background:var(--card);border-left:1px solid var(--line);box-shadow:-14px 0 34px rgba(15,23,42,.10);display:flex;flex-direction:column;transform:translateX(105%);transition:transform .22s ease;z-index:90;}'
    + '#ask-panel.open{transform:none;}'
    + '.ask-head{flex:none;display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid var(--line);font-weight:600;font-size:13.5px;}'
    + '.ask-head .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink);}'
    + '.ask-head button{border:none;background:none;cursor:pointer;color:var(--muted);font-size:14px;padding:3px 7px;border-radius:7px;font-family:inherit;}'
    + '.ask-head button:hover{background:var(--acc-soft);color:var(--acc);}'
    + '.ask-msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;}'
    + '.ask-msg{max-width:94%;padding:9px 12px;border-radius:12px;font-size:13px;line-height:1.7;margin-bottom:10px;word-break:break-word;}'
    + '.ask-msg.user{align-self:flex-end;background:var(--acc);color:#fff;}'
    + '.ask-msg.bot{align-self:flex-start;background:#f8fafc;border:1px solid var(--line);color:var(--ink);}'
    + '.ask-msg.bot p{margin:0 0 8px;}'
    + '.ask-msg.bot p:last-child{margin:0;}'
    + '.ask-msg.err{align-self:flex-start;background:var(--bad-soft);border:1px solid #fecaca;color:#991b1b;}'
    + '.ask-msg .dots::after{content:"…";animation:blink 1.2s infinite;}'
    + '@keyframes blink{50%{opacity:.25}}'
    + '.ask-empty{color:var(--muted);font-size:12.5px;line-height:1.9;background:#fbfcff;border:1px dashed var(--line);border-radius:10px;padding:10px 12px;}'
    + '.ask-input{flex:none;border-top:1px solid var(--line);padding:10px 12px;display:flex;gap:8px;align-items:flex-end;background:#fcfcfd;}'
    + '.ask-input textarea{flex:1;min-height:58px;max-height:140px;border:1px solid var(--line);border-radius:10px;padding:8px 10px;font-family:inherit;font-size:13px;line-height:1.55;resize:none;outline:none;}'
    + '.ask-input textarea:focus{border-color:var(--acc);box-shadow:0 0 0 3px var(--acc-soft);}'
    + '.ask-input .btn{flex:none;}'
    + '.ask-resize{position:absolute;left:-4px;top:0;bottom:0;width:9px;cursor:col-resize;z-index:2;}'
    + '.ask-resize:hover{background:linear-gradient(90deg,transparent,rgba(79,70,229,.25));}'
    + 'body.ask-dragging{user-select:none;cursor:col-resize;}'
    + '#paper-panel{position:fixed;top:62px;left:0;bottom:0;width:min(760px,60vw);max-width:94vw;background:var(--card);border-right:1px solid var(--line);box-shadow:14px 0 34px rgba(15,23,42,.10);display:flex;flex-direction:column;transform:translateX(-105%);transition:transform .22s ease;z-index:85;}'
    + '#paper-panel.open{transform:none;}'
    + '#paper-body{flex:1;overflow:auto;padding:16px 20px 40px;}'
    + '.paper-text{white-space:pre-wrap;font-size:13px;line-height:1.85;color:#1f2937;word-break:break-word;}'
    + '.paper-text a{word-break:break-all;}'
    + 'mark.ev-mark{background:#fef08a;color:inherit;border-radius:3px;padding:0 1px;box-shadow:0 0 0 1px #fde047 inset;}'
    + 'mark.ev-mark.flash{animation:evflash 2.2s ease;}'
    + '@keyframes evflash{0%,55%{background:#fb923c;box-shadow:0 0 0 4px rgba(251,146,60,.35)}100%{background:#fef08a}}'
    + '.paper-hint{font-size:12px;color:var(--muted);margin:0 0 12px;}'
    + '.cite{display:inline-block;font-size:11px;font-weight:700;border-radius:6px;padding:0 6px;margin:0 2px;vertical-align:1px;cursor:pointer;font-family:inherit;line-height:1.7;}'
    + '.cite.cp{background:var(--acc-soft);color:var(--acc);border:1px solid #c7d2fe;}'
    + '.cite.cp:hover{background:var(--acc);color:#fff;}'
    + '.cite.cw{background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;text-decoration:none;}'
    + '.cite.cw:hover{filter:brightness(.95);}'
    + '</style>'
    + '</head>'
    + '<body>'
    + '<header class="top">'
    + '  <div class="logo">📚 arXiv 深度解读看板<small>dsh-arxiv-digest</small></div>'
    + '  <div class="meta" id="top-meta">加载中…</div>'
    + '  <div class="zoom-ctl" title="详情区缩放（仅影响右侧内容区，70%-160%）">'
    + '    <button id="zoom-out" title="缩小详情区文字与内容">A−</button>'
    + '    <button id="zoom-reset" class="zp" title="点击重置为 100%">100%</button>'
    + '    <button id="zoom-in" title="放大详情区文字与内容">A＋</button>'
    + '  </div>'
    + '  <button class="btn ghost" id="btn-run">🔄 立即抓取一期</button>'
    + '  <button class="btn" id="btn-config">⚙️ 管理订阅领域与作者</button>'
    + '</header>'
    + '<div id="mock-banner"><span id="mock-banner-text"></span><button class="btn sm plain" id="btn-purge">🧹 清除演示数据</button></div>'
    + '<div class="layout">'
    + '  <aside id="timeline"><h3>⏱ 订阅时间线</h3><div id="tl-list"></div></aside>'
    + '  <main id="content"><div class="empty"><div class="big">⏳</div>正在加载看板…</div></main>'
    + '</div>'
    + '<div id="modal-root"></div>'
    + '<div id="paper-panel"><div class="ask-head"><span>📖</span><span class="t" id="paper-panel-title">原文</span>'
    + '<button id="paper-panel-pdf" title="在新窗口打开 PDF">PDF ↗</button><button id="paper-panel-close" title="关闭 (Esc)">✕</button></div>'
    + '<div id="paper-body"></div></div>'
    + '<div id="ask-panel"></div>'
    + '<div class="toast-wrap" id="toast-root"></div>'
    + '<script>window.__PRESETS__=/*__PRESETS__*/;</script>'
    + '<script>'
    + '/*__APP__*/'
    + '</script>'
    + '</body>'
    + '</html>';
/** 生成完整 index.html（阶段 2 只写一次；后续每期只更新 data.json） */
export function renderIndexHtml() {
    const presetsJson = JSON.stringify({
        domains: PRESET_DOMAINS,
        authors: PRESET_AUTHORS,
        scheduleOptions: SCHEDULE_OPTIONS,
        topkOptions: TOPK_OPTIONS,
        defaults: DEFAULT_SUBSCRIPTION,
    }).replace(/</g, '\\u003c');
    return TEMPLATE.replace('/*__PRESETS__*/', () => presetsJson).replace('/*__APP__*/', () => APP_JS);
}
/* ==================================================================
 * 客户端应用脚本（纯字符串拼接，避免模板字符串嵌套问题）
 * ================================================================== */
const APP_JS = String.raw `
(function () {
  'use strict';
  var P = window.__PRESETS__;
  var LS_KEY = 'arxdigest:last-issue';
  var LS_KEY_P = 'arxdigest:last-paper';
  var state = { config: null, data: null, current: null, currentPaper: null, pending: null, busy: false, expanded: {}, runPoll: null, threads: {}, askOpen: false, askBusy: false, currentPaperRec: null, paperText: {}, paperEvidence: {} };

  /* ---------------- 工具 ---------------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtInline(s) {
    var t = esc(s);
    t = t.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    t = t.replace(/\x60([^\x60]+)\x60/g, '<code>$1</code>');
    t = t.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    return t;
  }
  function paragraphs(s) {
    return String(s == null ? '' : s).split(/\n\s*\n/).filter(function (p) { return p.trim(); })
      .map(function (p) { return '<p>' + fmtInline(p.trim()).replace(/\n/g, '<br>') + '</p>'; }).join('');
  }
  function fmtTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return esc(iso);
    function z(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes());
  }
  function api(path, opts) {
    return fetch(path, opts).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) throw new Error(j && j.error ? j.error : ('HTTP ' + r.status));
        return j;
      });
    });
  }
  function toast(msg, kind) {
    var t = document.createElement('div');
    t.className = 'toast' + (kind ? ' ' + kind : '');
    t.textContent = msg;
    $('toast-root').appendChild(t);
    setTimeout(function () { t.remove(); }, 3600);
  }
  function domainById(id) {
    for (var i = 0; i < P.domains.length; i++) if (P.domains[i].id === id) return P.domains[i];
    return null;
  }
  function authorById(id) {
    for (var i = 0; i < P.authors.length; i++) if (P.authors[i].id === id) return P.authors[i];
    return null;
  }
  function customDomainByLabel(list, label) {
    for (var i = 0; i < list.length; i++) if (list[i].label === label) return list[i];
    return null;
  }
  function sortedIssues() {
    return (state.data ? state.data.issues : []).slice().sort(function (a, b) {
      return new Date(b.generatedAt) - new Date(a.generatedAt);
    });
  }
  function triggerLabel(t) {
    if (t === 'daily') return '每日';
    if (t === 'manual') return '手动';
    if (t === 'scheduled') return '定时';
    return esc(t || '—');
  }

  /* ---------------- Mermaid 轻量渲染器 ---------------- */
  function parseMermaid(code) {
    var g = { dir: 'TD', nodes: {}, order: [], edges: [] };
    function ensure(id, shape) {
      if (!g.nodes[id]) {
        var label = id, kind = 'rect';
        if (shape) {
          label = shape.slice(1, -1);
          if (shape.charAt(0) === '{') kind = 'diamond';
          else if (shape.charAt(0) === '(') kind = 'round';
        }
        g.nodes[id] = { label: label, kind: kind };
        g.order.push(id);
      }
    }
    var tokRe = /([A-Za-z0-9_]+(?:\[[^\]]*\]|\{[^}]*\}|\([^)]*\))?)|(-{2,}>|-{3})(?:\|([^|]*)\|)?/g;
    String(code).split(/\r?\n/).forEach(function (line) {
      line = line.trim();
      if (!line) return;
      var m = line.match(/^(?:graph|flowchart)\s+(TD|TB|LR|BT|RL)/i);
      if (m) { g.dir = /LR/i.test(m[1]) ? 'LR' : 'TD'; return; }
      if (line.indexOf('%%') === 0 || /^(classdef|class|style|subgraph|end)\b/i.test(line)) return;
      var toks = [], t;
      tokRe.lastIndex = 0;
      while ((t = tokRe.exec(line)) !== null) {
        if (t[1]) toks.push({ node: t[1] });
        else toks.push({ arrow: true, label: t[3] ? t[3].trim() : '' });
      }
      var from = null, pending = false, label = '';
      toks.forEach(function (tk) {
        if (tk.node) {
          var mm = tk.node.match(/^([A-Za-z0-9_]+)(\[[^\]]*\]|\{[^}]*\}|\([^)]*\))?$/);
          if (!mm) return;
          ensure(mm[1], mm[2]);
          if (pending && from) g.edges.push({ from: from, to: mm[1], label: label });
          from = mm[1]; pending = false; label = '';
        } else { pending = true; label = tk.label; }
      });
    });
    return g;
  }
  function measureText(s) {
    var w = 0;
    for (var i = 0; i < s.length; i++) w += s.charCodeAt(i) > 255 ? 13 : 7.4;
    return w;
  }
  function renderMermaid(container, code) {
    var g = parseMermaid(code);
    if (!g.order.length) { container.textContent = code; return; }
    var depth = {}, i, e;
    g.order.forEach(function (id) { depth[id] = 0; });
    for (i = 0; i < g.order.length + 1; i++) {
      var changed = false;
      g.edges.forEach(function (ed) {
        if (depth[ed.to] < depth[ed.from] + 1) { depth[ed.to] = depth[ed.from] + 1; changed = true; }
      });
      if (!changed) break;
    }
    var maxD = 0, cols = [];
    g.order.forEach(function (id) {
      var d = depth[id]; maxD = Math.max(maxD, d);
      (cols[d] = cols[d] || []).push(id);
    });
    function nodeW(id) { return Math.max(64, Math.min(240, measureText(g.nodes[id].label) + 26)); }
    var H = 38, VG = 26, HG = 46, M = 22;
    var pos = {}, d;
    if (g.dir === 'LR') {
      var colW = [], colX = [];
      for (d = 0; d <= maxD; d++) {
        var wmax = 0;
        (cols[d] || []).forEach(function (id) { wmax = Math.max(wmax, nodeW(id)); });
        colW[d] = wmax; colX[d] = d === 0 ? M : colX[d - 1] + colW[d - 1] + HG;
      }
      var rowsH = (maxD + 1) * H + maxD * VG;
      for (d = 0; d <= maxD; d++) {
        var arr = cols[d] || [];
        var totalH = arr.length * H + (arr.length - 1) * VG;
        var off = Math.max(0, (rowsH - totalH) / 2);
        arr.forEach(function (id, idx) { pos[id] = { x: colX[d], y: M + off + idx * (H + VG) }; });
      }
      var W1 = colX[maxD] + colW[maxD] + M, Ht1 = rowsH + 2 * M;
    } else {
      var rowW = [], rowX = [];
      for (d = 0; d <= maxD; d++) {
        var wsum = 0, arr2 = (cols[d] || []);
        arr2.forEach(function (id) { wsum += nodeW(id); });
        wsum += Math.max(0, arr2.length - 1) * HG;
        rowW[d] = wsum;
      }
      var canvasW = Math.max.apply(null, rowW.concat([0])) + 2 * M;
      for (d = 0; d <= maxD; d++) {
        var startX = Math.max(M, (canvasW - rowW[d]) / 2);
        var x = startX;
        (cols[d] || []).forEach(function (id) {
          pos[id] = { x: x, y: M + d * (H + VG) };
          x += nodeW(id) + HG;
        });
      }
      var W1 = canvasW, Ht1 = M + (maxD + 1) * (H + VG) + M;
    }
    var fills = { rect: ['#eef2ff', '#6366f1'], diamond: ['#fef3c7', '#f59e0b'], round: ['#ecfdf5', '#10b981'] };
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W1 + '" height="' + Ht1 + '" viewBox="0 0 ' + W1 + ' ' + Ht1 + '" font-family="Segoe UI,PingFang SC,sans-serif" style="max-width:100%">';
    s += '<defs><marker id="mArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#64748b"/></marker></defs>';
    g.edges.forEach(function (ed) {
      var a = pos[ed.from], b = pos[ed.to];
      if (!a || !b) return;
      var aw = nodeW(ed.from), bw = nodeW(ed.to);
      var x1, y1, x2, y2, path;
      if (g.dir === 'LR') {
        x1 = a.x + aw; y1 = a.y + H / 2; x2 = b.x; y2 = b.y + H / 2;
        var back = depth[ed.to] <= depth[ed.from];
        if (back) {
          var mx = Math.max(x1, x2) + 34;
          path = 'M ' + x1 + ' ' + y1 + ' C ' + mx + ' ' + y1 + ', ' + mx + ' ' + y2 + ', ' + x2 + ' ' + y2;
        } else {
          var cxm = (x1 + x2) / 2;
          path = 'M ' + x1 + ' ' + y1 + ' C ' + cxm + ' ' + y1 + ', ' + cxm + ' ' + y2 + ', ' + x2 + ' ' + y2;
        }
      } else {
        x1 = a.x + aw / 2; y1 = a.y + H; x2 = b.x + bw / 2; y2 = b.y;
        var back2 = depth[ed.to] <= depth[ed.from];
        if (back2) {
          var my2 = Math.max(y1, y2) + 34;
          path = 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + my2 + ', ' + x2 + ' ' + my2 + ', ' + x2 + ' ' + y2;
        } else {
          var cym = (y1 + y2) / 2;
          path = 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + cym + ', ' + x2 + ' ' + cym + ', ' + x2 + ' ' + y2;
        }
      }
      s += '<path d="' + path + '" fill="none" stroke="#64748b" stroke-width="1.5" marker-end="url(#mArr)"/>';
      if (ed.label) {
        var lx = (x1 + x2) / 2, ly = (y1 + y2) / 2 - 6;
        var lw = measureText(ed.label) + 12;
        s += '<rect x="' + (lx - lw / 2) + '" y="' + (ly - 11) + '" width="' + lw + '" height="18" rx="9" fill="#ffffffee" stroke="#e2e8f0"/>';
        s += '<text x="' + lx + '" y="' + (ly + 2) + '" font-size="11" fill="#475569" text-anchor="middle">' + esc(ed.label) + '</text>';
      }
    });
    g.order.forEach(function (id) {
      var n = g.nodes[id], p = pos[id], w = nodeW(id), f = fills[n.kind];
      var lines = String(n.label).split('\\n');
      var ts = '';
      var baseY = p.y + H / 2 + 4.5 - (lines.length - 1) * 7;
      lines.forEach(function (ln, li) {
        ts += '<text x="' + (p.x + w / 2) + '" y="' + (baseY + li * 14) + '" font-size="12.5" fill="#1f2937" text-anchor="middle">' + esc(ln) + '</text>';
      });
      s += '<rect x="' + p.x + '" y="' + p.y + '" width="' + w + '" height="' + H + '" rx="' + (n.kind === 'round' ? H / 2 : 9) + '" fill="' + f[0] + '" stroke="' + f[1] + '" stroke-width="1.4"/>' + ts;
    });
    s += '</svg>';
    container.innerHTML = s;
  }
  window.__renderMermaid = renderMermaid;

  /* ---------------- 时间线 ---------------- */
  function sortedIssues() {
    return (state.data ? state.data.issues : []).slice().sort(function (a, b) {
      return new Date(b.generatedAt) - new Date(a.generatedAt);
    });
  }
  function triggerLabel(t) {
    if (t === 'daily') return '每日';
    if (t === 'manual') return '手动';
    if (t === 'scheduled') return '定时';
    return esc(t || '—');
  }
  function renderTimeline() {
    var issues = sortedIssues();
    var html = '', lastDay = '';
    issues.forEach(function (iss) {
      var d = new Date(iss.generatedAt);
      var day = isNaN(d.getTime()) ? iss.id : d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      if (day !== lastDay) { html += '<div class="day">' + esc(day) + '</div>'; lastDay = day; }
      var active = iss.id === state.current ? ' active' : '';
      var time = isNaN(d.getTime()) ? '' : ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      var domLabels = [];
      (iss.papers.length ? iss.papers[0].matchedDomains : []).forEach(function (id2) {
        var dd = domainById(id2); if (dd) domLabels.push(dd.emoji + dd.label);
      });
      var open = !!state.expanded[iss.id];
      html += '<div class="tl-wrap">';
      html += '<button class="tl-item' + active + '" data-issue="' + esc(iss.id) + '">'
        + '<div class="row1"><span class="tw' + (open ? ' open' : '') + '" data-toggle="' + esc(iss.id) + '" title="展开 / 收起本期明细">' + (open ? '▾' : '▸') + '</span>'
        + '<span>' + esc(time) + '</span>'
        + '<span class="badge ' + esc(iss.trigger) + '">' + triggerLabel(iss.trigger) + '</span>'
        + '<span style="margin-left:auto;color:var(--muted);font-weight:400">' + iss.papers.length + ' 篇</span></div>'
        + '<div class="row2">' + esc(iss.title) + (domLabels.length ? ' · ' + esc(domLabels.slice(0, 2).join(' ')) : '') + '</div>'
        + '</button>';
      if (open) html += expandHtml(iss);
      html += '</div>';
    });
    $('tl-list').innerHTML = html || '<div style="padding:10px;color:var(--muted);font-size:12.5px;">暂无期数，点击右上角「立即抓取一期」</div>';
    Array.prototype.forEach.call($('tl-list').querySelectorAll('.tl-item'), function (b) {
      b.onclick = function (ev) {
        var t = ev.target;
        if (t && t.closest && t.closest('.tw')) return;
        showIssue(b.getAttribute('data-issue'));
      };
    });
    Array.prototype.forEach.call($('tl-list').querySelectorAll('.tw'), function (tw) {
      tw.onclick = function (ev) {
        ev.stopPropagation();
        var id2 = tw.getAttribute('data-toggle');
        state.expanded[id2] = !state.expanded[id2];
        renderTimeline();
      };
    });
    Array.prototype.forEach.call($('tl-list').querySelectorAll('.tl-paper'), function (pp) {
      pp.onclick = function () {
        showIssue(pp.getAttribute('data-issue'), pp.getAttribute('data-paper'));
      };
    });
  }
  function pidOf(arxivId) { return String(arxivId).replace(/\./g, '-'); }
  function trunc(s, n) { s = String(s); return s.length > n ? s.slice(0, n) + '…' : s; }
  /** 展开面板：领域分组在前（每域一组论文），未匹配领域的论文归入「其他」 */
  function expandHtml(iss) {
    var seenD = {}, doms = [];
    iss.papers.forEach(function (p) {
      (p.matchedDomains || []).forEach(function (id2) {
        if (!seenD[id2]) {
          var d = domainById(id2);
          if (d) { seenD[id2] = 1; doms.push(d); }
        }
      });
    });
    var groups = doms.map(function (d) { return { d: d, papers: [] }; });
    var other = [];
    iss.papers.forEach(function (p) {
      var placed = false;
      for (var i = 0; i < groups.length; i++) {
        if ((p.matchedDomains || []).indexOf(groups[i].d.id) >= 0) { groups[i].papers.push(p); placed = true; break; }
      }
      if (!placed) other.push(p);
    });
    var h = '<div class="tl-expand">';
    groups.forEach(function (g) {
      h += '<div class="tl-dhead" title="' + esc(g.d.description) + '">' + esc(g.d.emoji + ' ' + g.d.label)
        + '<span class="dn">' + g.papers.length + ' 篇</span></div>';
      g.papers.forEach(function (p) { h += paperRowHtml(iss, p); });
    });
    if (other.length) {
      h += '<div class="tl-dhead"><span>📄 其他</span><span class="dn">' + other.length + ' 篇</span></div>';
      other.forEach(function (p) { h += paperRowHtml(iss, p); });
    }
    if (!iss.papers.length) h += '<div style="color:var(--muted);font-size:11px;padding:2px 4px">本期无论文（全部与往期重复）</div>';
    h += '</div>';
    return h;
  }
  function paperRowHtml(iss, p) {
    var pid = pidOf(p.arxivId);
    var act = state.currentPaper === pid ? ' active' : '';
    return '<div class="tl-paper' + act + '" data-issue="' + esc(iss.id) + '" data-paper="' + esc(pid) + '" title="' + esc(p.title) + '">'
      + '<span class="sc">' + Number(p.score).toFixed(1) + '</span><span class="ti">' + esc(p.title) + '</span></div>';
  }

  /* ---------------- 论文卡片 ---------------- */
  function chipsHtml(p) {
    var out = ['<span class="chip">' + esc(p.primaryCategory) + '</span>'];
    (p.matchedDomains || []).forEach(function (id2) {
      var d = domainById(id2);
      if (d) out.push('<span class="chip dom">' + esc(d.emoji + ' ' + d.label) + '<span class="sub">' + esc(d.labelZh) + '</span></span>');
    });
    (p.matchedAuthors || []).forEach(function (id2) {
      var a = authorById(id2);
      if (a) out.push('<span class="chip author">🧑‍🔬 ' + esc(a.name) + (a.nameZh ? '<span class="sub">' + esc(a.nameZh) + '</span>' : '') + '</span>');
    });
    return out.join('');
  }
  function figuresHtml(figs) {
    if (!figs || !figs.length) return '';
    var h = '<div class="figs">';
    figs.forEach(function (f) {
      h += '<figure><img src="' + esc(f.src) + '" alt="' + esc(f.caption) + '" loading="lazy"><figcaption>' + esc(f.caption) + '</figcaption></figure>';
    });
    return h + '</div>';
  }
  function ablationHtml(abl) {
    var bestIdx = -1, bestVal = 0;
    abl.table.rows.forEach(function (r, i) {
      if (i === 0) return;
      var v = parseFloat(String(r[r.length - 1]).replace(/[^0-9.\-]/g, ''));
      if (!isNaN(v) && Math.abs(v) > Math.abs(bestVal)) { bestVal = v; bestIdx = i; }
    });
    var t = '<table class="abl"><thead><tr>';
    abl.table.columns.forEach(function (c) { t += '<th>' + esc(c) + '</th>'; });
    t += '</tr></thead><tbody>';
    abl.table.rows.forEach(function (r, i) {
      var cls = i === 0 ? ' class="total"' : (i === bestIdx ? ' class="best"' : '');
      t += '<tr' + cls + '>';
      r.forEach(function (c) { t += '<td>' + esc(c) + '</td>'; });
      t += '</tr>';
    });
    t += '</tbody></table>';
    return '<p class="abl-note">' + fmtInline(abl.intro) + '（▲ 自动高亮增益贡献最大的模块）</p>' + t
      + '<div class="abl-concl">💡 <b>深度剖析：</b>' + fmtInline(abl.conclusion) + '</div>';
  }
  function paperHtml(p) {
    var h = '<article class="paper" id="pid-' + esc(pidOf(p.arxivId)) + '">';
    h += '<div class="paper-head"><div class="row"><div class="score">' + Number(p.score).toFixed(1) + '<small>相关分</small></div><div style="min-width:0;flex:1">';
    h += '<h3><a href="' + esc(p.absUrl) + '" target="_blank" rel="noopener">' + esc(p.title) + '</a></h3>';
    h += '<div class="ids">arXiv:' + esc(p.arxivId) + ' · <a href="' + esc(p.pdfUrl) + '" target="_blank" rel="noopener">PDF 原文</a></div>';
    h += '<div class="authors">' + esc((p.authors || []).join(', ')) + '</div>';
    h += '<div class="chips">' + chipsHtml(p) + '</div>';
    h += '<div class="why">🎯 <b>入选理由：</b>' + fmtInline(p.scoreReason) + '</div>';
    h += '</div></div></div>';
    if (p.oneLiner) h += '<div class="oneliner"><span class="ol-tag">🧭 一句话读懂</span>' + fmtInline(p.oneLiner) + '</div>';
    h += '<section class="sec"><h4><span class="num">①</span>核心痛点与要解决的问题</h4>' + paragraphs(p.problem) + '</section>';
    h += '<section class="sec"><h4><span class="num g">②</span>方法原理拆解</h4>' + paragraphs(p.method);
    h += figuresHtml(p.figures);
    if (p.mermaid) {
      h += '<div class="mermaid-box"><div class="mv" data-code="' + esc(p.mermaid) + '"></div>'
        + '<div class="cap">流程图（原文高清配图不足时由 Mermaid 补充 · 页面内置渲染器，无需外网）</div></div>';
    }
    h += '</section>';
    h += '<section class="sec"><h4><span class="num c">③</span>实验验证与主结果对比</h4>' + paragraphs(p.experiments) + '</section>';
    h += '<section class="sec"><h4><span class="num o">④</span>消融实验（Ablation）深度剖析</h4>' + ablationHtml(p.ablation) + '</section>';
    h += '<section class="sec"><h4><span class="num r">⑤</span>启发与局限性</h4><div class="two-col">';
    h += '<div class="li-pos"><h5>✅ 启发与可复用点</h5><ul>'
      + (p.insights.positives || []).map(function (x) { return '<li>' + fmtInline(x) + '</li>'; }).join('') + '</ul></div>';
    h += '<div class="li-neg"><h5>⚠️ 局限性</h5><ul>'
      + (p.insights.limitations || []).map(function (x) { return '<li>' + fmtInline(x) + '</li>'; }).join('') + '</ul></div>';
    h += '</div></section>';
    h += '<div class="paper-foot"><a class="btn ghost" href="' + esc(p.pdfUrl) + '" target="_blank" rel="noopener">📄 PDF 原文</a>'
      + '<a class="btn plain" href="' + esc(p.absUrl) + '" target="_blank" rel="noopener">🔗 arXiv 页面</a>'
      + '<button class="btn plain" data-paper-view="' + esc(p.arxivId) + '">📖 原文视图</button>'
      + '<button class="btn" data-ask="' + esc(p.arxivId) + '" style="margin-left:auto">💬 追问本文</button></div>';
    h += '</article>';
    return h;
  }

  /* ---------------- 期切换与主渲染 ---------------- */
  function showIssue(id, paperId) {
    state.current = id;
    state.currentPaper = paperId || null;
    if (paperId) state.expanded[id] = true;
    try {
      localStorage.setItem(LS_KEY, id);
      localStorage.setItem(LS_KEY_P, paperId || '');
    } catch (e) { /* ignore */ }
    renderTimeline();
    var iss = null;
    sortedIssues().forEach(function (x) { if (x.id === id) iss = x; });
    var c = $('content');
    if (!iss) {
      c.className = '';
      c.innerHTML = '<div class="empty"><div class="big">📭</div>没有找到该期内容</div>';
      return;
    }
    var idx = -1;
    if (paperId) {
      iss.papers.forEach(function (p, i) { if (pidOf(p.arxivId) === paperId) idx = i; });
    }
    var h = '';
    if (idx >= 0) {
      /* ---- 单篇精简视图：只渲染这一篇，原图全宽 ---- */
      c.className = 'solo';
      var p = iss.papers[idx];
      state.currentPaperRec = p;
      if (state.askOpen) openAskPanel();
      h += '<div class="pv-top"><button class="btn plain sm" data-back="' + esc(iss.id) + '">← 返回本期概览</button>'
        + '<span class="pv-issue">' + esc(iss.title) + ' · 第 ' + (idx + 1) + ' / ' + iss.papers.length + ' 篇</span>'
        + '<span class="badge ' + esc(iss.trigger) + '" style="margin-left:auto">' + triggerLabel(iss.trigger) + '</span></div>';
      h += paperHtml(p);
      var prev = idx > 0 ? iss.papers[idx - 1] : null;
      var next = idx < iss.papers.length - 1 ? iss.papers[idx + 1] : null;
      h += '<div class="pn-nav">'
        + (prev
          ? '<button class="btn ghost" data-issue="' + esc(iss.id) + '" data-paper="' + esc(pidOf(prev.arxivId)) + '" title="' + esc(prev.title) + '">⬅ 上一篇：' + esc(trunc(prev.title, 20)) + '</button>'
          : '<button class="btn ghost" disabled>⬅ 已是第一篇</button>')
        + (next
          ? '<button class="btn ghost" data-issue="' + esc(iss.id) + '" data-paper="' + esc(pidOf(next.arxivId)) + '" title="' + esc(next.title) + '">下一篇：' + esc(trunc(next.title, 20)) + ' ➡</button>'
          : '<button class="btn ghost" disabled>已是最后一篇 ➡</button>')
        + '</div>';
    } else {
      /* ---- 期概览（目录）视图：紧凑卡片，点击进入单篇 ---- */
      c.className = '';
      state.currentPaperRec = null;
      if (state.askOpen) closeAskPanel();
      h += '<div class="issue-head"><h2>🗂 ' + esc(iss.title) + '</h2><div class="sub">'
        + '<span>' + fmtTime(iss.generatedAt) + '</span>'
        + '<span class="badge ' + esc(iss.trigger) + '">' + triggerLabel(iss.trigger) + '</span>'
        + '<span>' + iss.papers.length + ' 篇精选</span>'
        + '<span>' + esc(state.data.mode === 'mock' ? '🧪 模拟数据' : '🛰 真实抓取') + '</span></div>'
        + '<div class="ov-hint">👇 点击卡片进入单篇深度解读（相关分越高越靠前；也可在左栏展开本期后按领域选择）</div></div>';
      if (!iss.papers.length) {
        h += '<div class="empty"><div class="big">🛰</div>本期所有候选论文均与往期重复（已按 arXiv ID 自动去重）。<br>可调整订阅领域后再次抓取，或等待下一周期。</div>';
      }
      iss.papers.forEach(function (p) {
        h += '<div class="ov-card" data-issue="' + esc(iss.id) + '" data-paper="' + esc(pidOf(p.arxivId)) + '">'
          + '<div class="trow"><span class="score">' + Number(p.score).toFixed(1) + '<small>相关分</small></span>'
          + '<div class="t">' + esc(p.title) + '</div></div>'
          + '<div class="chips">' + chipsHtml(p) + '</div>'
          + (p.oneLiner ? '<div class="ov-ol">🧭 ' + fmtInline(p.oneLiner) + '</div>' : '')
          + '<div class="why">🎯 ' + fmtInline(p.scoreReason) + '</div>'
          + '<div class="go">阅读深度解读（① 痛点 → ② 方法+原图 → ③ 实验 → ④ 消融 → ⑤ 启发） →</div>'
          + '</div>';
      });
    }
    c.innerHTML = h;
    Array.prototype.forEach.call(c.querySelectorAll('.mermaid-box .mv'), function (el2) {
      renderMermaid(el2, el2.getAttribute('data-code') || '');
    });
    Array.prototype.forEach.call(c.querySelectorAll('.ov-card'), function (card) {
      card.onclick = function () { showIssue(card.getAttribute('data-issue'), card.getAttribute('data-paper')); };
    });
    Array.prototype.forEach.call(c.querySelectorAll('[data-back]'), function (b) {
      b.onclick = function () { showIssue(b.getAttribute('data-back')); };
    });
    Array.prototype.forEach.call(c.querySelectorAll('.pn-nav button[data-paper]'), function (b) {
      b.onclick = function () { showIssue(b.getAttribute('data-issue'), b.getAttribute('data-paper')); };
    });
    Array.prototype.forEach.call(c.querySelectorAll('[data-ask]'), function (b) {
      b.onclick = function () { openAskPanel(); };
    });
    Array.prototype.forEach.call(c.querySelectorAll('[data-paper-view]'), function (b) {
      b.onclick = function () { openPaperPanel(); };
    });
    window.scrollTo(0, 0);
  }
  function renderEmpty() {
    $('content').innerHTML = '<div class="empty"><div class="big">🛰</div><b>还没有任何一期解读</b><br>点右上角「🔄 立即抓取一期」生成，或先「⚙️ 管理订阅领域与作者」。</div>';
  }
  function updateTopMeta() {
    var n = 0, m = 0;
    (state.data ? state.data.issues : []).forEach(function (i) { n++; m += i.papers.length; });
    $('top-meta').textContent = '输出目录：' + (state.config ? state.config.outputDir : '—') + ' · 共 ' + n + ' 期 · ' + m + ' 篇深度解读';
  }
  function refreshData() {
    return fetch('data.json?_=' + Date.now()).then(function (r) {
      if (!r.ok) throw new Error('data.json HTTP ' + r.status);
      return r.json();
    }).then(function (data) {
      state.data = data;
      updateTopMeta();
      renderTimeline();
      refreshMockBanner();
    });
  }

  /* ---------------- 订阅配置弹窗 ---------------- */
  function closeModal() { $('modal-root').innerHTML = ''; }
  function chipPickHtml(kind, def, on, useId) {
    var idVal = useId ? def.id : def.label;
    var cls = 'chip pick' + (kind.indexOf('custom') === 0 ? ' custom' : '') + (on ? ' on' : '');
    var inner;
    if (kind === 'domain') inner = esc(def.emoji + ' ' + def.label) + '<span class="sub">' + esc(def.labelZh) + '</span>';
    else if (kind === 'author') inner = esc(def.name) + (def.nameZh ? '<span class="sub">' + esc(def.nameZh) + '</span>' : '');
    else if (kind === 'custom-domain') inner = '🏷 ' + esc(def.label) + '<span class="x">✕</span>';
    else inner = '🧑 ' + esc(def.label) + '<span class="x">✕</span>';
    var tip = def.description || def.affiliation || def.knownFor || def.label || '';
    return '<span class="' + cls + '" data-kind="' + kind + '" data-id="' + esc(idVal) + '" title="' + esc(tip) + '">' + inner + '</span>';
  }
  function updateHint() {
    var pd = state.pending;
    var el2 = $('cfg-hint');
    if (!el2) return;
    var sl = '';
    P.scheduleOptions.forEach(function (s) { if (s.id === pd.schedule) sl = s.label; });
    el2.textContent = '已选 ' + (pd.domains.length + pd.customDomains.length) + ' 个领域 · '
      + (pd.authors.length + pd.customAuthors.length) + ' 位学者 · ' + sl + ' · Top ' + pd.topK;
  }
  function setBtnsDisabled(v) {
    ['cfg-save', 'cfg-save-run', 'cfg-cancel'].forEach(function (id2) {
      var b = $(id2); if (b) b.disabled = v;
    });
  }
  function saveConfigAndMaybeRun(run) {
    setBtnsDisabled(true);
    api('/api/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(state.pending) })
      .then(function (resp) { state.config = resp.config; })
      .then(function () {
        if (!run) { closeModal(); toast('✅ 订阅配置已保存', 'ok'); setBtnsDisabled(false); return null; }
        closeModal();
        setBtnsDisabled(false);
        toast('🛰 配置已保存，开始真实抓取一期（约 3-5 分钟，右下角查看进度）', 'ok');
        startRealRun();
        return null;
      })
      .catch(function (e) { toast('❌ ' + e.message, 'err'); setBtnsDisabled(false); });
  }
  function openModal() {
    var c = state.config;
    state.pending = {
      domains: (c.domains || []).slice(),
      customDomains: JSON.parse(JSON.stringify(c.customDomains || [])),
      authors: (c.authors || []).slice(),
      customAuthors: (c.customAuthors || []).slice(),
      topK: c.topK, schedule: c.schedule, outputDir: c.outputDir
    };
    renderModal();
  }
  function renderModal() {
    var pd = state.pending;
    var hotD = P.domains.filter(function (d) { return d.popular; });
    var restD = P.domains.filter(function (d) { return !d.popular; });
    var hotA = P.authors.filter(function (a) { return a.popular; });
    var restA = P.authors.filter(function (a) { return !a.popular; });
    var h = '<div class="overlay"><div class="dialog">';
    h += '<div class="dialog-head"><h3>⚙️ 管理订阅领域与作者</h3><button class="x" id="cfg-x" title="关闭">✕</button></div>';
    h += '<div class="dialog-body">';
    h += '<div class="m-sec"><h4>🧩 订阅领域</h4><p class="desc">点击标签选中 / 取消；每个领域会展开为 arXiv 分类号 + 关键词组合检索。</p>';
    h += '<div class="pool-label">🔥 热门推荐</div><div class="pool">';
    hotD.forEach(function (d) { h += chipPickHtml('domain', d, pd.domains.indexOf(d.id) >= 0, true); });
    h += '</div><div class="pool-label">全部领域</div><div class="pool">';
    restD.forEach(function (d) { h += chipPickHtml('domain', d, pd.domains.indexOf(d.id) >= 0, true); });
    h += '</div>';
    if (pd.customDomains.length) {
      h += '<div class="pool-label">我的自定义领域（点击 ✕ 移除）</div><div class="pool">';
      pd.customDomains.forEach(function (cd) { h += chipPickHtml('custom-domain', cd, true, false); });
      h += '</div>';
    }
    h += '<div class="inline-add"><input id="cd-label" placeholder="领域名称，如：AI 编排">'
      + '<input id="cd-kw" placeholder="检索关键词，逗号分隔" style="flex:1;min-width:240px">'
      + '<input id="cd-cat" placeholder="arXiv 分类（可选，如：cs.CL）" style="max-width:210px">'
      + '<button class="btn ghost" id="cd-add">＋ 添加领域</button></div>';
    h += '</div>';
    h += '<div class="m-sec"><h4>🧑‍🔬 关注学者</h4><p class="desc">按作者检索其新发表的预印本；悬停可查看代表方向。</p>';
    h += '<div class="pool-label">🔥 热门学者</div><div class="pool">';
    hotA.forEach(function (a) { h += chipPickHtml('author', a, pd.authors.indexOf(a.id) >= 0, true); });
    h += '</div><div class="pool-label">更多学者</div><div class="pool">';
    restA.forEach(function (a) { h += chipPickHtml('author', a, pd.authors.indexOf(a.id) >= 0, true); });
    h += '</div>';
    if (pd.customAuthors.length) {
      h += '<div class="pool-label">我的自定义学者（点击 ✕ 移除）</div><div class="pool">';
      pd.customAuthors.forEach(function (n) { h += chipPickHtml('custom-author', { label: n }, true, false); });
      h += '</div>';
    }
    h += '<div class="inline-add"><input id="ca-name" placeholder="学者英文全名，如：Oriol Vinyals" style="flex:1;min-width:240px">'
      + '<button class="btn ghost" id="ca-add">＋ 添加学者</button></div>';
    h += '</div>';
    h += '<div class="m-sec"><h4>⏱ 更新周期与输出</h4><div class="cfg-grid">';
    h += '<div><label>触发周期</label><select id="cfg-schedule">';
    P.scheduleOptions.forEach(function (s) {
      h += '<option value="' + s.id + '"' + (pd.schedule === s.id ? ' selected' : '') + '>' + esc(s.label) + '</option>';
    });
    h += '</select></div>';
    h += '<div><label>每期精选 Top-K</label><select id="cfg-topk">';
    var topks = P.topkOptions.slice();
    if (topks.indexOf(pd.topK) < 0) { topks.push(pd.topK); topks.sort(function (a, b) { return a - b; }); }
    topks.forEach(function (k) { h += '<option value="' + k + '"' + (pd.topK === k ? ' selected' : '') + '>' + k + ' 篇</option>'; });
    h += '</select></div>';
    h += '<div style="grid-column:1/-1"><label>输出目录（支持 ~ ）</label><input id="cfg-dir" value="' + esc(pd.outputDir) + '"></div>';
    h += '</div></div>';
    h += '</div>';
    h += '<div class="dialog-foot"><span class="hint" id="cfg-hint"></span>'
      + '<button class="btn plain" id="cfg-cancel">取消</button>'
      + '<button class="btn ghost" id="cfg-save">保存配置</button>'
      + '<button class="btn" id="cfg-save-run">💾 保存并立即抓取一期</button></div>';
    h += '</div></div>';
    $('modal-root').innerHTML = h;

    Array.prototype.forEach.call($('modal-root').querySelectorAll('.chip.pick'), function (ch) {
      ch.onclick = function () {
        var kind = ch.getAttribute('data-kind'), id = ch.getAttribute('data-id');
        if (kind === 'domain') {
          var ix = pd.domains.indexOf(id);
          if (ix >= 0) pd.domains.splice(ix, 1); else pd.domains.push(id);
          ch.classList.toggle('on', ix < 0);
        } else if (kind === 'author') {
          var ix2 = pd.authors.indexOf(id);
          if (ix2 >= 0) pd.authors.splice(ix2, 1); else pd.authors.push(id);
          ch.classList.toggle('on', ix2 < 0);
        } else if (kind === 'custom-domain') {
          pd.customDomains = pd.customDomains.filter(function (c2) { return c2.label !== id; });
          renderModal();
        } else if (kind === 'custom-author') {
          pd.customAuthors = pd.customAuthors.filter(function (n) { return n !== id; });
          renderModal();
        }
        updateHint();
      };
    });
    $('cd-add').onclick = function () {
      var label = $('cd-label').value.trim();
      if (!label) { toast('请先填写领域名称', 'err'); return; }
      var kw = $('cd-kw').value.split(/[，,;；]/).map(function (s) { return s.trim(); }).filter(Boolean);
      var cat = $('cd-cat').value.split(/[，,;；]/).map(function (s) { return s.trim(); }).filter(Boolean);
      for (var i = 0; i < pd.customDomains.length; i++) {
        if (pd.customDomains[i].label === label) { toast('该自定义领域已存在', 'err'); return; }
      }
      pd.customDomains.push({ label: label, keywords: kw, categories: cat });
      renderModal();
      toast('已添加自定义领域：' + label, 'ok');
    };
    $('ca-add').onclick = function () {
      var name = $('ca-name').value.trim();
      if (!name) { toast('请先填写学者姓名', 'err'); return; }
      if (pd.customAuthors.indexOf(name) >= 0) { toast('该学者已存在', 'err'); return; }
      pd.customAuthors.push(name);
      renderModal();
      toast('已添加自定义学者：' + name, 'ok');
    };
    $('cfg-schedule').onchange = function () { pd.schedule = this.value; updateHint(); };
    $('cfg-topk').onchange = function () { pd.topK = parseInt(this.value, 10) || 5; updateHint(); };
    $('cfg-dir').onchange = function () { pd.outputDir = this.value.trim() || pd.outputDir; };
    $('cfg-x').onclick = closeModal;
    $('cfg-cancel').onclick = closeModal;
    $('cfg-save').onclick = function () { saveConfigAndMaybeRun(false); };
    $('cfg-save-run').onclick = function () { saveConfigAndMaybeRun(true); };
    updateHint();
  }

  /* ---------------- 详情区缩放（仅 #content） ---------------- */
  var ZOOM_MIN = 70, ZOOM_MAX = 160, ZOOM_STEP = 10;
  var ZOOM_KEY = 'arxdigest:content-zoom';
  var zoomVal = 100;
  function applyZoom() {
    var c = $('content');
    if (c) c.style.setProperty('zoom', String(zoomVal / 100));
    var lbl = $('zoom-reset');
    if (lbl) lbl.textContent = zoomVal + '%';
    var zi = $('zoom-in'), zo = $('zoom-out');
    if (zi) zi.disabled = zoomVal >= ZOOM_MAX;
    if (zo) zo.disabled = zoomVal <= ZOOM_MIN;
    try { localStorage.setItem(ZOOM_KEY, String(zoomVal)); } catch (e) { /* ignore */ }
  }
  function changeZoom(delta) {
    var next = zoomVal + delta;
    if (next < ZOOM_MIN) { next = ZOOM_MIN; toast('已达最小缩放 ' + ZOOM_MIN + '%'); }
    if (next > ZOOM_MAX) { next = ZOOM_MAX; toast('已达最大缩放 ' + ZOOM_MAX + '%'); }
    zoomVal = next;
    applyZoom();
  }
  function initZoom() {
    try {
      var v = parseInt(localStorage.getItem(ZOOM_KEY), 10);
      if (v >= ZOOM_MIN && v <= ZOOM_MAX) zoomVal = v;
    } catch (e) { /* ignore */ }
    applyZoom();
    $('zoom-in').onclick = function () { changeZoom(ZOOM_STEP); };
    $('zoom-out').onclick = function () { changeZoom(-ZOOM_STEP); };
    $('zoom-reset').onclick = function () { zoomVal = 100; applyZoom(); };
  }

  /* ---------------- 追问侧栏（每篇独立线程，宽度可拖动） ---------------- */
  function ensureAskThread() {
    var id = state.currentPaperRec ? state.currentPaperRec.arxivId : null;
    if (!id) return null;
    if (!state.threads[id]) state.threads[id] = [];
    return state.threads[id];
  }
  function openAskPanel() {
    if (!state.currentPaperRec) return;
    state.askOpen = true;
    var panel = $('ask-panel');
    var w = 420;
    try { w = parseInt(localStorage.getItem('arxdigest:ask-width'), 10) || 420; } catch (e) { /* ignore */ }
    panel.style.width = Math.min(720, Math.max(300, w)) + 'px';
    renderAskPanel();
    panel.classList.add('open');
  }
  function closeAskPanel() {
    state.askOpen = false;
    var p = $('ask-panel');
    if (p) p.classList.remove('open');
  }
  function askMsgHtml(m) {
    if (m.role === 'user') return '<div class="ask-msg user">' + fmtInline(m.content) + '</div>';
    if (m.role === 'error') return '<div class="ask-msg err">⚠️ ' + esc(m.content) + '</div>';
    if (m.role === 'pending') return '<div class="ask-msg bot"><span class="dots">检索资料并思考中…</span></div>';
    return '<div class="ask-msg bot">' + renderAnswer(m.content, m.ctx) + '</div>';
  }
  /** 把回答中的【原文§N】/【网N】渲染为可点击引用徽章 */
  function renderAnswer(text, ctx) {
    var t = fmtInline(text);
    t = t.replace(/【原文§\s*(\d+)】/g, function (_, n) {
      return '<button class="cite cp" data-ev="' + n + '" title="在左侧原文中定位该依据">原文§' + n + '</button>';
    });
    t = t.replace(/【网\s*(\d+)】/g, function (_, n) {
      var w = ctx && ctx.web ? ctx.web[parseInt(n, 10) - 1] : null;
      return w
        ? '<a class="cite cw" href="' + esc(w.url) + '" target="_blank" rel="noopener" title="' + esc(w.title) + '（点击打开）">网' + n + '↗</a>'
        : '网' + n;
    });
    return t;
  }
  function renderAskPanel() {
    var paper = state.currentPaperRec;
    var msgs = ensureAskThread() || [];
    var h = '<div class="ask-resize" id="ask-resize" title="左右拖动调整宽度"></div>';
    h += '<div class="ask-head"><span>💬</span><span class="t" title="' + esc(paper.title) + '">追问 · ' + esc(trunc(paper.title, 24)) + '</span>'
      + '<button id="ask-clear" title="清空本篇对话">🧹</button><button id="ask-close" title="关闭 (Esc)">✕</button></div>';
    h += '<div class="ask-msgs" id="ask-msgs">';
    if (!msgs.length) {
      h += '<div class="ask-empty">针对本文随便问，回答会<b>标注依据</b>：<br>· <b>原文§N</b> 点击后在左侧打开论文原文并高亮对应段落<br>· <b>网N↗</b> 点击跳转联网检索到的相关论文<br>例如：「消融里为什么这个模块贡献最大？」「这个方向最近还有哪些相关工作？」</div>';
    } else {
      msgs.forEach(function (m) { h += askMsgHtml(m); });
    }
    h += '</div>';
    h += '<div class="ask-input"><textarea id="ask-text" placeholder="针对本文追问…（Enter 发送，Shift+Enter 换行）"></textarea>'
      + '<button class="btn" id="ask-send"' + (state.askBusy ? ' disabled' : '') + '>发送</button></div>';
    $('ask-panel').innerHTML = h;
    bindAskPanel();
    scrollAskBottom();
  }
  function bindAskPanel() {
    $('ask-close').onclick = closeAskPanel;
    $('ask-clear').onclick = function () {
      var msgs = ensureAskThread();
      if (msgs) msgs.length = 0;
      renderAskPanel();
    };
    $('ask-send').onclick = askSend;
    $('ask-msgs').onclick = function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('.cite.cp') : null;
      if (b) openPaperPanel(parseInt(b.getAttribute('data-ev'), 10));
    };
    var ta = $('ask-text');
    ta.onkeydown = function (ev) {
      if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); askSend(); }
    };
    if (!state.askBusy) ta.focus();
    var rz = $('ask-resize');
    rz.onmousedown = function (ev) {
      ev.preventDefault();
      var startX = ev.clientX, startW = $('ask-panel').offsetWidth;
      document.body.classList.add('ask-dragging');
      function onMove(e2) {
        var w = startW + (startX - e2.clientX);
        w = Math.min(720, Math.max(300, w));
        $('ask-panel').style.width = w + 'px';
      }
      function onUp() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        document.body.classList.remove('ask-dragging');
        try { localStorage.setItem('arxdigest:ask-width', String($('ask-panel').offsetWidth)); } catch (e2) { /* ignore */ }
      }
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    };
  }
  function scrollAskBottom() {
    var m = $('ask-msgs');
    if (m) m.scrollTop = m.scrollHeight;
  }
  function askSend() {
    var ta = $('ask-text');
    if (!ta || state.askBusy) return;
    var q = ta.value.trim();
    if (!q) return;
    var paper = state.currentPaperRec;
    var msgs = ensureAskThread();
    if (!paper || !msgs) return;
    var history = msgs.filter(function (m) { return m.role === 'user' || m.role === 'assistant'; })
      .slice(-10).map(function (m) { return { role: m.role, content: m.content }; });
    msgs.push({ role: 'user', content: q });
    msgs.push({ role: 'pending', content: '' });
    state.askBusy = true;
    renderAskPanel();
    api('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ arxivId: paper.arxivId, question: q, history: history }),
    })
      .then(function (r) {
        msgs.pop();
        var ctx = { web: r.web || [] };
        if (r.evidence && r.evidence.length) state.paperEvidence[paper.arxivId] = r.evidence;
        msgs.push({ role: 'assistant', content: r.answer || '（空回答）', ctx: ctx });
      })
      .catch(function (e) {
        msgs.pop();
        msgs.push({ role: 'error', content: e.message || '请求失败，请稍后重试' });
      })
      .then(function () {
        state.askBusy = false;
        if (state.askOpen) renderAskPanel();
      });
  }

  /* ---------------- 左侧原文视图（依据高亮） ---------------- */
  function closePaperPanel() {
    var p = $('paper-panel');
    if (p) p.classList.remove('open');
  }
  function openPaperPanel(focusIdx) {
    var paper = state.currentPaperRec;
    if (!paper) return;
    var pp = $('paper-panel');
    $('paper-panel-title').textContent = '原文 · ' + paper.title;
    $('paper-panel-pdf').onclick = function () { window.open(paper.pdfUrl, '_blank', 'noopener'); };
    $('paper-panel-close').onclick = closePaperPanel;
    pp.classList.add('open');
    var body = $('paper-body');
    var cached = state.paperText[paper.arxivId];
    if (cached) { renderPaperText(paper, cached, focusIdx); return; }
    body.innerHTML = '<div class="ask-empty">正在加载原文全文…</div>';
    fetch('/api/paper-text?arxivId=' + encodeURIComponent(paper.arxivId))
      .then(function (r) { return r.json(); })
      .then(function (res) {
        state.paperText[paper.arxivId] = res;
        if (state.currentPaperRec && state.currentPaperRec.arxivId === paper.arxivId) renderPaperText(paper, res, focusIdx);
      })
      .catch(function () { body.innerHTML = '<div class="ask-empty">原文加载失败，可直接点右上角 PDF ↗ 阅读。</div>'; });
  }
  function renderPaperText(paper, res, focusIdx) {
    var body = $('paper-body');
    if (!res.available) {
      body.innerHTML = '<div class="ask-empty">该篇未提取到原文全文（可能下载 PDF 失败或为纯摘要模式）。<br>可点右上角 <b>PDF ↗</b> 在新窗口阅读原文。</div>';
      return;
    }
    var hay = esc(res.text || '');
    var evs = (state.paperEvidence[paper.arxivId] || [])
      .map(function (c) {
        var needle = esc(c.text);
        return { idx: c.idx, pos: hay.indexOf(needle), len: needle.length };
      })
      .filter(function (c) { return c.pos >= 0; })
      .sort(function (a, b) { return a.pos - b.pos; });
    var out = '', cur = 0;
    evs.forEach(function (c) {
      if (c.pos < cur) return;
      out += hay.slice(cur, c.pos);
      out += '<mark class="ev-mark" id="ev-' + c.idx + '">' + hay.slice(c.pos, c.pos + c.len) + '</mark>';
      cur = c.pos + c.len;
    });
    out += hay.slice(cur);
    /* 纯文本中的 URL 转为可点链接 */
    out = out.replace(/(https?:\/\/[^\s<>"']+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
    body.innerHTML = '<div class="paper-hint">🟡 黄色高亮 = 最近追问回答引用的原文依据（§N）；点击回答里的「原文§N」徽章可定位到这里。</div>'
      + '<div class="paper-text">' + out + '</div>';
    if (focusIdx !== undefined && focusIdx !== null) {
      var el = document.getElementById('ev-' + focusIdx);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.remove('flash');
        void el.offsetWidth;
        el.classList.add('flash');
      }
    }
  }

  /* ---------------- 真实抓取（后台流水线 + 进度轮询） ---------------- */
  function startRealRun() {
    if (state.runPoll) return;
    var b = $('btn-run');
    state.busy = true;
    if (b) { b.disabled = true; b.innerHTML = '<span class="spin"></span>抓取中…'; }
    api('/api/run', { method: 'POST' })
      .then(function () { watchRun(); })
      .catch(function (e) {
        state.busy = false;
        if (b) { b.disabled = false; b.textContent = '🔄 立即抓取一期'; }
        toast('❌ ' + e.message, 'err');
      });
  }
  function watchRun() {
    var b = $('btn-run');
    showRunPanel();
    var poll = function () {
      api('/api/run-status').then(function (s) {
        updateRunPanel(s);
        if (s.running) { state.runPoll = setTimeout(poll, 4000); return null; }
        state.runPoll = null; state.busy = false;
        hideRunPanel();
        if (b) { b.disabled = false; b.textContent = '🔄 立即抓取一期'; }
        return refreshData().then(function () {
          if (s.result && s.issueId) {
            showIssue(s.issueId);
            toast('🎉 新一期已生成：' + (s.message || 'ok'), 'ok');
          } else {
            toast((s.result ? '⚠️ ' : '❌ ') + (s.message || s.error || '抓取结束'), s.result ? 'ok' : 'err');
          }
          return null;
        });
      }).catch(function (e) {
        state.runPoll = null; state.busy = false;
        hideRunPanel();
        if (b) { b.disabled = false; b.textContent = '🔄 立即抓取一期'; }
        toast('❌ ' + e.message, 'err');
      });
    };
    poll();
  }
  function showRunPanel() {
    if ($('run-panel')) return;
    var d = document.createElement('div');
    d.id = 'run-panel';
    d.innerHTML = '<h5><span class="dot"></span>正在抓取一期：检索 → LLM 精选 → PDF 原图 → 深度解读</h5>'
      + '<pre id="run-log"></pre>'
      + '<div class="rp-hint">真实流水线约需 3-5 分钟，期间可继续浏览历史期；完成后自动跳转新一期。</div>';
    document.body.appendChild(d);
  }
  function updateRunPanel(s) {
    var el = $('run-log');
    if (!el) return;
    var lines = (s.log || []).slice(-10);
    el.textContent = lines.join('\n') || '…';
    el.scrollTop = el.scrollHeight;
  }
  function hideRunPanel() { var d = $('run-panel'); if (d) d.remove(); }

  /* ---------------- 演示数据清理 ---------------- */
  function mockIssueCount() {
    if (!state.data) return 0;
    var n = 0;
    state.data.issues.forEach(function (iss) {
      if (iss.papers.length && iss.papers.every(function (p) { return /^2512\.900\d\d$/.test(String(p.arxivId)); })) n++;
    });
    return n;
  }
  function refreshMockBanner() {
    var b = $('mock-banner');
    if (!b) return;
    var n = mockIssueCount();
    if (n > 0) {
      $('mock-banner-text').textContent = '🧪 看板中还有 ' + n + ' 期早期演示数据（模拟论文，非真实 arXiv 抓取）。';
      b.classList.add('show');
    } else {
      b.classList.remove('show');
    }
  }
  function purgeMock() {
    var btn = $('btn-purge');
    if (btn) btn.disabled = true;
    api('/api/purge-mock', { method: 'POST' })
      .then(function (r) {
        return refreshData().then(function () { toast(r.message || '已清除演示数据', 'ok'); });
      })
      .catch(function (e) { toast('❌ ' + e.message, 'err'); })
      .then(function () { if (btn) btn.disabled = false; });
  }
  function init() {
    $('btn-config').onclick = openModal;
    $('btn-run').onclick = startRealRun;
    $('btn-purge').onclick = purgeMock;
    initZoom();
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        if (state.askOpen) closeAskPanel();
        closePaperPanel();
      }
    });
    /* 页面在抓取中途刷新时恢复进度监听 */
    api('/api/run-status').then(function (s) {
      if (!s.running) return null;
      var b = $('btn-run');
      if (b) { b.disabled = true; b.innerHTML = '<span class="spin"></span>抓取中…'; }
      watchRun();
      return null;
    }).catch(function () { /* 服务未启动或旧版 server */ });
    api('/api/config').then(function (c) {
      state.config = c;
      return refreshData();
    }).then(function () {
      var issues = sortedIssues();
      var last = null;
      try { last = localStorage.getItem(LS_KEY); } catch (e) { /* ignore */ }
      var lastPaper = null;
      try { lastPaper = localStorage.getItem(LS_KEY_P); } catch (e) { /* ignore */ }
      var target = null;
      issues.forEach(function (x) { if (x.id === last) target = x; });
      if (!target && issues.length) target = issues[0];
      if (!target) { renderEmpty(); return; }
      var foundPaper = null;
      if (lastPaper) {
        target.papers.forEach(function (p) { if (pidOf(p.arxivId) === lastPaper) foundPaper = lastPaper; });
      }
      if (foundPaper) showIssue(target.id, foundPaper); else showIssue(target.id);
    }).catch(function (e) {
      $('content').innerHTML = '<div class="empty"><div class="big">🔌</div><b>无法加载看板数据</b><br><code>' + esc(e.message) + '</code>'
        + '<br><br>如果你是直接双击打开的本文件：请通过本地服务访问 <code>http://127.0.0.1:18923</code>'
        + '<br>（启动方式：在插件目录执行 <code>npm run serve</code>）</div>';
    });
  }
  init();
})();
`;
//# sourceMappingURL=template.js.map