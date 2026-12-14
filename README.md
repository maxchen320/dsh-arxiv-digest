# dsh-arxiv-digest

DSH Desktop 本地插件：按订阅的 **AI/CS 领域**与**指定学者**，周期性检索最新 arXiv 预印本，
经 LLM 精选 Top-K 并深度解读（**一句话主旨** + ① 痛点 ② 方法原理+**论文原图** ③ 实验 ④ **消融剖析** ⑤ 启发），
增量写入唯一一个 `index.html` + `data.json` 看板（左侧周期时间线，单篇精简阅读）。

## 挂载

```sh
dsh plugin --profile desktop add F:\dsh-agent\dsh-arxiv-digest
```

挂载后插件自动：

- 按订阅周期（`every_12h | daily | every_2d | weekly`）定时抓取（60s 心跳检查到期）
- 自托管看板 <http://127.0.0.1:18923>
- 注册 Agent Tool **`arxiv_digest`**（status / list_presets / add / remove /
  set_schedule / set_topk / set_output_dir / get_config / run）

## 分发安装（给其他人）

接收方需已安装 **DSH Desktop**。三种安装源任选其一，安装包名必须保持 `dsh-arxiv-digest`
（bundle patch 以包名定位插件条目）：

1. **安装包 tgz（最简单，推荐）**：把 `dsh-arxiv-digest-<版本>.tgz` 发给对方（IM/邮件均可），
   对方在 GUI 侧边栏「插件」页选择安装并粘贴 tgz 的本地路径，或执行：

   ```sh
   dsh plugin --profile desktop add C:\Downloads\dsh-arxiv-digest-0.1.0.tgz
   ```

2. **Git 仓库（GitHub 公开仓）**：

   ```sh
   dsh plugin --profile desktop add git+https://github.com/maxchen320/dsh-arxiv-digest.git
   ```

3. **私有 npm registry**：`pnpm pack` 后 `pnpm publish` 到内网源，随后按包名安装：

   ```sh
   dsh plugin --profile desktop add dsh-arxiv-digest
   ```

也可以用本地目录（`file:` / `link:`）方式安装：`dsh plugin --profile desktop add <目录>`。
本包零运行时依赖（`@deepseek-ai/*` 由宿主运行时提供），无需额外 npm 安装步骤。

### 接收端环境要求

| 项 | 必需性 | 说明 |
|---|---|---|
| DSH Desktop | 必需 | 插件随桌面应用启动；桌面版自带 Node 运行时 |
| arXiv 外网可达 | 必需 | 经系统代理走 PowerShell 通道（`scripts/http-fetch.ps1`），登录态代理环境开箱即用 |
| 内网 LLM 端点 | 必需 | 默认指向 `DIGEST_LLM_BASE_URL`（内网 `http://10.90.148.208:8102/v1`）；其他网络环境需预设环境变量 `DIGEST_LLM_BASE_URL` / `DIGEST_LLM_MODEL` / `DIGEST_LLM_API_KEY`（OpenAI 兼容） |
| Python3 + PyMuPDF | 可选 | `pip install pymupdf pymupdf4llm`——论文原图提取；缺失时自动退化为纯摘要解读 |

### 接收端首次使用

- 首次启动自动写入默认订阅（LLM Agent / Reasoning & RL / KV Cache + 三位学者）与
  两期**演示数据**（虚构 arXiv ID，用于预览看板效果）；
- 点看板「🔄 立即抓取一期」执行首次真实抓取，成功后演示期**自动清除**；
- 数据输出在各自机器的 `~/Documents/ArxivDigest`（可在 ⚙️ 弹窗修改）。

## 订阅配置

`~/Documents/ArxivDigest/subscriptions.json`（页面 ⚙️ 弹窗、对话工具、手改文件三向通用）：

```json
{
  "domains": ["llm-agent", "reasoning-rl", "kv-cache"],
  "authors": ["kaiming-he", "tri-dao", "shunyu-yao"],
  "customDomains": [{ "label": "AI 编排", "keywords": ["orchestration"], "categories": ["cs.CL"] }],
  "customAuthors": ["Oriol Vinyals"],
  "topK": 5,
  "schedule": "daily",
  "outputDir": "~/Documents/ArxivDigest"
}
```

## 看板真实抓取（阶段 5）

- 「🔄 立即抓取一期」与弹窗「💾 保存并立即抓取一期」均走**真实流水线**
  （检索 → LLM 精选 → PDF 原图 → 深度解读 → 增量写入 `data.json`），约 3-5 分钟；
- 抓取期间右下角显示进度面板（日志尾部），完成后自动跳转新一期；
  页面中途刷新会自动恢复进度监听（`GET /api/run-status`）；
- `POST /api/run` 立即返回（可选 `{"top":1}` 控制本次篇数），并发请求返回 409；
- 流水线持 `run.lock` 跨进程互斥（插件进程与 server 进程不会同时写 `data.json`）；
- 首次真实抓取成功后自动清除早期演示期；也可点横幅「🧹 清除演示数据」
  或 `POST /api/purge-mock` 手动清理（演示期为虚构 arXiv ID `2512.9xxxx` 的模拟数据）；
- `index.html` 带 `TEMPLATE_VERSION_TAG` 版本标记：模板升级后 server 检测到旧标记
  会自动重写外壳，数据仍只增量更新 `data.json`，单文件增量维护不受影响。

## 论文追问（💬 右侧栏 + 📖 原文视图）

- 单篇解读页底部「💬 追问本文」打开右侧对话栏；**左缘可左右拖动**调整宽度
  （300–720px，记忆偏好；Esc 关闭，🧹 清空本篇对话）；「📖 原文视图」直接打开左侧原文阅读器；
- **回答带双源依据**：
  - **原文§N**——服务端在该论文 PDF 提取全文中检索与问题最相关的片段（本地 RAG），
    回答中点击「原文§N」徽章，**左侧打开原文并黄色高亮**对应段落、平滑滚动定位；
  - **网N↗**——按问题关键词联网检索 arXiv 相关论文与 Semantic Scholar 引用信息
    （复用系统代理通道，检索源失败自动降级），点击徽章直接跳转外部论文；
- 回答结构强制「结论先行 → 分点逻辑链 → 每个论断标注依据」，检索结果无关时忽略、
  资料不足时直说并给出检索方向，不编造论文内容或数字；
- 每篇论文独立对话线程，支持多轮追问（上下文自动携带完整解读 + 原文片段 + 检索结果）；
- 模型为 DSH Harness 同源端点（`POST /api/ask`，`DIGEST_LLM_*` 可覆盖）；
  原文全文经 `GET /api/paper-text` 提供。

## 对话示例

- 「列出可订阅的领域和学者」→ `arxiv_digest action=list_presets`
- 「订阅 Alignment 领域和 Jim Fan，周期改成每 12 小时」→ `add` + `set_schedule`
- 「现在抓一期」→ `run`（后台 3-5 分钟，`status` 查询进度）

## 依赖环境

- Node ≥ 18（构建：`npm install && npm run build`）
- Python3 + PyMuPDF（`pip install pymupdf`）——原图提取；缺失时退化为纯摘要解读
- 外网经系统代理可达 arXiv（Windows PowerShell IWR 通道）；LLM 端点内网直连
  （`DIGEST_LLM_BASE_URL` / `DIGEST_LLM_MODEL` 环境变量可覆盖）
