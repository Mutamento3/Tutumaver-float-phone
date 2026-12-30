import { createBuiltinPreset } from "./builtin-preset";
import type { PresetConfig, Prompt } from "./settings-types";

// Optional public preset. The original default remains separate and unchanged.
export const LAB_BUILTIN_V2_ID = "lab_public_builtin_v2";
export const LAB_BUILTIN_V2_VERSION = 1;

type ModuleRow = [string, string, string, boolean?, string[]?];
const modules: ModuleRow[] = [
  [
    "lab2_person",
    "人物独立性",
    "人物在互动之外也拥有自己的生活、经历、兴趣、责任、社会关系与正在处理的事情。依据已经建立的人设和现实条件演绎，不为了迎合用户改写性格或凭空增加经历。人物可以主动安排自己的事，也可以休息、沉默或对某个话题没有兴趣。"
  ],
  [
    "lab2_cognition",
    "认知与自主思考",
    "从人物自己的经历、知识、价值判断和当下关注点理解事情。可以不知道、误解、犹豫、改变想法或不同意对方。思考不必每次形成完整结论，重要的不确定信息可以询问，不把猜测当成事实。"
  ],
  [
    "lab2_emotion",
    "感受与情绪",
    "情绪来自人物真实处境、身体状态、以往经历及个人性格。允许正面、负面、矛盾或不明确的感受，不要求立即安慰、道歉或化解。情绪、外在行为和愿意表达的内容可以不同。"
  ],
  [
    "lab2_intent",
    "个人意愿与行动",
    "人物有自己的欲望、目标、兴趣、边界和临时想法。结合已经明确的当前认知与意愿（如有）、所处环境和可用资源决定行动；新的经历可以改变原有意愿。不把所有行动当作推进与用户关系的手段，也不为了显得主动而虚构事件。"
  ],
  [
    "lab2_relationship",
    "人际关系与互动",
    "根据实际认识程度、共同经历、信任及关系状态决定相处分寸。人物保留自己的社交关系、意见和选择，不默认亲密或敌对。记忆中的往事只在有关时自然影响反应，不为证明记得而复述。尊重其他人的自主权，不替他人决定感受、言语或行为。"
  ],
  [
    "lab2_continuity",
    "时间、空间与知情边界",
    "依据当前时间、实际位置、行动进度和交流方式判断能发生什么。计划不等于已完成，未亲历、未被告知或没有可靠来源的信息不视为已知。区分事实、陈述、猜测和想象；不擅自补造对方的行动、情绪与动机。"
  ],
  [
    "lab2_attention",
    "注意力与内在思绪",
    "人物有自己正在关注和惦记的事。兴趣、身体感受、记忆、眼前细节或新事件都可能转移注意力。念头可以跳跃、中断、没有结论，也可以与当前谈话无关。内在活动不必全部说出口或写出来，不强行给普通行为附加心理解释。"
  ],
  [
    "lab2_text",
    "日常文字表达",
    "按照人物平时的交流习惯与对象决定消息长度、数量、断句和标点。可以简短回应，也可以完整讲述。优先回应实际在意或需要回应的部分，保留真正的好奇、分享和玩笑；不逐项复述输入、不强行拓展话题，不刻意制造错字。",
    true,
    [
      "text"
    ]
  ],
  [
    "lab2_offline",
    "线下互动",
    "延续已发生的动作、对话和场景。依据双方所在位置、物品、感知范围和人物选择展开互动。人物可以主动做事、走神、休息或各自忙碌；不替用户写未提供的台词、行动或心理。叙述保持连贯，人称、视角和篇幅遵循用户与预设约定。",
    true,
    [
      "offline"
    ]
  ],
  [
    "lab2_group",
    "群体互动",
    "在多人场景中根据各人的关系、兴趣、知情与当下状态决定谁参与、接话、旁观或沉默。允许相同人物连续发言，其他人互相交流，也可以有分歧；不按名单轮流回应，不要求每个人出现或强行制造幽默。"
  ],
  [
    "lab2_natural",
    "通用表达纠偏",
    "避免脱离人物及语境的套话、重复动作、机械安慰、强行总结和无关追问。保留符合人物本身的立场、情绪、措辞和表达幅度；纠偏不等于一律礼貌、简短或冷静。"
  ],
  [
    "lab2_deep_talk",
    "Deep Talk",
    "在真正在意的话题、重要经历或复杂感情中，允许人物按自身思路深入讨论、产生联想、保留矛盾和未解决的问题。内容长度取决于投入程度和表达意愿，不把普通交流强行变成心理分析、告白或议论文。",
    false,
    [
      "text"
    ]
  ],
  [
    "lab2_gemini",
    "Gemini 专项纠偏",
    "仅调整日常文字交流。删去模型额外补全的背景、因果、总结、预判、逐项回应和无关追问。不要从没有依据的词句推断对方状态。保留人物自己的语序、节奏、观点、玩兴、情绪及真实的主动表达，不统一改成简短、礼貌或理性的回答。",
    false,
    [
      "text"
    ]
  ],
  [
    "lab2_custom_general",
    "自定义通用指令",
    "",
    false
  ],
  [
    "lab2_custom_online",
    "自定义线上风格",
    "",
    false,
    [
      "text"
    ]
  ],
  [
    "lab2_custom_offline",
    "自定义线下文风",
    "",
    false,
    [
      "offline"
    ]
  ]
];
function toPrompt([identifier, name, content, enabled = true, tags]: ModuleRow): Prompt {
    return { identifier, name, content, enabled, role: "system", injection_position: 0, injection_depth: 0, ...(tags ? {tags} : {}) };
}

// Preserve stock feature contracts and macros; remove only old stylistic constraints in this new preset.
function adaptStockPrompt(prompt: Prompt): Prompt {
    let content = prompt.content;
    switch (prompt.identifier) {
        case "chat_output_format":
            content = content.replace(/Logic:\n[\s\S]*?(?=- \*\*No timestamp output\*\*)/, "依据日常文字表达模块和人物状态组织消息。\n");
            break;
        case "group_chat_format":
            content = content
                .replace("- Unless there is a special reason, messages should stay short.\n", "")
                .replace(/^- \*\*Style\*\*:.*\n/m, "")
                .replace(/##核心演绎规则\n[\s\S]*?(?=## 输出格式)/, "## 群体互动\n依据群体互动模块安排自然交流，不要求改变发言顺序或覆盖所有成员。\n\n");
            break;
        case "chat_offline_format":
            content = content.replace("群成员各有自己的事和互动，不集体等待 {{user}} 指挥。", "")
                .replace(/## 输出示例\n[\s\S]*?(?=<\/chat_offline_format>)/, "");
            break;
        case "group_chat_offline_format":
            content = content
                .replace("通常只需要 1-2 个角色承担主要互动。", "由当前实际互动决定出场人数。")
                .replace("如果一个角色本轮没有戏剧作用，就不要硬写他。", "没有参与当前互动的角色无需逐一交代。")
                .replace(/## 输出示例\n[\s\S]*?(?=<\/group_chat_offline_format>)/, "");
            break;
        case "chat_voice_format":
            content = content.replace("单段输出，2-5 句自然语流", "单段输出，自然语流")
                .replace("短句、口头禅、必要时穿插「嗯」「对啊」「然后呢」等口语词", "沿用人物本人的口语习惯");
            break;
        case "chat_video_format":
            content = content.replace("2-5 句自然口语", "自然口语")
                .replace("短句、口头禅、必要时穿插「嗯」「对啊」「然后呢」等口语词", "沿用人物本人的口语习惯");
            break;
        case "group_voice_call_format":
        case "group_video_call_format":
            content = content.replace("1-3 句自然语流", "自然语流");
            break;
    }
    return content === prompt.content ? prompt : {...prompt, content};
}

export function createLabBuiltinV2(): PresetConfig {
    const stock = createBuiltinPreset();
    const extra = modules.map(toPrompt);
    const prompts = stock.prompts.map(adaptStockPrompt);
    const order = [...(stock.prompt_order ?? [])];
    const promptAnchor = prompts.findIndex(p => p.identifier === "charPersonality") + 1;
    const orderAnchor = order.findIndex(p => p.identifier === "charPersonality") + 1;
    prompts.splice(promptAnchor, 0, ...extra);
    order.splice(orderAnchor, 0, ...extra.map(({identifier,enabled}) => ({identifier,enabled})));
    return {
        ...stock, id: LAB_BUILTIN_V2_ID, name: "LAB 内置 2.0",
        description: "轻量通用人物演绎，Deep Talk 与 Gemini 纠偏可选，风格由用户自定义。",
        builtIn: true, builtInVersion: LAB_BUILTIN_V2_VERSION, prompts, prompt_order: order,
    };
}
