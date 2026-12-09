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
/* ------------------------------------------------------------------ */
/* 更新周期选项                                                         */
/* ------------------------------------------------------------------ */
export const SCHEDULE_OPTIONS = [
    { id: 'every_12h', label: '每 12 小时', cron: '0 */12 * * *', timezone: 'Asia/Shanghai' },
    { id: 'daily', label: '每天一次（09:00）', cron: '0 9 * * *', timezone: 'Asia/Shanghai' },
    { id: 'every_2d', label: '每 2 天（09:00）', cron: '0 9 */2 * *', timezone: 'Asia/Shanghai' },
    { id: 'weekly', label: '每周一（09:00）', cron: '0 9 * * 1', timezone: 'Asia/Shanghai' },
];
/** 每期 Top-K 篇数候选 */
export const TOPK_OPTIONS = [3, 5, 8, 10];
/* ------------------------------------------------------------------ */
/* 热门 AI/CS 领域推荐池                                                */
/* ------------------------------------------------------------------ */
export const PRESET_DOMAINS = [
    {
        id: 'llm-agent',
        label: 'LLM Agent',
        labelZh: '大模型智能体',
        emoji: '🤖',
        description: '工具调用、任务规划、多智能体协作与自主执行',
        categories: ['cs.AI', 'cs.CL', 'cs.MA'],
        keywords: [
            'LLM agent', 'language agent', 'tool use', 'function calling',
            'multi-agent', 'agent planning', 'autonomous agent', 'web agent',
        ],
        popular: true,
    },
    {
        id: 'reasoning-rl',
        label: 'Reasoning & RL',
        labelZh: '推理与强化学习',
        emoji: '🧠',
        description: '思维链、过程奖励、可验证奖励 RL 与测试时扩展',
        categories: ['cs.LG', 'cs.AI', 'cs.CL'],
        keywords: [
            'chain-of-thought', 'reasoning', 'reinforcement learning',
            'reward model', 'process reward', 'verifiable reward', 'test-time compute',
            'RLHF', 'GRPO', 'self-reflection',
        ],
        popular: true,
    },
    {
        id: 'multimodal',
        label: 'Multimodal / VLM',
        labelZh: '多模态视觉语言',
        emoji: '👁️',
        description: '视觉语言模型、图文对齐、统一多模态理解与生成',
        categories: ['cs.CV', 'cs.CL'],
        keywords: [
            'vision-language model', 'multimodal', 'VLM', 'MLLM',
            'visual instruction tuning', 'image-text', 'unified multimodal',
        ],
        popular: true,
    },
    {
        id: 'kv-cache',
        label: 'KV Cache & Inference',
        labelZh: 'KV 缓存与高效推理',
        emoji: '⚡',
        description: 'KV 缓存压缩、稀疏注意力、投机解码与推理加速',
        categories: ['cs.LG', 'cs.DC', 'cs.CL'],
        keywords: [
            'KV cache', 'KV cache compression', 'sparse attention',
            'speculative decoding', 'inference optimization', 'FlashAttention',
            'PagedAttention', 'attention sink',
        ],
        popular: true,
    },
    {
        id: 'long-context',
        label: 'Long Context',
        labelZh: '长上下文',
        emoji: '📜',
        description: '上下文扩展、位置编码、长文本记忆与检索',
        categories: ['cs.CL', 'cs.LG'],
        keywords: [
            'long context', 'context extension', 'positional encoding', 'RoPE',
            'context window', 'long-range', 'needle in a haystack', 'memory augmented',
        ],
        popular: true,
    },
    {
        id: 'rag',
        label: 'RAG & Knowledge',
        labelZh: '检索增强生成',
        emoji: '📚',
        description: '检索增强、稠密检索、重排与知识库问答',
        categories: ['cs.CL', 'cs.IR'],
        keywords: [
            'retrieval-augmented', 'RAG', 'dense retrieval', 'reranking',
            'knowledge-intensive', 'graph RAG', 'agentic search',
        ],
        popular: false,
    },
    {
        id: 'code-gen',
        label: 'Code Generation',
        labelZh: '代码生成',
        emoji: '💻',
        description: '代码大模型、软件工程智能体与仓库级理解',
        categories: ['cs.SE', 'cs.PL', 'cs.CL', 'cs.AI'],
        keywords: [
            'code generation', 'program synthesis', 'coding agent', 'SWE agent',
            'repository-level', 'code repair', 'code review LLM',
        ],
        popular: true,
    },
    {
        id: 'diffusion',
        label: 'Diffusion & Generation',
        labelZh: '扩散与生成模型',
        emoji: '🎨',
        description: '扩散模型、流匹配、图像视频生成与编辑',
        categories: ['cs.CV', 'eess.IV'],
        keywords: [
            'diffusion model', 'flow matching', 'image generation', 'video generation',
            'latent consistency', 'image editing', 'text-to-image', 'text-to-video',
        ],
        popular: false,
    },
    {
        id: 'embodied',
        label: 'Embodied AI & Robotics',
        labelZh: '具身智能与机器人',
        emoji: '🦾',
        description: 'VLA 模型、操作学习、导航与 sim-to-real',
        categories: ['cs.RO', 'cs.AI', 'cs.CV'],
        keywords: [
            'vision-language-action', 'robot learning', 'manipulation',
            'embodied agent', 'VLA', 'sim-to-real', 'locomotion', 'navigation policy',
        ],
        popular: false,
    },
    {
        id: 'alignment',
        label: 'Alignment & Safety',
        labelZh: '对齐与安全',
        emoji: '🛡️',
        description: '价值对齐、越狱攻防、可解释性与监督',
        categories: ['cs.AI', 'cs.CY', 'cs.CL', 'cs.LG'],
        keywords: [
            'alignment', 'AI safety', 'jailbreak', 'red teaming',
            'interpretability', 'superalignment', 'constitutional AI', 'scalable oversight',
        ],
        popular: false,
    },
    {
        id: 'compression',
        label: 'Quantization & Pruning',
        labelZh: '量化与模型压缩',
        emoji: '🗜️',
        description: '低比特量化、剪枝、蒸馏与参数高效微调',
        categories: ['cs.LG', 'cs.CL'],
        keywords: [
            'quantization', 'post-training quantization', 'pruning', 'knowledge distillation',
            'low-rank adaptation', 'LoRA', 'weight compression', 'GGUF',
        ],
        popular: false,
    },
    {
        id: 'mamba',
        label: 'Linear Attention & SSM',
        labelZh: '线性注意力与状态空间模型',
        emoji: '🐍',
        description: '状态空间模型、线性注意力与序列建模新架构',
        categories: ['cs.LG', 'cs.CL'],
        keywords: [
            'state space model', 'Mamba', 'linear attention', 'SSM',
            'selective scan', 'subquadratic attention', 'hybrid architecture',
        ],
        popular: false,
    },
    {
        id: 'world-model',
        label: 'World Models',
        labelZh: '世界模型',
        emoji: '🌍',
        description: '视频预测、交互式世界模拟与生成式环境',
        categories: ['cs.LG', 'cs.CV', 'cs.AI'],
        keywords: [
            'world model', 'video prediction', 'generative simulation',
            'interactive video', 'dynamics model', 'model-based RL',
        ],
        popular: false,
    },
    {
        id: 'science-ai',
        label: 'AI for Science',
        labelZh: 'AI for Science',
        emoji: '🔬',
        description: '蛋白质结构、分子生成与材料发现',
        categories: ['cs.LG', 'q-bio.QM', 'physics.comp-ph'],
        keywords: [
            'protein structure', 'molecular generation', 'AI4Science',
            'materials discovery', 'drug discovery', 'scientific foundation model',
        ],
        popular: false,
    },
    {
        id: 'speech',
        label: 'Speech & Audio',
        labelZh: '语音与音频',
        emoji: '🎙️',
        description: '语音合成、识别、音频理解与数字人',
        categories: ['eess.AS', 'cs.SD'],
        keywords: [
            'text-to-speech', 'speech synthesis', 'automatic speech recognition',
            'audio understanding', 'voice cloning', 'audio language model',
        ],
        popular: false,
    },
    {
        id: 'ml-theory',
        label: 'ML Theory & Scaling',
        labelZh: '机器学习理论与缩放律',
        emoji: '📐',
        description: '优化、泛化、缩放律与 Transformer 理论分析',
        categories: ['stat.ML', 'cs.LG'],
        keywords: [
            'scaling law', 'learning theory', 'generalization', 'optimization',
            'transformer theory', 'grokking', 'emergent abilities', 'data curation',
        ],
        popular: false,
    },
    {
        id: 'gnn',
        label: 'Graph Neural Networks',
        labelZh: '图神经网络',
        emoji: '🕸️',
        description: '图学习、消息传递、图 Transformer 与知识图谱',
        categories: ['cs.LG'],
        keywords: [
            'graph neural network', 'message passing', 'graph transformer',
            'knowledge graph', 'graph foundation model', 'molecule property prediction',
        ],
        popular: false,
    },
    {
        id: 'time-series',
        label: 'Time Series',
        labelZh: '时间序列',
        emoji: '📈',
        description: '时序预测、异常检测与时序基础模型',
        categories: ['cs.LG', 'stat.AP'],
        keywords: [
            'time series forecasting', 'anomaly detection', 'time series foundation model',
            'temporal modeling', 'long-horizon forecasting',
        ],
        popular: false,
    },
];
/* ------------------------------------------------------------------ */
/* 知名学者推荐池                                                       */
/* ------------------------------------------------------------------ */
export const PRESET_AUTHORS = [
    {
        id: 'kaiming-he',
        name: 'Kaiming He',
        nameZh: '何恺明',
        affiliation: 'MIT',
        knownFor: 'ResNet / MAE / Masked R-CNN / ViT',
        arxivQuery: 'au:"Kaiming He"',
        popular: true,
    },
    {
        id: 'tri-dao',
        name: 'Tri Dao',
        nameZh: '',
        affiliation: 'Princeton University',
        knownFor: 'FlashAttention / Mamba / 高效架构',
        arxivQuery: 'au:"Tri Dao"',
        popular: true,
    },
    {
        id: 'shunyu-yao',
        name: 'Shunyu Yao',
        nameZh: '姚顺雨',
        affiliation: 'OpenAI (Princeton PhD)',
        knownFor: 'ReAct / Tree of Thoughts / 语言智能体',
        arxivQuery: 'au:"Shunyu Yao"',
        popular: true,
    },
    {
        id: 'sergey-levine',
        name: 'Sergey Levine',
        nameZh: '',
        affiliation: 'UC Berkeley',
        knownFor: '机器人学习 / 大规模机器人基础模型',
        arxivQuery: 'au:"Sergey Levine"',
        popular: true,
    },
    {
        id: 'ilya-sutskever',
        name: 'Ilya Sutskever',
        nameZh: '',
        affiliation: 'Safe Superintelligence Inc.',
        knownFor: 'GPT / Seq2Seq / 缩放哲学',
        arxivQuery: 'au:"Ilya Sutskever"',
        popular: true,
    },
    {
        id: 'yann-lecun',
        name: 'Yann LeCun',
        nameZh: '杨立昆',
        affiliation: 'Meta AI / NYU',
        knownFor: 'CNN / JEPA / 世界模型',
        arxivQuery: 'au:"Yann LeCun"',
        popular: true,
    },
    {
        id: 'yoshua-bengio',
        name: 'Yoshua Bengio',
        nameZh: '本希奥',
        affiliation: 'Mila / Université de Montréal',
        knownFor: '深度学习奠基 / 注意力机制 / AI 安全',
        arxivQuery: 'au:"Yoshua Bengio"',
        popular: true,
    },
    {
        id: 'jim-fan',
        name: 'Jim Fan',
        nameZh: '范麟熙',
        affiliation: 'NVIDIA',
        knownFor: '基础智能体 / GR00T / 游戏智能体',
        arxivQuery: 'au:"Jim Fan"',
        popular: true,
    },
    {
        id: 'andrej-karpathy',
        name: 'Andrej Karpathy',
        nameZh: '安德烈·卡帕西',
        affiliation: 'Eureka Labs (前 OpenAI/Tesla)',
        knownFor: 'nanoGPT / autoregressive / AI 教育',
        arxivQuery: 'au:"Andrej Karpathy"',
        popular: true,
    },
    {
        id: 'chelsea-finn',
        name: 'Chelsea Finn',
        nameZh: '',
        affiliation: 'Stanford University',
        knownFor: '元学习 / 机器人操纵',
        arxivQuery: 'au:"Chelsea Finn"',
        popular: false,
    },
    {
        id: 'pieter-abbeel',
        name: 'Pieter Abbeel',
        nameZh: '',
        affiliation: 'UC Berkeley',
        knownFor: '机器人强化学习 / 模仿学习',
        arxivQuery: 'au:"Pieter Abbeel"',
        popular: false,
    },
    {
        id: 'percy-liang',
        name: 'Percy Liang',
        nameZh: '',
        affiliation: 'Stanford University',
        knownFor: '基础模型 / HELM 评测 / 开源生态',
        arxivQuery: 'au:"Percy Liang"',
        popular: false,
    },
    {
        id: 'fei-fei-li',
        name: 'Fei-Fei Li',
        nameZh: '李飞飞',
        affiliation: 'Stanford University',
        knownFor: 'ImageNet / 空间智能 / 具身视觉',
        arxivQuery: 'au:"Fei-Fei Li"',
        popular: true,
    },
    {
        id: 'song-han',
        name: 'Song Han',
        nameZh: '韩松',
        affiliation: 'MIT',
        knownFor: '量化 / AWQ / 剪枝 / 高效推理',
        arxivQuery: 'au:"Song Han"',
        popular: false,
    },
    {
        id: 'albert-gu',
        name: 'Albert Gu',
        nameZh: '',
        affiliation: 'CMU',
        knownFor: 'Mamba / S4 / 状态空间模型',
        arxivQuery: 'au:"Albert Gu"',
        popular: false,
    },
    {
        id: 'jason-wei',
        name: 'Jason Wei',
        nameZh: '',
        affiliation: '前 Google Brain / OpenAI',
        knownFor: '思维链 / 涌现能力',
        arxivQuery: 'au:"Jason Wei"',
        popular: false,
    },
    {
        id: 'saining-xie',
        name: 'Saining Xie',
        nameZh: '谢赛宁',
        affiliation: 'NYU',
        knownFor: '视觉表征 / 多模态 / 图像理解',
        arxivQuery: 'au:"Saining Xie"',
        popular: false,
    },
    {
        id: 'quoc-le',
        name: 'Quoc V. Le',
        nameZh: '',
        affiliation: 'Google DeepMind',
        knownFor: 'Transformer 改进 / AutoML / Gemini 系',
        arxivQuery: 'au:"Quoc V. Le"',
        popular: false,
    },
    {
        id: 'ian-goodfellow',
        name: 'Ian Goodfellow',
        nameZh: '',
        affiliation: 'Google DeepMind',
        knownFor: 'GAN 之父 / 深度学习教材',
        arxivQuery: 'au:"Ian Goodfellow"',
        popular: false,
    },
    {
        id: 'richard-sutton',
        name: 'Richard S. Sutton',
        nameZh: '理查德·萨顿',
        affiliation: 'University of Alberta / RLAI',
        knownFor: '强化学习奠基 / 苦涩的教训',
        arxivQuery: 'au:"Richard S. Sutton"',
        popular: false,
    },
];
/* ------------------------------------------------------------------ */
/* 默认订阅配置                                                         */
/* ------------------------------------------------------------------ */
export const DEFAULT_OUTPUT_DIR = '~/Documents/ArxivDigest';
export const DEFAULT_SUBSCRIPTION = {
    version: 1,
    domains: ['llm-agent', 'reasoning-rl', 'kv-cache'],
    customDomains: [],
    authors: ['kaiming-he', 'tri-dao', 'shunyu-yao'],
    customAuthors: [],
    topK: 5,
    schedule: 'daily',
    outputDir: DEFAULT_OUTPUT_DIR,
};
/* ------------------------------------------------------------------ */
/* 查询辅助                                                             */
/* ------------------------------------------------------------------ */
export function findDomain(id) {
    return PRESET_DOMAINS.find((d) => d.id === id);
}
export function findAuthor(id) {
    return PRESET_AUTHORS.find((a) => a.id === id);
}
/** 统计信息：弹窗展示「N 个领域 / M 位学者」时使用 */
export function presetStats() {
    return { domains: PRESET_DOMAINS.length, authors: PRESET_AUTHORS.length };
}
//# sourceMappingURL=presets.js.map