// Static import 없음 — 동적 import + window 폴백

const EXT = "한마디";
const OLD_EXT = "해줘"; // ★ 예전 확장 이름 — 설정 마이그레이션용
const NONE_GENRE = "none";
const DEFAULT_GENRES = [NONE_GENRE, "로맨스코메디", "코메디", "일상", "공포", "슬픔"];

const ICON_COLORS = {
    inherit:      "",
    rainbow:      "background:linear-gradient(135deg,#FF6B6B,#FFD93D,#6BCB77,#4D96FF);-webkit-background-clip:text;-webkit-text-fill-color:transparent;",
    "pink-purple":"background:linear-gradient(135deg,#f472b6,#a78bfa);-webkit-background-clip:text;-webkit-text-fill-color:transparent;",
    coral:        "background:linear-gradient(135deg,#FF6B6B,#ff8e53);-webkit-background-clip:text;-webkit-text-fill-color:transparent;",
    "mint-blue":  "background:linear-gradient(135deg,#34d399,#3b82f6);-webkit-background-clip:text;-webkit-text-fill-color:transparent;",
    blue:         "color:#4D96FF;",
    red:          "color:#e74c3c;",
    black:        "color:#222;",
    navy:         "color:#1e3a5f;",
    gray:         "color:#888;",
};
const EMOJI_MAP = { "e-pencil":"✏️","e-memo":"📝","e-pen":"🖊️","e-brush":"🖌️","e-writing":"✍️","e-speech":"💬","e-palette":"🎨","e-gear":"⚙️","e-sparkles":"✨","e-wrench":"🔧","e-magic":"🪄","e-crystal":"🔮" };
function isEmojiIcon(k) { return k.startsWith("e-"); }
function renderIconHtml(iconKey, colorKey) {
    if (isEmojiIcon(iconKey)) return EMOJI_MAP[iconKey] || "?";
    const style = ICON_COLORS[colorKey] || "";
    return `<i class="fa-solid ${iconKey}" style="${style}"></i>`;
}

let stGenerateRaw = null;
let stIsGenerating = null;
let stConnectionRequest = null;
let stSave      = null;
let stGetCtx    = null;
let stSettings  = null;
let stPowerUser = null;

// ─────────────────────────────────────────────────────────────────────────────
//  Settings
// ─────────────────────────────────────────────────────────────────────────────

const DEFAULT_TONE = { formality: 50, playfulness: 50 };

function getSettings() {
    if (!stSettings) return {
        genres: [...DEFAULT_GENRES], selectedGenre: 0, writingMode: "both", maxTokens: 500,
        toneFormality: DEFAULT_TONE.formality, tonePlayfulness: DEFAULT_TONE.playfulness,
        outputLang: "ko", presets: [], translateMaxTokens: 1000, person: "1st", person3rdName: "",
        lengthMode: "normal", autoTranslateInst: false, defaultEmotions: [], tense: "present", lastPresetId: null,
        profileId: "", profileName: "", multiCount: 1, lastInstruction: "",
        bgMessageCount: 8, autoSaveInstruction: true, quickMode: false, quickAutoSend: false,
    };
    // ★ 확장 이름이 "해줘" → "한마디"로 바뀌면서, 예전 설정(프리셋 등)을 한 번만 그대로 옮겨옴
    if (!stSettings[EXT] && stSettings[OLD_EXT]) {
        stSettings[EXT] = JSON.parse(JSON.stringify(stSettings[OLD_EXT]));
        console.log("[한마디] 이전 '해줘' 설정을 그대로 이어받았습니다.");
    }
    if (!stSettings[EXT]) stSettings[EXT] = {};
    const s = stSettings[EXT];
    if (!Array.isArray(s.genres) || !s.genres.length) s.genres = [...DEFAULT_GENRES];
    // none을 맨 위로 옮기되 기존에 선택한 장르는 그대로 유지한다.
    const noneIndex = s.genres.indexOf(NONE_GENRE);
    if (noneIndex !== 0) {
        const selectedGenre = s.genres[s.selectedGenre ?? 0];
        if (noneIndex > 0) s.genres.splice(noneIndex, 1);
        s.genres.unshift(NONE_GENRE);
        s.selectedGenre = Math.max(0, s.genres.indexOf(selectedGenre));
    }
    if (s.selectedGenre == null || s.selectedGenre >= s.genres.length) s.selectedGenre = 0;
    if (!s.writingMode) s.writingMode = "both";
    if (s.maxTokens == null) s.maxTokens = 500;
    if (s.toneFormality == null)   s.toneFormality = DEFAULT_TONE.formality;
    if (s.tonePlayfulness == null) s.tonePlayfulness = DEFAULT_TONE.playfulness;
    if (s.outputLang !== "ko" && s.outputLang !== "en") s.outputLang = "ko";
    if (!Array.isArray(s.presets)) s.presets = [];
    if (s.translateMaxTokens == null) s.translateMaxTokens = 1000;
    if (s.person !== "1st" && s.person !== "3rd") s.person = "1st";
    if (s.person3rdName == null) s.person3rdName = "";
    if (!(["short","normal","long"].includes(s.lengthMode) || /^custom:\d+$/.test(s.lengthMode))) s.lengthMode = "normal";
    if (s.customCharLimit == null) s.customCharLimit = 50;
    if (s.autoTranslateInst == null) s.autoTranslateInst = false;
    if (!Array.isArray(s.defaultEmotions)) s.defaultEmotions = [];
    if (!["past","present","future"].includes(s.tense)) s.tense = "present";
    if (s.lastPresetId === undefined) s.lastPresetId = null;
    if (s.lastInstruction == null) s.lastInstruction = "";
    const bgMessageCount = parseInt(s.bgMessageCount, 10);
    s.bgMessageCount = Number.isFinite(bgMessageCount) ? Math.max(1, Math.min(100, bgMessageCount)) : 8;
    if (typeof s.autoSaveInstruction !== "boolean") s.autoSaveInstruction = true;
    if (s.lastUserMessage == null) s.lastUserMessage = "";
    if (s.quickMode !== true) s.quickMode = false;
    if (s.quickAutoSend !== true) s.quickAutoSend = false;
    if (s.penIcon == null) s.penIcon = "fa-pen-nib";
    if (s.penColor == null) s.penColor = "rainbow";
    if (s.settingsIcon == null) s.settingsIcon = "fa-palette";
    if (s.settingsColor == null) s.settingsColor = "rainbow";
    if (s.multiCount !== 3) s.multiCount = 1;
    if (s.profileId == null) s.profileId = "";
    // profileName은 구버전 설정(이름 저장 방식)을 profileId로 옮기기 위한 마이그레이션용
    if (s.profileName == null) s.profileName = "";
    return s;
}

function saveSettings() { if (typeof stSave === "function") stSave(); }

// ─────────────────────────────────────────────────────────────────────────────
//  Theme
// ─────────────────────────────────────────────────────────────────────────────

function isLight() {
    try {
        const m = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g);
        if (!m || m.length < 3) return false;
        return (0.299 * +m[0] + 0.587 * +m[1] + 0.114 * +m[2]) / 255 > 0.55;
    } catch { return false; }
}
function tc() { return isLight() ? "dp-light" : "dp-dark"; }
function syncTheme() {
    const p = document.getElementById("dp-panel");
    if (!p) return;
    p.classList.toggle("dp-light", isLight());
    p.classList.toggle("dp-dark", !isLight());
}

// ─────────────────────────────────────────────────────────────────────────────
//  Context
// ─────────────────────────────────────────────────────────────────────────────

function getCtx() {
    if (typeof stGetCtx === "function") return stGetCtx();
    // 최신 ST 표준 API
    if (typeof window.SillyTavern?.getContext === "function") return window.SillyTavern.getContext();
    if (typeof window.getContext === "function") return window.getContext();
    console.warn("[한마디] ⚠️ getContext를 찾을 수 없음 — 채팅 히스토리/페르소나가 프롬프트에 포함되지 않습니다!");
    return {};
}

function getRecentMsgs(n = 10) {
    return (getCtx().chat || []).filter(m => !m.is_system).slice(-n);
}

// 캐릭터의 가장 최근 메시지 원문 (직전 상황을 놓치지 않도록 프롬프트에 직접 인용)
function getLastTurns(n = 3) {
    const ctx = getCtx();
    const user = ctx.name1 || "사용자";
    const char = ctx.name2 || "캐릭터";
    const chat = (ctx.chat || []).filter(m => !m.is_system && m.mes?.trim());
    const sliced = chat.slice(-n);
    return sliced.map((m, i) => {
        const speaker = m.is_user ? user : char;
        const isLast = i === sliced.length - 1;
        // ★ 마지막 메시지(가장 최근 상황)는 자르지 않고 전체 포함 — 이어쓰기의 핵심
        //   이전 턴들만 뒷부분 500자 유지 (앞을 버리고 뒤를 남김)
        const t = m.mes.trim();
        let text;
        if (isLast) {
            text = t;
        } else {
            text = t.length > 500 ? `…(앞부분 생략) ${t.slice(-500)}` : t;
        }
        return `[${speaker}]: ${text}`;
    });
}

// 유저 본인이 실제로 쓴 최근 메시지들 (형식 참고 전용 — 캐릭터의 정보블록 형식이
// 대필에 섞여 들어오는 걸 막기 위해, "유저는 원래 이런 스타일로 쓴다"를 보여줌)
function getUserMessageSamples(n = 3) {
    const ctx = getCtx();
    return (ctx.chat || [])
        .filter(m => !m.is_system && m.is_user && m.mes?.trim())
        .slice(-n)
        .map(m => m.mes.trim().slice(0, 200));
}

function getPersonaDesc() {
    const pu = stPowerUser || window.power_user;
    if (!pu) return "";
    if (pu.persona_description) return pu.persona_description;
    const key = pu.user_avatar;
    if (key && pu.personas?.[key]) {
        const p = pu.personas[key];
        return typeof p === "string" ? p : (p?.description || "");
    }
    return "";
}

// ─────────────────────────────────────────────────────────────────────────────
//  Prompt
// ─────────────────────────────────────────────────────────────────────────────

// 톤 슬라이더(0~100) → 문장 변환
// formality: 0=격식체 ... 100=반말/구어체
// playfulness: 0=진지함 ... 100=가벼움/장난기
function toneLabel(formality, playfulness) {
    const f = Math.max(0, Math.min(100, formality ?? 50));
    const p = Math.max(0, Math.min(100, playfulness ?? 50));
    const fLbl = f <= 20 ? "격식체" : f <= 40 ? "약간 격식체" : f <= 60 ? "중간" : f <= 80 ? "약간 반말/구어체" : "반말/구어체";
    const pLbl = p <= 20 ? "진지함" : p <= 40 ? "약간 진지함" : p <= 60 ? "중간" : p <= 80 ? "약간 장난기" : "장난기";
    return `${fLbl} · ${pLbl}`;
}

function buildToneSentence(formality, playfulness) {
    const f = Math.max(0, Math.min(100, formality ?? 50));
    const p = Math.max(0, Math.min(100, playfulness ?? 50));

    let fSentence;
    if (f <= 20) fSentence = "in a polite, formal register (formal/honorific speech in Korean)";
    else if (f <= 40) fSentence = "in a mostly polite register";
    else if (f <= 60) fSentence = "in a natural mix of polite and casual speech";
    else if (f <= 80) fSentence = "in mostly casual, colloquial speech";
    else fSentence = "in fully casual, informal colloquial speech with no formality";

    let pSentence;
    if (p <= 20) pSentence = "with a serious, weighty mood";
    else if (p <= 40) pSentence = "keeping a calm, serious tone";
    else if (p <= 60) pSentence = "with a neutral tone";
    else if (p <= 80) pSentence = "with a light touch of humor and playfulness";
    else pSentence = "with a playful, lighthearted mood, actively using humor";

    return `Write ${fSentence}, ${pSentence}.`;
}

// ─────────────────────────────────────────────────────────────────────────────
//  장르별 톤 슬라이더 자동 추천
// ─────────────────────────────────────────────────────────────────────────────

// 기본 5개 장르 추천값 (formality: 0=격식체~100=반말, playfulness: 0=진지함~100=장난기)
const GENRE_TONE_HINTS = {
    "로맨스코메디": { formality: 70, playfulness: 75 },
    "코메디":       { formality: 75, playfulness: 90 },
    "일상":         { formality: 50, playfulness: 55 },
    "공포":         { formality: 25, playfulness: 10 },
    "슬픔":         { formality: 35, playfulness: 10 },
};

// 커스텀 장르는 이름 속 키워드로 대략 추천 (없으면 중간값 50/50)
const GENRE_KEYWORD_HINTS = [
    { kws: ["로맨스","romance","설렘","연애"],           hint: { formality: 65, playfulness: 65 } },
    { kws: ["코메디","comedy","개그","유머","웃긴"],       hint: { formality: 75, playfulness: 90 } },
    { kws: ["공포","horror","스릴러","thriller","무서운"], hint: { formality: 25, playfulness: 10 } },
    { kws: ["슬픔","sad","비극","tragedy","눈물"],         hint: { formality: 35, playfulness: 10 } },
    { kws: ["액션","action","느와르","noir","전투"],       hint: { formality: 40, playfulness: 20 } },
    { kws: ["일상","daily","슬라이스","slice"],            hint: { formality: 50, playfulness: 55 } },
    { kws: ["판타지","fantasy","모험","adventure"],        hint: { formality: 45, playfulness: 45 } },
];

// "다크"/"dark"가 포함되면 장난기를 낮추는 보정치
const DARK_KEYWORDS = ["다크", "dark"];
const DARK_PLAYFULNESS_REDUCTION = 30;

function applyDarkModifier(genreName, hint) {
    const lower = genreName.toLowerCase();
    const isDark = DARK_KEYWORDS.some(kw => lower.includes(kw));
    if (!isDark) return hint;
    return {
        formality: hint.formality,
        playfulness: Math.max(0, hint.playfulness - DARK_PLAYFULNESS_REDUCTION),
    };
}

function genreToneHint(genreName) {
    if (!genreName) return { formality: 50, playfulness: 50 };
    let hint;
    if (GENRE_TONE_HINTS[genreName]) {
        hint = GENRE_TONE_HINTS[genreName];
    } else {
        const lower = genreName.toLowerCase();
        hint = { formality: 50, playfulness: 50 };
        for (const entry of GENRE_KEYWORD_HINTS) {
            if (entry.kws.some(kw => lower.includes(kw.toLowerCase()))) { hint = entry.hint; break; }
        }
    }
    return applyDarkModifier(genreName, hint);
}

// 길이 모드 → 프롬프트 문장
function lengthSentence(mode) {
    if (mode === "short")
        return "**ABSOLUTE RULE**: You may write a total of 3 sentences maximum, counting narration and dialogue combined. A sentence ends at a period (.), question mark (?), exclamation mark (!), or closing quote (\"). Count each sentence as you write, and stop immediately after the 3rd sentence. A 4th sentence must not exist.";
    if (mode === "long")
        return "Do not limit the length — write generously, with rich and detailed prose.";
    const customMatch = /^custom:(\d+)$/.exec(mode || "");
    if (customMatch) {
        const n = customMatch[1];
        return `**ABSOLUTE RULE**: The total output, including spaces, must be at most ${n} characters. Do not exceed ${n} characters by even one. Keep counting as you write, and stop immediately when you reach ${n} characters, even mid-sentence.`;
    }
    return "**ABSOLUTE RULE**: You may write a total of 10 sentences maximum, counting narration and dialogue combined. Stop immediately after the 10th sentence.";
}

// 지시사항 한→영 자동 번역 (autoTranslateInst 켜져 있을 때)
async function translateInstruction(text, operation) {
    const prompt = `Translate the following instruction into natural English. Output ONLY the translated instruction, no explanation or quotes.\n\n${text}`;
    try {
        const out = await requestStandalone(prompt, 300, operation);
        return out.trim() || text;
    } catch (e) {
        assertGenerationCurrent(operation);
        if (e.name === "AbortError") throw e;
        return text;
    }
}

// 마지막으로 조립된 프롬프트 (패널의 "주입 프롬프트 보기"용)
let lastBuiltPrompt = null;

function buildPrompt(instruction, mode, genre, tone, outputLang, person, person3rdName, lengthMode, tense, userMessage, bgMessageCount = 8) {
    // 대필 요청은 항상 독립 요청으로 보내므로 필요한 캐릭터 설명과 최근 대화를 직접 주입한다.
    const ctx    = getCtx();
    const user   = ctx.name1 || "User";
    const char   = ctx.name2 || "Character";
    const persona = getPersonaDesc();
    const modeLbl = { both:"a mix of narration and dialogue", dialogue:"dialogue only (no narration)", narration:"narration only (no dialogue)" }[mode] || "a mix of narration and dialogue";
    const t      = tone || DEFAULT_TONE;
    const tenseLbl = { past:"past tense", present:"present tense", future:"future tense" }[tense] || "present tense";

    const is3rd = person === "3rd";
    const name3rd = (is3rd && person3rdName?.trim()) ? person3rdName.trim() : null;
    const personLbl = is3rd
        ? (name3rd ? `third person — protagonist name: ${name3rd}` : `third person (no name specified — see [Critical Rules] below)`)
        : "first person (I/me perspective)";

    // 형식 참고용 — 유저 본인이 과거에 실제로 쓴 메시지 스타일 (내용 아님, 형식만)
    const userSamples = getUserMessageSamples(3);

    let p = `# Ghost-writing Task\n`;
    p += `You must now write the next message on behalf of ${user} (the user). Write from ${user}'s perspective, NOT the character's perspective.\n\n`;
    if (genre && genre !== NONE_GENRE) p += `Genre: ${genre}\n`;
    p += `Format: ${modeLbl}\nPerson: ${personLbl}\nTense: ${tenseLbl}\n\n`;
    if (persona) p += `## User Persona\n${persona}\n\n`;
    const charObj = ctx.characters?.[ctx.characterId];
    const charDesc = charObj?.description?.trim();
    if (charDesc) p += `## Counterpart Character (${char}) Description\n${charDesc}\n\n`;
    if (userSamples.length) {
        p += `## Style Reference (messages ${user} actually wrote — reference the FORMAT/STYLE only, not the content)\n`;
        p += userSamples.map((s,i) => `Example ${i+1}: ${s}`).join("\n") + "\n\n";
    }
    if (instruction?.trim()) p += `## Additional Instructions\n${instruction.trim()}\n\n`;
    p += `## Tone\n${buildToneSentence(t.formality, t.playfulness)}\n\n`;
    p += `## Length\n${lengthSentence(lengthMode || "normal")}\n\n`;
    p += `## Tense\nWrite the entire message in ${tenseLbl}.\n\n`;
    p += `## Request\n`;
    p += `Carefully read the recent conversation flow, and ghost-write ${user}'s next message so it naturally follows ${char}'s most recent message and the current situation, using ${modeLbl}.\n`;
    p += `\n[Critical Rules]\n`;
    p += `- Your reply MUST directly continue from the recent conversation. Never ignore the flow or invent a new situation.\n`;
    p += `- Focus on how ${user} would react to what ${char} last said/did.\n`;
    p += `- Do not invent events, characters, or settings that are not in the conversation.\n`;
    if (genre && genre !== NONE_GENRE) p += `- Keep the genre (${genre}) mood, but the content must start from the current conversation context.\n`;
    p += `- [No Format Contamination] Even if ${char}'s recent messages contain info blocks or system tags (weather/date/location/status/stats etc.), that is ${char}'s formatting only. NEVER imitate those info blocks, tags, or bracket formats. Write only a pure conversational message the way ${user} actually writes, as shown in [Style Reference] above.\n`;
    if (is3rd && name3rd) {
        p += `- Write strictly in third person. Refer to the protagonist as '${name3rd}', never 'I'.\n`;
        p += `- Example format: "${name3rd} said, \\"...\\"" / "${name3rd} did ~."\n`;
    } else if (is3rd) {
        p += `- Write strictly in third person.\n`;
        p += `- First, check the [User Persona] above for clues about gender (name, appearance, relationship terms, etc.). If clues exist, consistently use 'he' or 'she' (그/그녀) accordingly.\n`;
        p += `- If there are no clues and you cannot be sure of the gender, do NOT guess 'he' or 'she'. Instead, repeatedly use the name '${user}' like a pronoun (e.g. "${user} did ~. ${user} said ~.").\n`;
    } else {
        p += `- Write strictly in first person (I/me).\n`;
    }
    p += `- Write strictly in ${tenseLbl}.\n`;
    if (persona) p += `- Reflect the persona's personality and speech style faithfully.\n`;
    p += `- Output only the actual message content, with no meta commentary.\n\n`;

    // 유저가 이미 작성한 부분 — 직전 대화 뒤, 마지막 정리 직전에 배치
    const hasUserMsg = userMessage?.trim();

    // ★ 프롬프트 맨 끝은 모델이 가장 주의 깊게 보는 위치라서, "직전 상황 이어쓰기"랑
    //   "분량 제한"을 따로 두 번 강조하면 서로 경쟁하게 됨 → 하나로 합쳐서 한 번만 마무리
    const manualContextCount = Math.max(1, Math.min(100, parseInt(bgMessageCount, 10) || 8));
    const lastTurns = getLastTurns(manualContextCount);
    const lm = lengthMode || "normal";
    const needsStrictLength = lm === "short" || /^custom:\d+$/.test(lm);

    if (lastTurns.length) {
        p += `## Recent Conversation (last ${lastTurns.length} turns — your reply must naturally continue this flow)\n`;
        p += lastTurns.join("\n") + "\n\n";
    }

    // 유저가 이미 작성한 부분 → 직전 대화 뒤, 마지막 정리 직전 = 모델이 가장 직접적으로 이어받는 위치
    if (hasUserMsg) {
        p += `## Text ${user} Already Wrote (continuation starting point)\n`;
        p += `${userMessage.trim()}\n\n`;
        p += `[Core Rule] The text above was already written by ${user} directly.\n`;
        p += `- NEVER repeat or summarize it.\n`;
        p += `- Your output attaches immediately after the last character of the text above.\n`;
        p += `- If it ends mid-sentence, complete that sentence naturally.\n`;
        p += `- If the sentence is complete, start from the next sentence.\n`;
        p += `- Keep the exact same style, register, mood, and voice as the text above. The tone must not suddenly change.\n`;
        p += `- When the text above and your output are combined, it must read as if one person wrote it from start to finish.\n\n`;
    }

    p += `## Final Reminders\n`;
    if (lastTurns.length) {
        p += `The [Recent Conversation] above just happened. Never ignore it or invent a different situation — especially, directly pick up from the last line (${char}'s most recent message) and write ${user}'s reaction to it.\n`;
    }
    if (hasUserMsg) {
        p += `[Continuation] Right above is text ${user} already wrote. The first character of your output must attach naturally right after the last character of that text. Never repeat what was already written, and keep the style and voice consistent so it reads as one seamless piece.\n`;
    }
    if (needsStrictLength) {
        p += `And when writing that reply: ${lengthSentence(lm)}\n`;
        p += `You must satisfy BOTH continuity and the length limit — never sacrifice one for the other.\n`;
    }
    p += `\n`;

    p += outputLang === "en"
        ? `## Output Language\nWrite only in English.`
        : `## Output Language\nWrite only in Korean (한국어). The instructions above are in English, but your entire output must be in Korean.`;

    // ★ 디버그 로그 — 실제로 주입되는 프롬프트 전문을 콘솔에서 확인 가능
    console.groupCollapsed(`[한마디] 📋 대필 전용 프롬프트 (${p.length}자)`);
    console.log(p);
    console.groupEnd();
    lastBuiltPrompt = { text: p, time: new Date() };

    return p;
}

function showPromptViewer(openEvent) {
    openEvent?.preventDefault?.();
    openEvent?.stopPropagation?.();
    rm("dp-prompt-viewer");
    const el = document.createElement("div");
    el.id = "dp-prompt-viewer";
    el.className = "dp-pv-overlay";
    const info = lastBuiltPrompt
        ? `${lastBuiltPrompt.time.toLocaleTimeString()} 생성 · ${lastBuiltPrompt.text.length}자 · 대필 전용 요청`
        : "";
    const body = lastBuiltPrompt
        ? lastBuiltPrompt.text
        : "아직 생성된 프롬프트가 없습니다.\n대필을 한 번 실행하면 여기서 주입된 프롬프트 전문을 확인하실 수 있습니다.";
    el.innerHTML = `
    <div class="dp-pv-modal">
        <div class="dp-pv-header">
            <span class="dp-pv-title">📋 주입 프롬프트 로그</span>
            <button class="dp-pv-close" id="dp-pv-close">✕</button>
        </div>
        ${info ? `<div class="dp-pv-info">${info}</div>` : ""}
        <textarea class="dp-pv-text" readonly>${escHtml(body)}</textarea>
        <div class="dp-pv-footer">
            <button class="dp-pv-copy" id="dp-pv-copy"><i class="fa-solid fa-copy"></i> 복사</button>
        </div>
        <div class="dp-pv-note">※ 한마디는 항상 대필에 필요한 캐릭터 설명·페르소나·최근 메시지만 직접 전송합니다. 전체 채팅·로어북·시스템 프롬프트·프리셋 지침은 추가하지 않습니다.</div>
    </div>`;
    mount(el);
    // ST의 확장 패널 바깥 클릭 감지기로 이벤트가 전달되면 확장 탭까지 닫힐 수 있으므로
    // 프롬프트 뷰어 안에서 발생한 포인터 이벤트는 여기서 차단한다.
    ["pointerdown", "mousedown", "touchstart"].forEach(type => {
        el.addEventListener(type, e => e.stopPropagation());
    });
    el.querySelector("#dp-pv-close").addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        el.remove();
    });
    el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (e.target === el) el.remove();
    });
    el.querySelector("#dp-pv-copy").addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(body);
            el.querySelector("#dp-pv-copy").innerHTML = '<i class="fa-solid fa-check"></i> 복사됨';
        } catch (e) { console.warn("복사 실패:", e); }
    });
}

function escHtml(s) {
    return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

// ─────────────────────────────────────────────────────────────────────────────
//  Generation
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
//  전용 연결 프로필 요청 (현재 활성 프로필은 절대 변경하지 않음)
// ─────────────────────────────────────────────────────────────────────────────

async function requestWithProfile(profileId, prompt, maxTokens, operation) {
    if (!stConnectionRequest || typeof stConnectionRequest.sendRequest !== "function") {
        throw new Error("전용 연결 프로필 요청 기능을 찾을 수 없습니다. SillyTavern 1.18 이상인지 확인해 주세요.");
    }
    const result = await stConnectionRequest.sendRequest(
        profileId,
        prompt,
        maxTokens ?? undefined,
        { stream: false, extractData: true, includePreset: false, includeInstruct: false, signal: operation?.controller?.signal },
    );
    const text = typeof result === "string" ? result : result?.content;
    if (typeof text !== "string") throw new Error("전용 연결 프로필이 빈 응답을 반환했습니다.");
    return text;
}

// 전체 ST 컨텍스트를 붙이지 않는 독립 요청. 전용 프로필이 있으면 그 프로필을 사용하고,
// 없으면 현재 연결의 generateRaw를 사용한다.
async function requestStandalone(prompt, maxTokens, operation) {
    assertGenerationCurrent(operation);
    const s = getSettings();
    let result;
    if (s.profileId) {
        result = await requestWithProfile(s.profileId, prompt, maxTokens, operation);
    } else {
        if (typeof stGenerateRaw !== "function") {
            throw new Error("독립 생성 API(generateRaw)를 찾을 수 없습니다. SillyTavern 1.18 이상인지 확인해 주세요.");
        }
        // 지원하는 ST의 객체 인자 API를 한 번만 호출한다. 통신/인증 오류는 재전송하지 않는다.
        result = await stGenerateRaw({ prompt, responseLength: maxTokens });
    }
    assertGenerationCurrent(operation);
    if (typeof result !== "string") throw new Error("대필 API가 올바른 텍스트 응답을 반환하지 않았습니다.");
    return result;
}

async function generate(instruction, mode, genre, tone, outputLang, person, person3rdName, lengthMode, tense, onTranslated, userMessage, operation = captureGeneration()) {
    assertGenerationCurrent(operation);
    const s = getSettings();
    const maxTok = s.maxTokens > 0 ? s.maxTokens : null;
    // 지시사항 자동 번역 (켜져 있고 내용이 한국어인 경우)
    let finalInst = instruction;
    if (s.autoTranslateInst && instruction?.trim()) {
        finalInst = await translateInstruction(instruction.trim(), operation);
    }
    assertGenerationCurrent(operation);
    // 번역 단계 끝났음을 알려서 로딩 문구를 "AI 대필 중…"으로 바꿀 수 있게 함
    if (typeof onTranslated === "function") onTranslated();
    const prompt = buildPrompt(finalInst, mode, genre, tone, outputLang, person, person3rdName, lengthMode || s.lengthMode, tense || s.tense, userMessage, s.bgMessageCount);
    return await requestStandalone(prompt, maxTok, operation);
}

// ─────────────────────────────────────────────────────────────────────────────
//  Translation
//  참고: ST에 Cat-translator 등 전용 번역 확장을 쓰고 있다면 여기에 연동 지점을
//  추가할 수 있음. 대필과 마찬가지로 전체 ST 컨텍스트가 붙지 않는 독립 요청을 사용.
// ─────────────────────────────────────────────────────────────────────────────

async function translateText(text, targetLangLabel, maxTokens, operation = captureGeneration()) {
    const prompt = `다음 텍스트를 자연스러운 ${targetLangLabel}로 번역하세요. 설명이나 추가 코멘트 없이 번역 결과만 출력하세요.\n\n---\n${text}\n---`;
    const budget = !maxTokens || maxTokens <= 0 ? null : maxTokens;
    const out = await requestStandalone(prompt, budget, operation);
    return out.trim();
}

// ─────────────────────────────────────────────────────────────────────────────
//  Pending Draft Cache + Generation History
// ─────────────────────────────────────────────────────────────────────────────

const DRAFT_CACHE_KEY = "hanmadi:pending-drafts:v1";
const CHAT_METADATA_DRAFT_KEY = "hanmadi_pending_draft_v1";
const MAX_CACHED_CHATS = 20;

let sessionHistory = [];
let generationToken = 0; // 취소 감지용 — 취소 누르면 증가시켜서 진행 중이던 결과를 무시함
let activeGeneration = null;
let historyIndex = -1;
let sessionHistoryChatKey = null;
let pendingDraftMemory = null;

function captureGeneration() {
    return {
        token: generationToken,
        chatKey: getDraftChatKey(),
        inputSnapshot: document.getElementById("send_textarea")?.value || "",
    };
}

function isGenerationCurrent(operation) {
    return !operation || (operation.token === generationToken
        && operation.chatKey === getDraftChatKey()
        && !operation.controller?.signal.aborted);
}

function assertGenerationCurrent(operation) {
    if (isGenerationCurrent(operation)) return;
    const error = new Error("취소되었거나 채팅이 변경된 대필입니다.");
    error.name = "AbortError";
    throw error;
}

function cancelGeneration() {
    generationToken++;
    activeGeneration?.controller.abort();
    activeGeneration = null;
    hideLoading();
    hideQuickToast();
}

function beginGeneration() {
    cancelGeneration();
    activeGeneration = { ...captureGeneration(), controller: new AbortController() };
    return activeGeneration;
}

function finishGeneration(operation) {
    if (activeGeneration !== operation) return;
    activeGeneration = null;
    hideLoading();
    hideQuickToast();
}

function handleDraftChatChanged() {
    cancelGeneration();
    ["dp-result", "dp-multi-result", "dp-settings-popup"].forEach(rm);
}

function getDraftChatKey() {
    const ctx = getCtx();
    const chatId = ctx.chatId ?? ctx.chat_id ?? "no-chat";
    const ownerId = ctx.groupId ?? ctx.group_id ?? ctx.characterId ?? window.this_chid ?? ctx.name2 ?? "unknown";
    return `${String(ownerId)}::${String(chatId)}`;
}

function readDraftCacheMap() {
    try {
        const parsed = JSON.parse(localStorage.getItem(DRAFT_CACHE_KEY) || "{}");
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (e) {
        console.warn("[한마디] 대필 캐시 읽기 실패:", e);
        return {};
    }
}

function isValidPendingDraft(cached) {
    if (!cached || !["single", "multi"].includes(cached.type)) return false;
    if (cached.type === "single") return typeof cached.entry?.result === "string";
    return Array.isArray(cached.results) && cached.results.length > 0 && !!cached.baseEntry;
}

function saveDraftToChatMetadata(cached) {
    try {
        const ctx = getCtx();
        if (!ctx.chatMetadata || typeof ctx.chatMetadata !== "object") return;
        ctx.chatMetadata[CHAT_METADATA_DRAFT_KEY] = cached;
        if (typeof ctx.saveMetadata === "function") {
            Promise.resolve(ctx.saveMetadata()).catch(e => console.warn("[한마디] 채팅 대필 캐시 저장 실패:", e));
        }
    } catch (e) {
        console.warn("[한마디] 채팅 대필 캐시 저장 실패:", e);
    }
}

function clearDraftFromChatMetadata() {
    try {
        const ctx = getCtx();
        if (!ctx.chatMetadata || typeof ctx.chatMetadata !== "object") return;
        delete ctx.chatMetadata[CHAT_METADATA_DRAFT_KEY];
        if (typeof ctx.saveMetadata === "function") {
            Promise.resolve(ctx.saveMetadata()).catch(e => console.warn("[한마디] 채팅 대필 캐시 삭제 실패:", e));
        }
    } catch (e) {
        console.warn("[한마디] 채팅 대필 캐시 삭제 실패:", e);
    }
}

function savePendingDraft(payload) {
    try {
        const cached = { ...payload, savedAt: Date.now() };
        const chatKey = getDraftChatKey();

        // 같은 화면에서 결과창만 닫았다 다시 여는 경우를 위한 가장 즉각적인 메모리 캐시
        pendingDraftMemory = { chatKey, cached };

        // 확장 설정에도 마지막 미삽입 대필을 백업해 localStorage/메타데이터를 못 읽는 환경까지 대비
        const settings = getSettings();
        settings.pendingDraftCache = cached;
        settings.pendingDraftChatKey = chatKey;
        settings.pendingDraftCharacter = getCtx().name2 || "";
        saveSettings();

        // ST 공식 채팅 메타데이터에 우선 저장 — 채팅 식별값이 바뀌어도 같은 채팅에서 안정적으로 복원됨
        saveDraftToChatMetadata(cached);

        // 브라우저 캐시는 화면 종료 직후 메타데이터 저장이 늦어지는 경우를 위한 즉시 백업
        const map = readDraftCacheMap();
        map[chatKey] = cached;

        // 오래된 채팅 캐시부터 정리해서 브라우저 저장공간이 계속 커지지 않게 함
        const entries = Object.entries(map).sort((a, b) => (b[1]?.savedAt || 0) - (a[1]?.savedAt || 0));
        const trimmed = Object.fromEntries(entries.slice(0, MAX_CACHED_CHATS));
        localStorage.setItem(DRAFT_CACHE_KEY, JSON.stringify(trimmed));
    } catch (e) {
        console.warn("[한마디] 대필 캐시 저장 실패:", e);
    }
    refreshPendingDraftUi();
}

function loadPendingDraft() {
    const chatKey = getDraftChatKey();
    if (pendingDraftMemory?.chatKey === chatKey && isValidPendingDraft(pendingDraftMemory.cached)) {
        return pendingDraftMemory.cached;
    }

    try {
        const fromMetadata = getCtx().chatMetadata?.[CHAT_METADATA_DRAFT_KEY];
        if (isValidPendingDraft(fromMetadata)) return fromMetadata;
    } catch (e) {
        console.warn("[한마디] 채팅 대필 캐시 읽기 실패:", e);
    }

    const fromBrowser = readDraftCacheMap()[chatKey];
    if (isValidPendingDraft(fromBrowser)) return fromBrowser;

    // 마지막 안전망: 한마디 확장 설정의 백업. 같은 채팅이거나 식별값이 없는 동일 캐릭터일 때만 사용.
    const settings = getSettings();
    const fromSettings = settings.pendingDraftCache;
    const storedKey = settings.pendingDraftChatKey || "";
    const sameCharacter = !!settings.pendingDraftCharacter && settings.pendingDraftCharacter === (getCtx().name2 || "");
    const keyUnavailable = storedKey.includes("::no-chat") || chatKey.includes("::no-chat");
    if (isValidPendingDraft(fromSettings) && (storedKey === chatKey || (sameCharacter && keyUnavailable))) {
        return fromSettings;
    }

    return null;
}

function clearPendingDraft() {
    pendingDraftMemory = null;
    clearDraftFromChatMetadata();
    try {
        const settings = getSettings();
        settings.pendingDraftCache = null;
        settings.pendingDraftChatKey = "";
        settings.pendingDraftCharacter = "";
        saveSettings();
    } catch (e) {
        console.warn("[한마디] 설정 대필 캐시 삭제 실패:", e);
    }
    try {
        const map = readDraftCacheMap();
        delete map[getDraftChatKey()];
        if (Object.keys(map).length) localStorage.setItem(DRAFT_CACHE_KEY, JSON.stringify(map));
        else localStorage.removeItem(DRAFT_CACHE_KEY);
    } catch (e) {
        console.warn("[한마디] 대필 캐시 삭제 실패:", e);
    }
    refreshPendingDraftUi();
}

function restorePendingDraft() {
    const cached = loadPendingDraft();
    if (!cached) return false;

    if (cached.type === "multi") {
        showMultiResult([...cached.results], { ...cached.baseEntry, chatKey: getDraftChatKey() });
    } else {
        sessionHistory = [{ ...cached.entry, chatKey: getDraftChatKey() }];
        historyIndex = 0;
        sessionHistoryChatKey = getDraftChatKey();
        showResult(sessionHistory[0]);
    }
    return true;
}

function refreshPendingDraftUi() {
    const hasDraft = !!loadPendingDraft();
    const row = document.getElementById("dp-sp-draft-row");
    if (row) row.style.display = hasDraft ? "" : "none";
}

function pushHistory(entry) {
    const chatKey = getDraftChatKey();
    if (sessionHistoryChatKey !== chatKey) {
        sessionHistory = [];
        historyIndex = -1;
        sessionHistoryChatKey = chatKey;
    }
    sessionHistory.push(entry);
    historyIndex = sessionHistory.length - 1;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Utilities
// ─────────────────────────────────────────────────────────────────────────────

function esc(s) {
    return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function rm(id) { document.getElementById(id)?.remove(); }

function insertToInput(text, genre, mode, instruction, replace = false) {
    const ta = document.getElementById("send_textarea");
    if (ta) {
        ta.value = replace ? text : (ta.value ? `${ta.value}\n${text}` : text);
        ta.dispatchEvent(new Event("input", { bubbles: true }));
        ta.focus();
    }
}

function insertDraftToInput(text, entry) {
    const ta = document.getElementById("send_textarea");
    if (!ta || (entry.chatKey && entry.chatKey !== getDraftChatKey())) return false;
    const hasUM = !!entry.userMessage?.trim();
    const inputUnchanged = entry.inputSnapshot === undefined || ta.value === entry.inputSnapshot;
    // 생성 중 사용자가 고친 글은 그대로 두고 AI가 쓴 부분만 뒤에 붙인다.
    const replace = hasUM && inputUnchanged;
    const combined = replace ? `${entry.userMessage.trim()}\n${text}` : text;
    insertToInput(combined, entry.genre, entry.mode, entry.instruction, replace);
    return true;
}

// ── 퀵 모드 전용 토스트 ──
function showQuickToast() {
    let toast = document.getElementById("dp-quick-toast");
    if (!toast) {
        toast = document.createElement("div");
        toast.id = "dp-quick-toast";
        toast.className = "dp-quick-toast";
        toast.innerHTML = `
            <span class="dp-qt-text"><i class="fa-solid fa-spinner fa-spin"></i> 대필 중…</span>
            <button class="dp-qt-cancel" id="dp-qt-cancel">취소</button>
        `;
        // 인풋 바 위에 배치
        const sendForm = document.getElementById("send_form") || document.getElementById("leftSendForm");
        if (sendForm) sendForm.style.position = "relative";
        sendForm?.insertAdjacentElement("beforebegin", toast);
    }
    toast.style.display = "flex";
    const cancelBtn = document.getElementById("dp-qt-cancel");
    if (cancelBtn) cancelBtn.onclick = cancelGeneration;
}
function hideQuickToast() {
    const toast = document.getElementById("dp-quick-toast");
    if (toast) toast.style.display = "none";
}

// ★ 모달은 <html>에 붙임 → ST body transform 완전 차단
function mount(el) { document.documentElement.appendChild(el); }

// ─────────────────────────────────────────────────────────────────────────────
//  Modals
// ─────────────────────────────────────────────────────────────────────────────

function showLoading(msg) {
    rm("dp-loading");
    const el = document.createElement("div");
    el.id = "dp-loading"; el.className = "dp-overlay";
    el.innerHTML = `
<div class="dp-modal dp-loading-modal ${tc()}">
    <div class="dp-spinner"></div>
    <p>${esc(msg || "AI 대필 중…")}</p>
    <button id="dp-loading-cancel" class="dp-btn dp-btn-sm">취소</button>
</div>`;
    mount(el);
    el.querySelector("#dp-loading-cancel").addEventListener("click", cancelGeneration);
}
function hideLoading() { rm("dp-loading"); }
function updateLoadingMessage(msg) {
    const p = document.querySelector("#dp-loading .dp-loading-modal p");
    if (p) p.textContent = msg;
}

function showError(msg) {
    rm("dp-error");
    const el = document.createElement("div");
    el.id = "dp-error"; el.className = "dp-overlay";
    el.innerHTML = `
<div class="dp-modal dp-err-modal ${tc()}">
    <div class="dp-modal-header"><span class="dp-modal-title">⚠️ 오류</span><button class="dp-close" id="dp-err-x">✕</button></div>
    <div class="dp-modal-body"><p>${esc(msg || "알 수 없는 오류")}</p></div>
    <div class="dp-action-bar"><button id="dp-err-ok" class="dp-btn dp-btn-primary">확인</button></div>
</div>`;
    mount(el);
    const close = () => el.remove();
    el.querySelector("#dp-err-x").addEventListener("click", close);
    el.querySelector("#dp-err-ok").addEventListener("click", close);
}

// 결과 길이만큼 펼치고, 화면보다 길면 모달 본문에서 스크롤한다.
function resizeResultTextareas(root = document) {
    root.querySelectorAll(".dp-result-modal .dp-result-textarea").forEach(ta => {
        if (!ta.getClientRects().length) return;
        const style = getComputedStyle(ta);
        const borders = (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
        ta.style.height = "0px";
        ta.style.height = `${Math.ceil(ta.scrollHeight + borders)}px`;
    });
}

window.addEventListener("resize", () => resizeResultTextareas());

// entry = { result, instruction, mode, genre, tone, outputLang, person, person3rdName, translation? }
function showResult(entry, onBack) {
    rm("dp-result");
    const { result, instruction, mode, genre, tone, outputLang, person, person3rdName, lengthMode, tense, userMessage } = entry;
    const hasUM = userMessage?.trim();
    const modeKR = { both:"서술+대사", dialogue:"대사만", narration:"서술만" }[mode] || "서술+대사";
    const langKR = outputLang === "en" ? "English" : "한국어";
    const tenseKR = { past:"과거", present:"현재", future:"미래" }[tense] || "현재";
    const idx = sessionHistory.indexOf(entry);
    const hasMulti = sessionHistory.length > 1;

    const el = document.createElement("div");
    el.id = "dp-result"; el.className = "dp-overlay";
    el.innerHTML = `
<div class="dp-modal dp-result-modal ${tc()}">
    <div class="dp-modal-header">
        <span class="dp-modal-title">✍️ 대필 결과</span>
        <button class="dp-close" id="dp-res-x">✕</button>
    </div>
    ${hasMulti ? `
    <div class="dp-history-bar">
        <button id="dp-hist-prev" class="dp-hist-btn"${idx <= 0 ? " disabled" : ""}>◀ 이전</button>
        <span class="dp-hist-count">${idx + 1} / ${sessionHistory.length}</span>
        <button id="dp-hist-next" class="dp-hist-btn"${idx >= sessionHistory.length - 1 ? " disabled" : ""}>다음 ▶</button>
    </div>` : ""}
    <div class="dp-modal-body">
        <div class="dp-tags">
            <span class="dp-tag dp-tag-genre">${esc(genre)}</span>
            <span class="dp-tag dp-tag-mode">${modeKR}</span>
            <span class="dp-tag dp-tag-tone">${esc(toneLabel(tone?.formality, tone?.playfulness))}</span>
            <span class="dp-tag dp-tag-lang">${langKR}</span>
            <span class="dp-tag dp-tag-tense">${tenseKR}형</span>
            <span class="dp-tag dp-tag-count">${result.trim().length}자</span>
        </div>
        ${instruction?.trim() ? `<div class="dp-inst-preview">💬 지시: ${esc(instruction.trim())}</div>` : ""}
        ${entry.inputChanged ? '<div class="dp-inst-preview">입력창 내용이 변경되어 결과를 별도로 표시했습니다. 현재 입력을 확인한 뒤 삽입해 주세요.</div>' : ""}
        ${hasUM ? `<div class="dp-usermsg-section">
            <div class="dp-usermsg-label">📝 내가 쓴 부분</div>
            <div class="dp-usermsg-text">${esc(userMessage.trim())}</div>
        </div>
        <div class="dp-continuation-label">✍️ AI 이어쓰기 ↓</div>` : ""}
        <textarea id="dp-res-text" class="dp-result-textarea" spellcheck="false">${esc(result)}</textarea>
        <div id="dp-translation-box" class="dp-translation-box" style="display:none">
            <div class="dp-translation-label">
                <i class="fa-solid fa-language"></i> 번역
                <button id="dp-translation-insert" class="dp-btn dp-btn-sm dp-translation-insert-btn">
                    <i class="fa-solid fa-paste"></i> 번역본 삽입
                </button>
            </div>
            <textarea id="dp-translation-text" class="dp-result-textarea" spellcheck="false"></textarea>
        </div>
    </div>
    <div class="dp-action-bar">
        <button id="dp-insert" class="dp-btn dp-btn-primary"><i class="fa-solid fa-paste"></i> 인풋에 삽입</button>
        <button id="dp-regen"  class="dp-btn"><i class="fa-solid fa-rotate"></i> 재생성</button>
        <button id="dp-modify-toggle" class="dp-btn"><i class="fa-solid fa-pen"></i> 수정 재생성</button>
        <button id="dp-translate" class="dp-btn"><i class="fa-solid fa-language"></i> 번역</button>
        <button id="dp-new" class="dp-btn"><i class="fa-solid fa-plus"></i> 새 대필</button>
    </div>
    <div id="dp-modify-box" class="dp-modify-box" style="display:none">
        <textarea id="dp-modify-inp" class="dp-textarea" rows="2" placeholder="수정 지시 입력… (예: 더 짧게, 귀엽게, 슬프게)"></textarea>
        <button id="dp-modify-go" class="dp-btn dp-btn-primary"><i class="fa-solid fa-wand-magic-sparkles"></i> 수정 재생성 실행</button>
    </div>
</div>`;
    mount(el);

    // 단일 결과는 현재 채팅의 "미삽입 대필"로 보관한다.
    // 3개 결과 중 하나를 자세히 연 경우(onBack 있음)에는 원래 3개 캐시를 유지한다.
    if (typeof onBack !== "function") savePendingDraft({ type: "single", entry });

    const resultTextarea = el.querySelector("#dp-res-text");
    const persistResultEdit = () => {
        resizeResultTextareas(el);
        entry.result = resultTextarea.value;
        if (typeof onBack !== "function") savePendingDraft({ type: "single", entry });
    };
    resultTextarea.addEventListener("input", persistResultEdit);

    el.querySelector("#dp-res-x").addEventListener("click", () => {
        persistResultEdit();
        el.remove();
        if (typeof onBack === "function") onBack();
    });

    el.querySelector("#dp-insert").addEventListener("click", () => {
        const aiText = el.querySelector("#dp-res-text").value;
        if (!insertDraftToInput(aiText, entry)) return;
        clearPendingDraft();
        el.remove();
        rm("dp-multi-result");
    });

    el.querySelector("#dp-new").addEventListener("click", () => {
        clearPendingDraft();
        el.remove();
        rm("dp-multi-result");
        showSettingsPopup();
    });

    el.querySelector("#dp-regen").addEventListener("click", async () => {
        el.remove();
        const operation = beginGeneration();
        showLoading();
        try {
            const r = await generate(instruction, mode, genre, tone, outputLang, person, person3rdName, lengthMode, tense, () => updateLoadingMessage("AI 대필 중…"), userMessage, operation);
            if (!isGenerationCurrent(operation)) return;
            hideLoading();
            const newEntry = { result: r, instruction, mode, genre, tone, outputLang, person, person3rdName, lengthMode, tense, userMessage, inputSnapshot: entry.inputSnapshot, chatKey: operation.chatKey };
            pushHistory(newEntry);
            showResult(newEntry, onBack);
        } catch (e) {
            if (!isGenerationCurrent(operation) || e.name === "AbortError") return;
            hideLoading(); showError(e.message);
        } finally {
            finishGeneration(operation);
        }
    });

    el.querySelector("#dp-modify-toggle").addEventListener("click", () => {
        const box = el.querySelector("#dp-modify-box");
        const hidden = box.style.display === "none";
        box.style.display = hidden ? "flex" : "none";
        if (hidden) el.querySelector("#dp-modify-inp").focus();
    });

    el.querySelector("#dp-modify-go").addEventListener("click", async () => {
        const note = el.querySelector("#dp-modify-inp").value.trim();
        const prev = el.querySelector("#dp-res-text").value;
        const combined = [instruction, `이전 대필 결과:\n${prev}`, note ? `수정 지시: ${note}` : ""].filter(Boolean).join("\n\n");
        el.remove();
        const operation = beginGeneration();
        showLoading();
        try {
            const r = await generate(combined, mode, genre, tone, outputLang, person, person3rdName, lengthMode, tense, () => updateLoadingMessage("AI 대필 중…"), userMessage, operation);
            if (!isGenerationCurrent(operation)) return;
            hideLoading();
            const newEntry = { result: r, instruction: combined, mode, genre, tone, outputLang, person, person3rdName, lengthMode, tense, userMessage, inputSnapshot: entry.inputSnapshot, chatKey: operation.chatKey };
            pushHistory(newEntry);
            showResult(newEntry, onBack);
        } catch (e) {
            if (!isGenerationCurrent(operation) || e.name === "AbortError") return;
            hideLoading(); showError(e.message);
        } finally {
            finishGeneration(operation);
        }
    });

    // 히스토리 네비게이션
    el.querySelector("#dp-hist-prev")?.addEventListener("click", () => {
        if (historyIndex > 0) { historyIndex--; showResult(sessionHistory[historyIndex], onBack); }
    });
    el.querySelector("#dp-hist-next")?.addEventListener("click", () => {
        if (historyIndex < sessionHistory.length - 1) { historyIndex++; showResult(sessionHistory[historyIndex], onBack); }
    });

    // 번역
    const translateBtn = el.querySelector("#dp-translate");
    const translationBox = el.querySelector("#dp-translation-box");
    const translationText = el.querySelector("#dp-translation-text");
    if (entry.translation) {
        translationText.value = entry.translation;
        translationBox.style.display = "flex";
        resizeResultTextareas(el);
        translateBtn.innerHTML = '<i class="fa-solid fa-eye-slash"></i> 번역 숨기기';
    }
    translateBtn.addEventListener("click", async () => {
        const visible = translationBox.style.display !== "none";
        if (visible) {
            translationBox.style.display = "none";
            translateBtn.innerHTML = '<i class="fa-solid fa-language"></i> 번역';
            return;
        }
        if (entry.translation) {
            translationText.value = entry.translation;
            translationBox.style.display = "flex";
            resizeResultTextareas(el);
            translateBtn.innerHTML = '<i class="fa-solid fa-eye-slash"></i> 번역 숨기기';
            return;
        }
        const targetLabel = outputLang === "en" ? "한국어(Korean)" : "영어(English)";
        translateBtn.disabled = true;
        translateBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 번역 중…';
        try {
            const tTokens = getSettings().translateMaxTokens;
            const translated = await translateText(el.querySelector("#dp-res-text").value, targetLabel, tTokens);
            entry.translation = translated;
            if (typeof onBack !== "function") savePendingDraft({ type: "single", entry });
            translationText.value = translated;
            translationBox.style.display = "flex";
            resizeResultTextareas(el);
            translateBtn.innerHTML = '<i class="fa-solid fa-eye-slash"></i> 번역 숨기기';
        } catch (e) {
            if (e.name === "AbortError") return;
            showError(e.message || "번역 실패. ST API 연결 상태를 확인해 주세요.");
            translateBtn.innerHTML = '<i class="fa-solid fa-language"></i> 번역';
        } finally {
            translateBtn.disabled = false;
        }
    });

    // 번역본 삽입
    el.querySelector("#dp-translation-insert").addEventListener("click", () => {
        const transText = translationText.value;
        if (!insertDraftToInput(transText, entry)) return;
        clearPendingDraft();
        el.remove();
        rm("dp-multi-result");
    });

    translationText.addEventListener("input", () => {
        resizeResultTextareas(el);
        entry.translation = translationText.value;
        if (typeof onBack !== "function") savePendingDraft({ type: "single", entry });
    });
    resizeResultTextareas(el);
}

// ─────────────────────────────────────────────────────────────────────────────
//  Genre Manager
// ─────────────────────────────────────────────────────────────────────────────

function openGenreManager(onClose) {
    rm("dp-genre-mgr");
    const s = getSettings();
    const listHtml = () => s.genres.map((g,i) => `
<li class="dp-genre-item" data-i="${i}">
    <span class="dp-genre-name">${esc(g)}</span>
    ${g === NONE_GENRE ? '<span class="dp-hint">장르 없음</span>' : `<div class="dp-genre-acts">
        <button class="dp-icon-btn dp-edit" data-i="${i}">✏️</button>
        <button class="dp-icon-btn dp-del"  data-i="${i}">🗑️</button>
    </div>`}
</li>`).join("");

    const el = document.createElement("div");
    el.id = "dp-genre-mgr"; el.className = "dp-overlay";
    el.innerHTML = `
<div class="dp-modal dp-genre-modal ${tc()}">
    <div class="dp-modal-header"><span class="dp-modal-title">🎭 장르 관리</span><button class="dp-close" id="dp-gm-x">✕</button></div>
    <div class="dp-modal-body">
        <ul id="dp-gm-list" class="dp-genre-list">${listHtml()}</ul>
        <div class="dp-genre-add">
            <input id="dp-gm-input" class="dp-input" type="text" placeholder="새 장르 이름…">
            <button id="dp-gm-add" class="dp-btn dp-btn-primary">추가</button>
        </div>
    </div>
</div>`;
    mount(el);

    const close = () => { el.remove(); if (typeof onClose === "function") onClose(); };

    const refresh = () => { el.querySelector("#dp-gm-list").innerHTML = listHtml(); refreshGenreSelect(); };
    el.querySelector("#dp-gm-x").addEventListener("click", close);
    const addGenre = () => {
        const inp = el.querySelector("#dp-gm-input");
        const val = inp.value.trim(); if (!val || val === NONE_GENRE) return;
        s.genres.push(val); saveSettings(); inp.value = ""; refresh();
    };
    el.querySelector("#dp-gm-add").addEventListener("click", addGenre);
    el.querySelector("#dp-gm-input").addEventListener("keydown", e => { if (e.key === "Enter") addGenre(); });
    el.querySelector("#dp-gm-list").addEventListener("click", e => {
        const btn = e.target.closest("button"); if (!btn) return;
        const idx = parseInt(btn.dataset.i);
        if (s.genres[idx] === NONE_GENRE) return;
        if (btn.classList.contains("dp-del")) {
            if (s.genres.length <= 1) { alert("장르는 최소 1개 이상 있어야 합니다."); return; }
            s.genres.splice(idx, 1);
            if (idx < s.selectedGenre) s.selectedGenre--;
            if (s.selectedGenre >= s.genres.length) s.selectedGenre = s.genres.length - 1;
            saveSettings(); refresh();
        }
        if (btn.classList.contains("dp-edit")) {
            const name = prompt("장르 이름 수정:", s.genres[idx]);
            if (name?.trim() && name.trim() !== NONE_GENRE) { s.genres[idx] = name.trim(); saveSettings(); refresh(); }
        }
    });
}

// ─────────────────────────────────────────────────────────────────────────────
//  Panel
// ─────────────────────────────────────────────────────────────────────────────

function refreshGenreSelect() {
    const s = getSettings();
    const sel = document.getElementById("dp-genre-sel");
    if (!sel) return;
    sel.innerHTML = s.genres.map((g,i)=>`<option value="${i}"${i===s.selectedGenre?" selected":""}>${esc(g)}</option>`).join("");
}

// ─────────────────────────────────────────────────────────────────────────────
//  Trigger
// ─────────────────────────────────────────────────────────────────────────────

async function runGenerate(inst, mode, genre, maxTokens, tone, outputLang, person, person3rdName, lengthMode, tense, userMessage) {
    const s = getSettings();
    const lm = lengthMode || s.lengthMode || "normal";
    const tn = tense || s.tense || "present";
    const um = userMessage || "";
    const operation = beginGeneration();
    if (s.autoTranslateInst && inst?.trim()) showLoading("지시사항 번역 중…");
    else showLoading();
    try {
        const result = await generate(inst, mode, genre, tone, outputLang, person, person3rdName, lm, tn, () => updateLoadingMessage("AI 대필 중…"), um, operation);
        if (!isGenerationCurrent(operation)) return;
        hideLoading();
        const entry = { result, instruction: inst, mode, genre, tone, outputLang, person, person3rdName, lengthMode: lm, tense: tn, userMessage: um, inputSnapshot: operation.inputSnapshot, chatKey: operation.chatKey };
        pushHistory(entry);
        showResult(entry);
    } catch (e) {
        if (!isGenerationCurrent(operation) || e.name === "AbortError") return;
        hideLoading();
        showError(e.message || "생성 실패. ST API 연결 상태를 확인해 주세요.");
    } finally {
        finishGeneration(operation);
    }
}

// 여러 버전(기본 3개) 동시 생성 — 병렬로 요청해서 결과 중 고를 수 있게 보여줌
async function runGenerateMulti(count, inst, mode, genre, maxTokens, tone, outputLang, person, person3rdName, lengthMode, tense, userMessage) {
    const s = getSettings();
    const lm = lengthMode || s.lengthMode || "normal";
    const tn = tense || s.tense || "present";
    const um = userMessage || "";
    const operation = beginGeneration();
    if (s.autoTranslateInst && inst?.trim()) showLoading("지시사항 번역 중…");
    else showLoading(`${count}개 버전 생성 중…`);
    try {
        const jobs = Array.from({ length: count }, () =>
            generate(inst, mode, genre, tone, outputLang, person, person3rdName, lm, tn, () => updateLoadingMessage(`${count}개 버전 생성 중…`), um, operation)
        );
        const settled = await Promise.allSettled(jobs);
        if (!isGenerationCurrent(operation)) return; // 취소됨
        hideLoading();
        const results = settled
            .filter(r => r.status === "fulfilled")
            .map(r => r.value);
        if (!results.length) {
            showError("생성 실패. ST API 연결 상태를 확인해 주세요.");
            return;
        }
        const baseEntry = { instruction: inst, mode, genre, tone, outputLang, person, person3rdName, lengthMode: lm, tense: tn, userMessage: um, inputSnapshot: operation.inputSnapshot, chatKey: operation.chatKey };
        showMultiResult(results, baseEntry);
    } catch (e) {
        if (!isGenerationCurrent(operation) || e.name === "AbortError") return;
        hideLoading();
        showError(e.message || "생성 실패. ST API 연결 상태를 확인해 주세요.");
    } finally {
        finishGeneration(operation);
    }
}

// 여러 버전 중 고르는 모달
function showMultiResult(results, baseEntry) {
    rm("dp-multi-result");
    const { instruction, mode, genre, tone, outputLang, person, person3rdName, lengthMode, tense, userMessage } = baseEntry;
    const hasUM = userMessage?.trim();
    const modeKR = { both:"서술+대사", dialogue:"대사만", narration:"서술만" }[mode] || "서술+대사";
    const tenseKR = { past:"과거", present:"현재", future:"미래" }[tense] || "현재";

    const el = document.createElement("div");
    el.id = "dp-multi-result"; el.className = "dp-overlay";
    el.innerHTML = `
<div class="dp-modal dp-multi-modal ${tc()}">
    <div class="dp-modal-header">
        <span class="dp-modal-title">✍️ ${results.length}개 버전 중 선택</span>
        <button class="dp-close" id="dp-mr-x">✕</button>
    </div>
    <div class="dp-modal-body">
        <div class="dp-tags">
            <span class="dp-tag dp-tag-genre">${esc(genre)}</span>
            <span class="dp-tag dp-tag-mode">${modeKR}</span>
            <span class="dp-tag dp-tag-tense">${tenseKR}형</span>
        </div>
        ${results.map((r, i) => `
        <div class="dp-multi-card" data-i="${i}">
            <div class="dp-multi-card-header">
                <span class="dp-multi-card-label">버전 ${i + 1}</span>
                <span class="dp-multi-card-count" data-i="${i}">${r.trim().length}자</span>
            </div>
            <textarea class="dp-result-textarea dp-multi-textarea" data-i="${i}" spellcheck="false">${esc(r)}</textarea>
            <div class="dp-multi-card-actions">
                <button class="dp-btn dp-btn-primary dp-multi-insert" data-i="${i}">
                    <i class="fa-solid fa-paste"></i> 이 버전 삽입
                </button>
                <button class="dp-btn dp-btn-sm dp-multi-regen-one" data-i="${i}" title="이 버전만 재생성">
                    <i class="fa-solid fa-rotate"></i>
                </button>
                <button class="dp-btn dp-btn-sm dp-multi-expand" data-i="${i}" title="자세히 (재생성·수정재생성·번역)">
                    <i class="fa-solid fa-up-right-and-down-left-from-center"></i>
                </button>
            </div>
        </div>`).join("")}
    </div>
    <div class="dp-action-bar">
        <button id="dp-mr-regen-all" class="dp-btn"><i class="fa-solid fa-rotate"></i> ${results.length}개 다시 생성</button>
        <button id="dp-mr-new" class="dp-btn"><i class="fa-solid fa-plus"></i> 새 대필</button>
    </div>
</div>`;
    mount(el);

    const persistMulti = () => savePendingDraft({ type: "multi", results, baseEntry });
    persistMulti();

    el.querySelector("#dp-mr-x").addEventListener("click", () => {
        el.querySelectorAll(".dp-multi-textarea").forEach((ta, i) => { results[i] = ta.value; });
        persistMulti();
        el.remove();
    });

    el.querySelectorAll(".dp-multi-textarea").forEach(ta => {
        ta.addEventListener("input", () => {
            const i = parseInt(ta.dataset.i);
            results[i] = ta.value;
            persistMulti();
        });
    });

    el.querySelectorAll(".dp-multi-insert").forEach(btn => {
        btn.addEventListener("click", () => {
            const i = parseInt(btn.dataset.i);
            const text = el.querySelector(`.dp-multi-textarea[data-i="${i}"]`).value;
            if (!insertDraftToInput(text, baseEntry)) return;
            clearPendingDraft();
            el.remove();
        });
    });

    // 카드 하나만 다시 생성 (모달은 안 닫고 그 자리에서 텍스트만 교체)
    el.querySelectorAll(".dp-multi-regen-one").forEach(btn => {
        btn.addEventListener("click", async () => {
            const i = parseInt(btn.dataset.i);
            const ta = el.querySelector(`.dp-multi-textarea[data-i="${i}"]`);
            const countEl = el.querySelector(`.dp-multi-card-count[data-i="${i}"]`);
            btn.disabled = true;
            const originalIcon = btn.innerHTML;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
            try {
                const r = await generate(instruction, mode, genre, tone, outputLang, person, person3rdName, lengthMode, tense, null, userMessage);
                ta.value = r;
                countEl.textContent = `${r.trim().length}자`;
                results[i] = r;
                persistMulti();
            } catch (e) {
                if (e.name === "AbortError") return;
                showError(e.message || "재생성 실패");
            } finally {
                btn.disabled = false;
                btn.innerHTML = originalIcon;
            }
        });
    });

    // 이 버전만 "자세히" — 기존 단일 결과창(재생성·수정재생성·번역 다 있는)으로 확장
    el.querySelectorAll(".dp-multi-expand").forEach(btn => {
        btn.addEventListener("click", () => {
            const i = parseInt(btn.dataset.i);
            const text = el.querySelector(`.dp-multi-textarea[data-i="${i}"]`).value;
            el.classList.add("dp-hidden"); // 지우지 않고 숨김 — 뒤로가기용
            const entry = { ...baseEntry, result: text };
            pushHistory(entry);
            showResult(entry, () => {
                el.classList.remove("dp-hidden"); // 뒤로가기: 3개 목록 화면 복원
            });
        });
    });

    el.querySelector("#dp-mr-regen-all").addEventListener("click", async () => {
        el.remove();
        await runGenerateMulti(results.length, instruction, mode, genre, null, tone, outputLang, person, person3rdName, lengthMode, tense, userMessage);
    });

    el.querySelector("#dp-mr-new").addEventListener("click", () => {
        clearPendingDraft();
        el.remove();
        showSettingsPopup();
    });
}

function presetOptionsHtml(presets, selectedId) {
    return `<option value="">-- 프리셋 선택 --</option>` +
        presets.map(p => `<option value="${esc(p.id)}"${p.id === selectedId ? " selected" : ""}>${esc(p.name)}</option>`).join("");
}

function showSettingsPopup() {
    rm("dp-settings-popup");
    const s = getSettings();
    const genre = s.genres[s.selectedGenre] ?? s.genres[0];
    const pendingDraft = loadPendingDraft();
    const pendingCount = pendingDraft?.type === "multi" ? pendingDraft.results.length : 1;

    const mb = (mode, label, cur) =>
        `<button class="dp-mode-btn${cur === mode ? " active" : ""}" data-mode="${mode}">${label}</button>`;
    const lb = (lang, label, cur) =>
        `<button class="dp-lang-btn${cur === lang ? " active" : ""}" data-lang="${lang}">${label}</button>`;

    const el = document.createElement("div");
    el.id = "dp-settings-popup";
    el.className = "dp-overlay";
    el.innerHTML = `
<div class="dp-modal dp-settings-modal ${tc()}">
    <div class="dp-modal-header">
        <span class="dp-modal-title">✍️ 대필 설정</span>
        <button class="dp-close" id="dp-sp-x">✕</button>
    </div>
    <div class="dp-modal-body">

        ${pendingDraft ? `
        <div class="dp-settings-row" id="dp-sp-draft-row">
            <label class="dp-settings-label">미삽입 대필</label>
            <button id="dp-sp-draft-open" class="dp-btn dp-btn-primary" style="width:100%;">
                <i class="fa-solid fa-clock-rotate-left"></i> 이전 대필 ${pendingCount}개 다시 열기
            </button>
        </div>` : ""}

        <div class="dp-settings-row">
            <label class="dp-settings-label">프리셋</label>
            <div class="dp-preset-row">
                <select id="dp-sp-preset" class="dp-select">${presetOptionsHtml(s.presets, s.lastPresetId)}</select>
                <button id="dp-sp-preset-save" class="dp-btn dp-btn-sm" title="선택한 프리셋에 현재 설정 덮어쓰기">
                    <i class="fa-solid fa-floppy-disk"></i>
                </button>
                <button id="dp-sp-preset-new" class="dp-btn dp-btn-sm" title="현재 설정을 새 프리셋으로 만들기">
                    <i class="fa-solid fa-plus"></i>
                </button>
                <button id="dp-sp-preset-del" class="dp-btn dp-btn-sm" title="선택한 프리셋 삭제">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
            <span id="dp-sp-preset-msg" class="dp-preset-msg"></span>
        </div>

        <div class="dp-settings-row">
            <label class="dp-settings-label">장르</label>
            <div class="dp-popup-genre-row">
                <select id="dp-sp-genre" class="dp-select">
                    ${s.genres.map((g, i) => `<option value="${esc(g)}"${g === genre ? " selected" : ""}>${esc(g)}</option>`).join("")}
                </select>
                <button id="dp-sp-genre-mgr" class="dp-btn dp-btn-sm">
                    <i class="fa-solid fa-pen-to-square"></i> 장르 관리
                </button>
            </div>
        </div>

        <div class="dp-settings-row">
            <label class="dp-settings-label">작성 방식</label>
            <div class="dp-mode-group" id="dp-sp-mode-group">
                ${mb("both", "서술+대사", s.writingMode)}
                ${mb("dialogue", "대사만", s.writingMode)}
                ${mb("narration", "서술만", s.writingMode)}
            </div>
        </div>

        <div class="dp-settings-row">
            <label class="dp-settings-label">톤 조절</label>
            <div class="dp-tone-slider-wrap">
                <div class="dp-tone-labels"><span>격식체</span><span id="dp-sp-formality-val">중간</span><span>반말/구어체</span></div>
                <input id="dp-sp-formality" type="range" min="0" max="100" step="5" value="${s.toneFormality}" class="dp-slider">
            </div>
            <div class="dp-tone-slider-wrap">
                <div class="dp-tone-labels"><span>진지함</span><span id="dp-sp-playfulness-val">중간</span><span>가벼움/장난기</span></div>
                <input id="dp-sp-playfulness" type="range" min="0" max="100" step="5" value="${s.tonePlayfulness}" class="dp-slider">
            </div>
        </div>

        <div class="dp-settings-row">
            <label class="dp-settings-label">인칭</label>
            <div class="dp-mode-group" id="dp-sp-person-group">
                <button class="dp-person-btn${s.person === "1st" ? " active" : ""}" data-person="1st">1인칭</button>
                <button class="dp-person-btn${s.person === "3rd" ? " active" : ""}" data-person="3rd">3인칭</button>
            </div>
        </div>

        <div class="dp-settings-row" id="dp-sp-name-row" style="${s.person === '3rd' ? '' : 'display:none'}">
            <label class="dp-settings-label">3인칭 이름 <span class="dp-settings-hint">(비우면 그/그녀)</span></label>
            <input id="dp-sp-name" class="dp-input" type="text" placeholder="예: 비비" value="${esc(s.person3rdName||'')}">
        </div>

        <div class="dp-settings-row">
            <label class="dp-settings-label">시제</label>
            <div class="dp-mode-group" id="dp-sp-tense-group">
                <button class="dp-person-btn${s.tense === "past" ? " active" : ""}" data-tense="past">과거</button>
                <button class="dp-person-btn${(s.tense === "present" || !s.tense) ? " active" : ""}" data-tense="present">현재</button>
                <button class="dp-person-btn${s.tense === "future" ? " active" : ""}" data-tense="future">미래</button>
            </div>
        </div>

        <div class="dp-settings-row">
            <label class="dp-settings-label">출력 언어</label>
            <div class="dp-lang-group" id="dp-sp-lang-group">
                ${lb("ko", "한국어", s.outputLang)}
                ${lb("en", "English", s.outputLang)}
            </div>
        </div>

        <div class="dp-settings-row">
            <label class="dp-settings-label">길이</label>
            <div class="dp-length-group" id="dp-sp-length-group">
                <button class="dp-length-btn${s.lengthMode==="short"?" active":""}" data-len="short">✂️ 짧게<span class="dp-length-sub">3문장 이내</span></button>
                <button class="dp-length-btn${s.lengthMode==="normal"?" active":""}" data-len="normal">📝 보통<span class="dp-length-sub">10문장 이내</span></button>
                <button class="dp-length-btn${s.lengthMode==="long"?" active":""}" data-len="long">📖 길게<span class="dp-length-sub">제한 없음</span></button>
                <button class="dp-length-btn${s.lengthMode.startsWith("custom:")?" active":""}" data-len="custom">🎯 직접 지정<span class="dp-length-sub">글자수 입력</span></button>
            </div>
            <div id="dp-sp-custom-len-row" class="dp-custom-len-row" style="${s.lengthMode.startsWith("custom:") ? "" : "display:none"}">
                <span>정확히</span>
                <input id="dp-sp-custom-len" type="number" class="dp-input dp-custom-len-input" min="1" max="4000"
                    value="${s.lengthMode.startsWith("custom:") ? s.lengthMode.split(":")[1] : (s.customCharLimit || 50)}">
                <span>자 이내로</span>
            </div>
        </div>

        <div class="dp-settings-row">
            <label class="dp-settings-label">감정 태그 <span class="dp-settings-hint">(클릭하면 지시사항에 추가)</span></label>
            <div class="dp-emotion-group" id="dp-sp-emotion-group">
                <button class="dp-emotion-btn" data-emotion="기쁨">😄 기쁨</button>
                <button class="dp-emotion-btn" data-emotion="설렘">💗 설렘</button>
                <button class="dp-emotion-btn" data-emotion="슬픔">😢 슬픔</button>
                <button class="dp-emotion-btn" data-emotion="분노">😠 분노</button>
                <button class="dp-emotion-btn" data-emotion="당황">😰 당황</button>
                <button class="dp-emotion-btn" data-emotion="부끄러움">😳 부끄러움</button>
                <button class="dp-emotion-btn" data-emotion="질투">😒 질투</button>
                <button class="dp-emotion-btn" data-emotion="긴장">😬 긴장</button>
                <button class="dp-emotion-btn" data-emotion="놀람">😲 놀람</button>
                <button class="dp-emotion-btn" data-emotion="그리움">🥺 그리움</button>
                <button class="dp-emotion-btn" data-emotion="안도">😌 안도</button>
                <button class="dp-emotion-btn" data-emotion="짜증">😤 짜증</button>
                <button class="dp-emotion-btn" data-emotion="애교">🥰 애교</button>
                <button class="dp-emotion-btn" data-emotion="걱정">😟 걱정</button>
            </div>
        </div>

        <div class="dp-settings-row">
            <div class="dp-autotrans-row">
                <label class="dp-settings-label" for="dp-sp-autotrans">지시사항 자동 번역</label>
                <span class="dp-settings-hint">한국어로 입력하신 지시사항을 AI에게 영어로 전달합니다.</span>
                <button type="button" id="dp-sp-autotrans" class="dp-toggle-btn${s.autoTranslateInst ? " active" : ""}" role="switch" aria-checked="${s.autoTranslateInst ? "true" : "false"}">
                    <span class="dp-toggle-thumb"></span>
                </button>
            </div>
        </div>

        <div class="dp-settings-row">
            <label class="dp-settings-label">유저 메시지 <span class="dp-settings-hint">(작성하신 내용 뒤부터 AI가 이어서 작성합니다.)</span>
                <button id="dp-sp-import-go" class="dp-import-inline-btn" type="button">가져오기</button>
            </label>
            <textarea id="dp-sp-usermsg" class="dp-textarea" rows="3"
                placeholder="이미 작성하신 내용을 입력하시면 AI가 뒷부분을 이어서 대필합니다."></textarea>
        </div>

        <div class="dp-settings-row">
            <div class="dp-inst-label-row">
                <label class="dp-settings-label" for="dp-sp-inst">지시사항</label>
                <label class="dp-inst-save-check" for="dp-sp-inst-save">
                    <input id="dp-sp-inst-save" type="checkbox"${s.autoSaveInstruction ? " checked" : ""}>
                    <span>저장</span>
                </label>
            </div>
            <textarea id="dp-sp-inst" class="dp-textarea" rows="3"
                placeholder="예: 수줍게 고백하는 느낌으로, 장난스럽게, 짧게 한 줄만…"></textarea>
        </div>

        <div class="dp-settings-row">
            <label class="dp-settings-label">최대 응답 토큰</label>
            <div class="dp-popup-token-row">
                <input id="dp-sp-tokens" type="number" class="dp-input dp-token-input"
                    min="0" max="4096" step="50" value="${s.maxTokens}" placeholder="500">
                <span class="dp-token-unit">tokens</span>
                <span class="dp-token-hint">(0 = 별도 지정 안 함)</span>
            </div>
        </div>

        <div class="dp-settings-row">
            <label class="dp-settings-label">번역 최대 토큰 <span class="dp-settings-hint">(대필 토큰과 별개)</span></label>
            <div class="dp-popup-token-row">
                <input id="dp-sp-translate-tokens" type="number" class="dp-input dp-token-input"
                    min="0" max="4096" step="50" value="${s.translateMaxTokens}" placeholder="1000">
                <span class="dp-token-unit">tokens</span>
                <span class="dp-token-hint">(0 = 별도 지정 안 함)</span>
            </div>
        </div>

        <div class="dp-settings-row">
            <label class="dp-settings-label">생성 개수 <span class="dp-settings-hint">(3개 선택 시 동시에 생성된 결과 중 하나를 고르실 수 있습니다.)</span></label>
            <div class="dp-mode-group" id="dp-sp-multi-group">
                <button class="dp-person-btn${s.multiCount !== 3 ? " active" : ""}" data-count="1">1개</button>
                <button class="dp-person-btn${s.multiCount === 3 ? " active" : ""}" data-count="3">3개</button>
            </div>
        </div>

    </div>
    <div class="dp-action-bar">
        <button id="dp-sp-go" class="dp-btn dp-btn-primary" style="flex:1">
            <i class="fa-solid fa-pen-nib"></i>&nbsp; 대필 생성
        </button>
        <button id="dp-sp-cancel" class="dp-btn">취소</button>
    </div>
</div>`;
    mount(el);

    // 인풋 옆 아이콘으로 연 설정 팝업 안에서만 이전 미삽입 결과를 복원
    el.querySelector("#dp-sp-draft-open")?.addEventListener("click", () => {
        if (!loadPendingDraft()) {
            el.querySelector("#dp-sp-draft-row")?.remove();
            return;
        }
        el.remove();
        restorePendingDraft();
    });

    // 유저 메시지 칸 — 열 때마다 초기화 (가져오기 버튼으로 불러오면 됨)
    const umTa = el.querySelector("#dp-sp-usermsg");

    // 지시사항 칸 채우기 — 자동 저장을 꺼두면 매번 빈칸으로 시작
    const instTa = el.querySelector("#dp-sp-inst");
    if (s.autoSaveInstruction) {
        if (s.lastInstruction?.trim()) {
            instTa.value = s.lastInstruction;
        } else if (s.defaultEmotions.length) {
            instTa.value = s.defaultEmotions.join(", ");
        }
    }

    // 지시사항 자동 임시저장 (확장 설정에서 끌 수 있음)
    instTa.addEventListener("input", function () {
        if (!s.autoSaveInstruction) return;
        s.lastInstruction = this.value;
        saveSettings();
    });

    // 지시사항 옆의 작은 저장 체크박스
    el.querySelector("#dp-sp-inst-save").addEventListener("change", function () {
        s.autoSaveInstruction = this.checked;
        if (this.checked) s.lastInstruction = instTa.value;
        saveSettings();
    });

    // 입력창에서 가져오기 버튼
    el.querySelector("#dp-sp-import-go").addEventListener("click", () => {
        const sendTa = document.getElementById("send_textarea");
        const draft = sendTa?.value?.trim();
        if (!draft) return;
        umTa.value = draft;
        umTa.focus();
    });

    // ── 상태 추적 ──
    let currentMode = s.writingMode;
    let currentLang = s.outputLang;
    let currentPerson = s.person || "1st";
    let currentLength = s.lengthMode || "normal";
    let currentTense = s.tense || "present";
    let currentMultiCount = s.multiCount === 3 ? 3 : 1;

    const formalitySlider = el.querySelector("#dp-sp-formality");
    const playfulnessSlider = el.querySelector("#dp-sp-playfulness");
    const formalityValLbl = el.querySelector("#dp-sp-formality-val");
    const playfulnessValLbl = el.querySelector("#dp-sp-playfulness-val");

    const fMidLabel = v => v <= 20 ? "격식체" : v <= 40 ? "약간 격식체" : v <= 60 ? "중간" : v <= 80 ? "약간 반말" : "반말/구어체";
    const pMidLabel = v => v <= 20 ? "진지함" : v <= 40 ? "약간 진지함" : v <= 60 ? "중간" : v <= 80 ? "약간 장난기" : "장난기";
    const refreshToneLabels = () => {
        formalityValLbl.textContent = fMidLabel(parseInt(formalitySlider.value));
        playfulnessValLbl.textContent = pMidLabel(parseInt(playfulnessSlider.value));
    };
    refreshToneLabels();
    formalitySlider.addEventListener("input", refreshToneLabels);
    playfulnessSlider.addEventListener("input", refreshToneLabels);

    // 장르 변경 시 톤 슬라이더 자동 추천
    const applyToneHintPopup = (genreName, flash = true) => {
        if (genreName === NONE_GENRE) return;
        const hint = genreToneHint(genreName);
        formalitySlider.value = hint.formality;
        playfulnessSlider.value = hint.playfulness;
        refreshToneLabels();
        if (flash) {
            el.querySelectorAll(".dp-tone-slider-wrap").forEach(w => {
                w.classList.add("dp-tone-flash");
                setTimeout(() => w.classList.remove("dp-tone-flash"), 500);
            });
        }
    };
    el.querySelector("#dp-sp-genre").addEventListener("change", function () {
        applyToneHintPopup(this.value);
        s.selectedGenre = s.genres.indexOf(this.value);
        if (s.selectedGenre < 0) s.selectedGenre = 0;
        s.toneFormality = parseInt(formalitySlider.value);
        s.tonePlayfulness = parseInt(playfulnessSlider.value);
        saveSettings();
    });

    // 톤 슬라이더 — 손 뗄 때(change) 저장 (드래그 중엔 저장 안 함)
    formalitySlider.addEventListener("change", () => {
        s.toneFormality = parseInt(formalitySlider.value);
        saveSettings();
    });
    playfulnessSlider.addEventListener("change", () => {
        s.tonePlayfulness = parseInt(playfulnessSlider.value);
        saveSettings();
    });

    el.querySelector("#dp-sp-mode-group").addEventListener("click", e => {
        const btn = e.target.closest(".dp-mode-btn");
        if (!btn) return;
        currentMode = btn.dataset.mode;
        el.querySelectorAll("#dp-sp-mode-group .dp-mode-btn").forEach(b => b.classList.toggle("active", b === btn));
        s.writingMode = currentMode;
        saveSettings();
    });

    el.querySelector("#dp-sp-lang-group").addEventListener("click", e => {
        const btn = e.target.closest(".dp-lang-btn");
        if (!btn) return;
        currentLang = btn.dataset.lang;
        el.querySelectorAll(".dp-lang-btn").forEach(b => b.classList.toggle("active", b === btn));
        s.outputLang = currentLang;
        saveSettings();
    });

    el.querySelector("#dp-sp-person-group").addEventListener("click", e => {
        const btn = e.target.closest(".dp-person-btn");
        if (!btn) return;
        currentPerson = btn.dataset.person;
        el.querySelectorAll("#dp-sp-person-group .dp-person-btn").forEach(b => b.classList.toggle("active", b === btn));
        el.querySelector("#dp-sp-name-row").style.display = currentPerson === "3rd" ? "" : "none";
        s.person = currentPerson;
        saveSettings();
    });

    el.querySelector("#dp-sp-name").addEventListener("change", function () {
        s.person3rdName = this.value.trim();
        saveSettings();
    });

    el.querySelector("#dp-sp-tense-group").addEventListener("click", e => {
        const btn = e.target.closest(".dp-person-btn");
        if (!btn) return;
        currentTense = btn.dataset.tense;
        el.querySelectorAll("#dp-sp-tense-group .dp-person-btn").forEach(b => b.classList.toggle("active", b === btn));
        s.tense = currentTense;
        saveSettings();
    });

    el.querySelector("#dp-sp-multi-group").addEventListener("click", e => {
        const btn = e.target.closest(".dp-person-btn");
        if (!btn) return;
        currentMultiCount = parseInt(btn.dataset.count);
        el.querySelectorAll("#dp-sp-multi-group .dp-person-btn").forEach(b => b.classList.toggle("active", b === btn));
        s.multiCount = currentMultiCount;
        saveSettings();
    });

    // 길이 버튼
    el.querySelector("#dp-sp-length-group").addEventListener("click", e => {
        const btn = e.target.closest(".dp-length-btn");
        if (!btn) return;
        el.querySelectorAll(".dp-length-btn").forEach(b => b.classList.toggle("active", b === btn));
        const customRow = el.querySelector("#dp-sp-custom-len-row");
        if (btn.dataset.len === "custom") {
            customRow.style.display = "flex";
            const n = Math.max(1, parseInt(el.querySelector("#dp-sp-custom-len").value) || 50);
            currentLength = `custom:${n}`;
        } else {
            customRow.style.display = "none";
            currentLength = btn.dataset.len;
        }
        s.lengthMode = currentLength;
        saveSettings();
    });

    el.querySelector("#dp-sp-custom-len").addEventListener("change", function () {
        const n = Math.max(1, parseInt(this.value) || 50);
        this.value = n;
        s.customCharLimit = n;
        if (currentLength.startsWith("custom:")) {
            currentLength = `custom:${n}`;
            s.lengthMode = currentLength;
        }
        saveSettings();
    });

    el.querySelector("#dp-sp-tokens").addEventListener("change", function () {
        s.maxTokens = Math.max(0, parseInt(this.value) || 0);
        saveSettings();
    });

    // 감정 태그 — 지시사항 textarea에 추가
    el.querySelector("#dp-sp-emotion-group").addEventListener("click", e => {
        const btn = e.target.closest(".dp-emotion-btn");
        if (!btn) return;
        const ta = el.querySelector("#dp-sp-inst");
        const emotion = btn.dataset.emotion;
        const cur = ta.value.trim();
        ta.value = cur ? `${cur}, ${emotion}` : emotion;
        if (s.autoSaveInstruction) {
            s.lastInstruction = ta.value;
            saveSettings();
        }
        btn.classList.add("dp-emotion-active");
        setTimeout(() => btn.classList.remove("dp-emotion-active"), 600);
        ta.focus();
    });

    // autoTranslateInst 토글 (버튼 기반)
    el.querySelector("#dp-sp-autotrans").addEventListener("click", function () {
        const nowActive = !this.classList.contains("active");
        this.classList.toggle("active", nowActive);
        this.setAttribute("aria-checked", nowActive ? "true" : "false");
        s.autoTranslateInst = nowActive;
        saveSettings();
    });

    el.querySelector("#dp-sp-x").addEventListener("click", () => el.remove());
    el.querySelector("#dp-sp-cancel").addEventListener("click", () => el.remove());

    el.querySelector("#dp-sp-translate-tokens").addEventListener("change", function () {
        s.translateMaxTokens = Math.max(0, parseInt(this.value) || 0);
        saveSettings();
    });

    el.querySelector("#dp-sp-genre-mgr").addEventListener("click", () => {
        // 팝업을 지우지 않고 숨긴 뒤, 장르 관리 닫히면 다시 보여주고 장르 목록만 갱신
        el.classList.add("dp-hidden");
        openGenreManager(() => {
            const sel = el.querySelector("#dp-sp-genre");
            const prevVal = sel.value;
            const sNow = getSettings();
            sel.innerHTML = sNow.genres.map(g => `<option value="${esc(g)}"${g === prevVal ? " selected" : ""}>${esc(g)}</option>`).join("");
            if (!sNow.genres.includes(prevVal)) sel.value = sNow.genres[0];
            el.classList.remove("dp-hidden");
        });
    });

    // ── 프리셋 ──
    el.querySelector("#dp-sp-preset").addEventListener("change", function () {
        // 선택 상태를 즉시 저장 → 다음에 팝업 열 때도 이 프리셋이 계속 선택되어 있음
        s.lastPresetId = this.value || null;
        saveSettings();

        const preset = s.presets.find(p => p.id === this.value);
        if (!preset) return;
        el.querySelector("#dp-sp-genre").value = preset.genre;
        currentMode = preset.writingMode;
        el.querySelectorAll("#dp-sp-mode-group .dp-mode-btn").forEach(b => b.classList.toggle("active", b.dataset.mode === preset.writingMode));
        el.querySelector("#dp-sp-inst").value = preset.instruction || "";
        if (s.autoSaveInstruction) s.lastInstruction = preset.instruction || "";
        el.querySelector("#dp-sp-tokens").value = preset.maxTokens ?? 500;
        formalitySlider.value = preset.toneFormality ?? 50;
        playfulnessSlider.value = preset.tonePlayfulness ?? 50;
        refreshToneLabels();
        currentLang = preset.outputLang || "ko";
        el.querySelectorAll(".dp-lang-btn").forEach(b => b.classList.toggle("active", b.dataset.lang === currentLang));
        currentPerson = preset.person || "1st";
        el.querySelectorAll("#dp-sp-person-group .dp-person-btn").forEach(b => b.classList.toggle("active", b.dataset.person === currentPerson));
        el.querySelector("#dp-sp-name-row").style.display = currentPerson === "3rd" ? "" : "none";
        el.querySelector("#dp-sp-name").value = preset.person3rdName || "";
        // 시제 복원
        currentTense = preset.tense || "present";
        el.querySelectorAll("#dp-sp-tense-group .dp-person-btn").forEach(b => b.classList.toggle("active", b.dataset.tense === currentTense));
        // 길이 복원
        if (preset.lengthMode) {
            currentLength = preset.lengthMode;
            const isCustom = currentLength.startsWith("custom:");
            el.querySelectorAll(".dp-length-btn").forEach(b =>
                b.classList.toggle("active", isCustom ? b.dataset.len === "custom" : b.dataset.len === currentLength)
            );
            const customRow = el.querySelector("#dp-sp-custom-len-row");
            if (isCustom) {
                const n = currentLength.split(":")[1];
                customRow.style.display = "flex";
                el.querySelector("#dp-sp-custom-len").value = n;
                s.customCharLimit = parseInt(n) || 50;
            } else {
                customRow.style.display = "none";
            }
        }

        // ★ 프리셋의 모든 값을 즉시 "현재 설정"으로도 저장
        //   → 팝업을 그냥 닫아버려도(대필 생성 안 눌러도) 이 프리셋 값이 그대로 유지됨
        s.selectedGenre = s.genres.indexOf(preset.genre);
        if (s.selectedGenre < 0) s.selectedGenre = 0;
        s.writingMode = currentMode;
        s.maxTokens = preset.maxTokens ?? s.maxTokens;
        s.toneFormality = preset.toneFormality ?? s.toneFormality;
        s.tonePlayfulness = preset.tonePlayfulness ?? s.tonePlayfulness;
        s.outputLang = currentLang;
        s.person = currentPerson;
        s.person3rdName = preset.person3rdName || "";
        s.lengthMode = currentLength;
        s.tense = currentTense;
        saveSettings();
    });

    // 현재 팝업 상태를 프리셋 필드 형태로 수집 (저장/수정 공용)
    const collectPresetFields = () => ({
        genre: el.querySelector("#dp-sp-genre").value,
        writingMode: currentMode,
        instruction: el.querySelector("#dp-sp-inst").value.trim(),
        maxTokens: Math.max(0, parseInt(el.querySelector("#dp-sp-tokens").value) || 0),
        toneFormality: parseInt(formalitySlider.value),
        tonePlayfulness: parseInt(playfulnessSlider.value),
        outputLang: currentLang,
        person: currentPerson,
        person3rdName: el.querySelector("#dp-sp-name").value.trim(),
        lengthMode: currentLength,
        tense: currentTense,
    });

    // 💾 저장 — 선택된 프리셋에 현재 설정을 덮어씀 (이름은 그대로 유지)
    // 프리셋 버튼 클릭 후 잠깐 뜨는 완료 메시지
    let presetMsgTimer = null;
    const showPresetMsg = (text) => {
        const msgEl = el.querySelector("#dp-sp-preset-msg");
        if (!msgEl) return;
        clearTimeout(presetMsgTimer);
        msgEl.textContent = text;
        msgEl.classList.add("show");
        presetMsgTimer = setTimeout(() => msgEl.classList.remove("show"), 1600);
    };

    el.querySelector("#dp-sp-preset-save").addEventListener("click", () => {
        const sel = el.querySelector("#dp-sp-preset");
        if (!sel.value) {
            alert("덮어쓸 프리셋을 먼저 선택해 주세요. 새로 만들려면 + 버튼을 눌러주세요.");
            return;
        }
        const idx = s.presets.findIndex(p => p.id === sel.value);
        if (idx < 0) return;
        const presetId = sel.value;
        const name = s.presets[idx].name;
        s.presets[idx] = { id: presetId, name, ...collectPresetFields() };
        s.lastPresetId = presetId;
        saveSettings();
        sel.innerHTML = presetOptionsHtml(s.presets, s.lastPresetId);
        sel.value = presetId; // 선택 유지
        showPresetMsg(`✅ "${name}" 저장 완료!`);
    });

    // ➕ 새로 만들기 — 이름 입력받아 현재 설정을 새 프리셋으로 추가
    el.querySelector("#dp-sp-preset-new").addEventListener("click", () => {
        const name = prompt("새 프리셋 이름:");
        if (!name?.trim()) return;
        const preset = { id: `${Date.now()}`, name: name.trim(), ...collectPresetFields() };
        s.presets.push(preset);
        s.lastPresetId = preset.id;
        saveSettings();
        const sel = el.querySelector("#dp-sp-preset");
        sel.innerHTML = presetOptionsHtml(s.presets, s.lastPresetId);
        sel.value = preset.id;
        showPresetMsg(`✅ "${preset.name}" 새 프리셋 생성 완료!`);
    });

    el.querySelector("#dp-sp-preset-del").addEventListener("click", () => {
        const sel = el.querySelector("#dp-sp-preset");
        if (!sel.value) { alert("삭제할 프리셋을 선택해 주세요."); return; }
        const preset = s.presets.find(p => p.id === sel.value);
        if (!preset) return;
        if (!confirm(`"${preset.name}" 프리셋을 삭제할까요?`)) return;
        s.presets = s.presets.filter(p => p.id !== sel.value);
        if (s.lastPresetId === sel.value) s.lastPresetId = null;
        saveSettings();
        sel.innerHTML = presetOptionsHtml(s.presets, s.lastPresetId);
        showPresetMsg(`🗑️ "${preset.name}" 삭제됨`);
    });

    el.querySelector("#dp-sp-go").addEventListener("click", async () => {
        const selGenre = el.querySelector("#dp-sp-genre").value;
        const inst = el.querySelector("#dp-sp-inst").value.trim();
        const umVal = el.querySelector("#dp-sp-usermsg").value.trim();
        const tokens = Math.max(0, parseInt(el.querySelector("#dp-sp-tokens").value) || 0);
        const tone = { formality: parseInt(formalitySlider.value), playfulness: parseInt(playfulnessSlider.value) };
        const name3rd = el.querySelector("#dp-sp-name").value.trim();

        // ★ 방금 고른 설정을 "마지막으로 사용한 설정"으로 영구 저장
        //   → 다음에 팝업 열 때 프리셋 선택했던 대로, 혹은 바꾼 대로 그대로 유지됨
        s.selectedGenre = s.genres.indexOf(selGenre);
        if (s.selectedGenre < 0) s.selectedGenre = 0;
        s.writingMode = currentMode;
        s.maxTokens = tokens;
        s.toneFormality = tone.formality;
        s.tonePlayfulness = tone.playfulness;
        s.outputLang = currentLang;
        s.person = currentPerson;
        s.person3rdName = name3rd;
        s.lengthMode = currentLength;
        s.tense = currentTense;
        s.multiCount = currentMultiCount;
        s.lastPresetId = el.querySelector("#dp-sp-preset").value || null;
        if (s.autoSaveInstruction) s.lastInstruction = inst;
        saveSettings();

        el.remove();
        if (currentMultiCount === 3) {
            await runGenerateMulti(3, inst, currentMode, selGenre, tokens, tone, currentLang, currentPerson, name3rd, currentLength, currentTense, umVal);
        } else {
            await runGenerate(inst, currentMode, selGenre, tokens, tone, currentLang, currentPerson, name3rd, currentLength, currentTense, umVal);
        }
    });
}

function triggerGenerate() {
    const s = getSettings();
    if (s.quickMode) {
        quickGenerate();
    } else {
        showSettingsPopup();
    }
}

async function quickGenerate() {
    const s = getSettings();
    // 실행 이후 옵션을 켜도 이미 생성 중이던 글을 갑자기 보내지 않는다.
    const autoSend = s.quickMode && s.quickAutoSend;
    const sendTa = document.getElementById("send_textarea");
    const um = sendTa?.value?.trim() || "";
    const inst = s.autoSaveInstruction ? (s.lastInstruction || "") : "";
    const genre = s.genres[s.selectedGenre] ?? s.genres[0] ?? NONE_GENRE;
    const tone = { formality: s.toneFormality ?? 50, playfulness: s.tonePlayfulness ?? 50 };
    const person = s.person || "1st";
    const name3rd = s.person3rdName || "";
    const lm = s.lengthMode || "normal";
    const tn = s.tense || "present";
    const lang = s.outputLang || "";
    const mode = s.writingMode || "continue";

    const operation = beginGeneration();
    showQuickToast();
    try {
        const result = await generate(inst, mode, genre, tone, lang, person, name3rd, lm, tn, null, um, operation);
        if (!isGenerationCurrent(operation)) return;
        hideQuickToast();
        const entry = { result, instruction: inst, mode, genre, tone, outputLang: lang, person, person3rdName: name3rd, lengthMode: lm, tense: tn, userMessage: um, inputSnapshot: operation.inputSnapshot, chatKey: operation.chatKey };
        const currentInput = document.getElementById("send_textarea");
        if (!currentInput || currentInput.value !== operation.inputSnapshot) {
            entry.inputChanged = true;
            pushHistory(entry);
            showResult(entry);
        } else {
            // textarea.value는 CRLF/CR을 LF로 정규화한다. 줄바꿈 차이를 사용자 편집으로 오인하지 않는다.
            const expectedInput = (um ? `${um}\n${result}` : (operation.inputSnapshot ? `${operation.inputSnapshot}\n${result}` : result)).replace(/\r\n?/g, "\n");
            if (insertDraftToInput(result, entry) && autoSend && result.trim()) {
                await sendQuickDraft(operation, expectedInput);
            }
        }
    } catch (e) {
        if (!isGenerationCurrent(operation) || e.name === "AbortError") return;
        hideQuickToast();
        showError(e.message || "생성 실패. ST API 연결 상태를 확인해 주세요.");
    } finally {
        finishGeneration(operation);
    }
}

function notifyQuickSendSkipped(reason) {
    const message = `${reason} 대필 결과는 입력창에서 확인해 주세요.`;
    console.warn("[한마디] 자동 전송 보류:", reason);
    if (typeof window.toastr?.warning === "function") window.toastr.warning(message, "한마디 자동 전송");
    else showError(message);
}

async function sendQuickDraft(operation, expectedInput) {
    // 입력 이벤트/포커스 처리가 끝난 뒤 실제 ST 상태를 확인한다. 클릭은 한 번만 실행한다.
    for (let attempt = 0; attempt <= 20; attempt++) {
        await new Promise(resolve => setTimeout(resolve, attempt === 0 ? 0 : 100));
        const s = getSettings();
        const input = document.getElementById("send_textarea");
        if (!isGenerationCurrent(operation) || !s.quickMode || !s.quickAutoSend) return;
        if (!input || input.value !== expectedInput || !input.value.trim()) {
            notifyQuickSendSkipped("입력창 내용이 변경되어 자동 전송하지 않았습니다.");
            return;
        }
        const button = document.getElementById("send_but");
        const busy = stIsGenerating?.()
            || document.body?.dataset.generating === "true"
            || document.body?.dataset.swiping === "true"
            || document.getElementById("form_sheld")?.classList.contains("isExecutingCommandsFromChatInput");
        if (busy || button?.disabled || button?.getAttribute("aria-disabled") === "true") {
            if (attempt < 20) continue;
            notifyQuickSendSkipped("SillyTavern이 다른 작업 중이거나 전송 버튼이 비활성화되어 자동 전송하지 못했습니다.");
            return;
        }
        if (getCtx().onlineStatus === "no_connection") {
            notifyQuickSendSkipped("현재 채팅의 API 연결이 끊겨 자동 전송하지 못했습니다.");
            return;
        }
        if (!button) {
            notifyQuickSendSkipped("SillyTavern 전송 버튼을 찾을 수 없습니다.");
            return;
        }
        // 테마/앱에서 버튼을 숨겨도 전송할 수 있다. ST 전송 처리와 확장 클릭 핸들러를 그대로 거친다.
        button.click();
        return;
    }
}

// ─────────────────────────────────────────────────────────────────────────────
//  Injection
// ─────────────────────────────────────────────────────────────────────────────

let wandDone  = false;
let panelDone = false;

function buildPanelHtml() {
    const s = getSettings();
    return `
<div class="inline-drawer">
    <div class="inline-drawer-toggle inline-drawer-header">
        <b>✍️ 한마디</b>
        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
    </div>
    <div class="inline-drawer-content">
        <div id="dp-panel" class="dp-panel ${tc()}">

            <div class="dp-row">
                <label class="dp-label">퀵 모드</label>
                <div class="dp-genre-row">
                    <label class="dp-toggle" title="켜시면 버튼 한 번으로 바로 대필을 생성합니다.">
                        <input type="checkbox" id="dp-panel-quickmode">
                        <span class="dp-toggle-slider"></span>
                    </label>
                    <span class="dp-hint" style="margin-left:8px;"><i class="fa-solid fa-pen-nib"></i> 버튼으로 바로 생성합니다. 설정은 <i class="fa-solid fa-palette"></i> 버튼을 눌러 주세요.</span>
                </div>
            </div>

            <div class="dp-row" id="dp-panel-autosend-row">
                <label class="dp-label" for="dp-panel-autosend">퀵 모드 대필 후 자동 전송</label>
                <div class="dp-genre-row">
                    <label class="dp-toggle" title="퀵 모드 대필 결과를 입력창에 넣고 바로 전송합니다.">
                        <input type="checkbox" id="dp-panel-autosend" aria-describedby="dp-panel-autosend-hint" ${s.quickMode ? "" : "disabled"}>
                        <span class="dp-toggle-slider"></span>
                    </label>
                    <span class="dp-hint" id="dp-panel-autosend-hint" style="margin-left:8px;"></span>
                </div>
            </div>

            <div class="dp-row">
                <label class="dp-label">AI에게 보낼 최근 메시지</label>
                <div class="dp-bg-count-row">
                    <input id="dp-panel-bgcount" type="number" class="dp-input dp-bg-count-input" min="1" max="100" step="1" value="${s.bgMessageCount}">
                    <span>개</span>
                </div>
                <div class="dp-hint" style="margin-top:4px;">한마디는 항상 캐릭터 설명 + 페르소나 + 지정하신 최근 메시지만 전송합니다. 전체 히스토리·로어북·시스템 프롬프트·프리셋 지침은 전송하지 않습니다.</div>
            </div>

            <div class="dp-row">
                <label class="dp-label">대필 버튼 아이콘</label>
                <div class="dp-icon-picker" id="dp-pen-icons">
                    <div class="dp-icon-opt" data-icon="fa-pen-nib"><i class="fa-solid fa-pen-nib"></i></div>
                    <div class="dp-icon-opt" data-icon="fa-pen-fancy"><i class="fa-solid fa-pen-fancy"></i></div>
                    <div class="dp-icon-opt" data-icon="fa-pen"><i class="fa-solid fa-pen"></i></div>
                    <div class="dp-icon-opt" data-icon="fa-pencil"><i class="fa-solid fa-pencil"></i></div>
                    <div class="dp-icon-opt" data-icon="e-pencil">✏️</div>
                    <div class="dp-icon-opt" data-icon="e-memo">📝</div>
                    <div class="dp-icon-opt" data-icon="e-pen">🖊️</div>
                    <div class="dp-icon-opt" data-icon="e-brush">🖌️</div>
                    <div class="dp-icon-opt" data-icon="e-writing">✍️</div>
                    <div class="dp-icon-opt" data-icon="e-speech">💬</div>
                </div>
                <div class="dp-color-picker" id="dp-pen-colors">
                    <div class="dp-color-dot" data-color="inherit" style="background:var(--SmartThemeBodyColor,#bbb)"></div>
                    <div class="dp-color-dot" data-color="rainbow" style="background:linear-gradient(135deg,#FF6B6B,#FFD93D,#6BCB77,#4D96FF)"></div>
                    <div class="dp-color-dot" data-color="pink-purple" style="background:linear-gradient(135deg,#f472b6,#a78bfa)"></div>
                    <div class="dp-color-dot" data-color="coral" style="background:linear-gradient(135deg,#FF6B6B,#ff8e53)"></div>
                    <div class="dp-color-dot" data-color="mint-blue" style="background:linear-gradient(135deg,#34d399,#3b82f6)"></div>
                    <div class="dp-color-dot" data-color="blue" style="background:#4D96FF"></div>
                    <div class="dp-color-dot" data-color="red" style="background:#e74c3c"></div>
                    <div class="dp-color-dot" data-color="black" style="background:#222"></div>
                    <div class="dp-color-dot" data-color="navy" style="background:#1e3a5f"></div>
                    <div class="dp-color-dot" data-color="gray" style="background:#888"></div>
                </div>
            </div>

            <div class="dp-row">
                <label class="dp-label">설정 버튼 아이콘 <span class="dp-hint">(퀵 모드)</span></label>
                <div class="dp-icon-picker" id="dp-set-icons">
                    <div class="dp-icon-opt" data-icon="fa-palette"><i class="fa-solid fa-palette"></i></div>
                    <div class="dp-icon-opt" data-icon="fa-gear"><i class="fa-solid fa-gear"></i></div>
                    <div class="dp-icon-opt" data-icon="fa-sliders"><i class="fa-solid fa-sliders"></i></div>
                    <div class="dp-icon-opt" data-icon="fa-wand-magic-sparkles"><i class="fa-solid fa-wand-magic-sparkles"></i></div>
                    <div class="dp-icon-opt" data-icon="e-palette">🎨</div>
                    <div class="dp-icon-opt" data-icon="e-gear">⚙️</div>
                    <div class="dp-icon-opt" data-icon="e-sparkles">✨</div>
                    <div class="dp-icon-opt" data-icon="e-wrench">🔧</div>
                    <div class="dp-icon-opt" data-icon="e-magic">🪄</div>
                    <div class="dp-icon-opt" data-icon="e-crystal">🔮</div>
                </div>
                <div class="dp-color-picker" id="dp-set-colors">
                    <div class="dp-color-dot" data-color="inherit" style="background:var(--SmartThemeBodyColor,#bbb)"></div>
                    <div class="dp-color-dot" data-color="rainbow" style="background:linear-gradient(135deg,#FF6B6B,#FFD93D,#6BCB77,#4D96FF)"></div>
                    <div class="dp-color-dot" data-color="pink-purple" style="background:linear-gradient(135deg,#f472b6,#a78bfa)"></div>
                    <div class="dp-color-dot" data-color="coral" style="background:linear-gradient(135deg,#FF6B6B,#ff8e53)"></div>
                    <div class="dp-color-dot" data-color="mint-blue" style="background:linear-gradient(135deg,#34d399,#3b82f6)"></div>
                    <div class="dp-color-dot" data-color="blue" style="background:#4D96FF"></div>
                    <div class="dp-color-dot" data-color="red" style="background:#e74c3c"></div>
                    <div class="dp-color-dot" data-color="black" style="background:#222"></div>
                    <div class="dp-color-dot" data-color="navy" style="background:#1e3a5f"></div>
                    <div class="dp-color-dot" data-color="gray" style="background:#888"></div>
                </div>
            </div>

            <div class="dp-row">
                <button id="dp-panel-promptview" class="dp-btn dp-prompt-view-btn"><i class="fa-solid fa-file-lines"></i> 주입 프롬프트 보기</button>
            </div>

            <div class="dp-row">
                <label class="dp-label">연결 프로필</label>
                <div class="dp-genre-row">
                    <select id="dp-panel-profile" class="dp-select">
                        <option value="">현재 활성 프로필 사용</option>
                    </select>
                    <button id="dp-panel-profile-refresh" class="dp-btn dp-btn-sm" title="프로필 목록 새로고침">
                        <i class="fa-solid fa-rotate"></i>
                    </button>
                </div>
                <span class="dp-hint">선택하신 프로필로 대필 요청만 독립적으로 실행합니다. 현재 연결 프로필·프리셋과 화면 상태는 변경되지 않습니다.</span>
            </div>

        </div>
    </div>
</div>`;
}

async function populateProfileSelect(preserveCurrent = true) {
    const sel = document.getElementById("dp-panel-profile");
    if (!sel) return;
    const s = getSettings();
    const keep = preserveCurrent ? (sel.value || s.profileId) : "";

    sel.innerHTML = `<option value="">현재 활성 프로필 사용</option>`;
    try {
        if (!stConnectionRequest || typeof stConnectionRequest.getSupportedProfiles !== "function") {
            throw new Error("ConnectionManagerRequestService를 찾을 수 없음");
        }
        const profiles = stConnectionRequest.getSupportedProfiles();
        console.log("[한마디] 사용 가능한 전용 프로필:", profiles.map(p => ({ id: p.id, name: p.name })));
        if (!profiles.length) {
            console.warn("[한마디] 프로필 목록이 비어있음 — ST의 '연결 프로필(Connection Profiles)' 기능이 켜져 있고 프로필이 저장되어 있는지 확인한마디.");
        }
        for (const profile of profiles) {
            if (!profile?.id || !profile?.name) continue;
            const opt = document.createElement("option");
            opt.value = profile.id;
            opt.textContent = profile.name;
            sel.appendChild(opt);
        }

        // v2.1.1까지는 프로필 이름을 저장했으므로 최초 1회 ID로 안전하게 변환
        let selectedId = keep;
        if (!selectedId && s.profileName) {
            selectedId = profiles.find(p => p.name === s.profileName)?.id || "";
            if (selectedId) {
                s.profileId = selectedId;
                s.profileName = "";
                saveSettings();
            }
        }
        sel.value = selectedId && [...sel.options].some(o => o.value === selectedId) ? selectedId : "";
    } catch (e) {
        console.warn("[한마디] 프로필 목록 조회 실패:", e.message, e);
    }
}

function syncQuickAutoSendToggle() {
    const s = getSettings();
    const toggle = document.getElementById("dp-panel-autosend");
    if (toggle) {
        toggle.disabled = !s.quickMode;
        toggle.checked = s.quickMode && s.quickAutoSend;
    }
    document.getElementById("dp-panel-autosend-row")?.classList.toggle("dp-option-disabled", !s.quickMode);
    const hint = document.getElementById("dp-panel-autosend-hint");
    if (hint) hint.textContent = s.quickMode
        ? "켜시면 대필 완료 후 바로 전송합니다. 끄시면 입력창에만 삽입합니다."
        : "퀵 모드를 켜야 설정할 수 있습니다. 현재는 자동 전송하지 않습니다.";
}

function injectPanel() {
    if (panelDone) return;
    const target = document.getElementById("extensions_settings");
    if (!target) return;
    target.insertAdjacentHTML("beforeend", buildPanelHtml());
    panelDone = true;

    // 퀵 모드 토글
    const qmToggle = document.getElementById("dp-panel-quickmode");
    if (qmToggle) {
        const s = getSettings();
        qmToggle.checked = s.quickMode;
        qmToggle.addEventListener("change", () => {
            s.quickMode = qmToggle.checked;
            saveSettings();
            syncQuickAutoSendToggle();
            updateWandMode();
        });
    }
    syncQuickAutoSendToggle();
    const autoSendToggle = document.getElementById("dp-panel-autosend");
    autoSendToggle?.addEventListener("change", () => {
        const s = getSettings();
        if (s.quickMode) {
            s.quickAutoSend = autoSendToggle.checked;
            saveSettings();
        }
        syncQuickAutoSendToggle();
        updateWandMode();
    });

    // 대필 전용 요청에 직접 넣을 최근 메시지 수
    const bgCountInput = document.getElementById("dp-panel-bgcount");
    if (bgCountInput) {
        const s0 = getSettings();
        const saveBgCount = () => {
            const value = Math.max(1, Math.min(100, parseInt(bgCountInput.value, 10) || 8));
            bgCountInput.value = value;
            s0.bgMessageCount = value;
            saveSettings();
        };
        bgCountInput.addEventListener("change", saveBgCount);
        bgCountInput.addEventListener("blur", saveBgCount);
    }

    // 주입 프롬프트 보기
    document.getElementById("dp-panel-promptview")?.addEventListener("click", showPromptViewer);

    // 아이콘 커스터마이즈
    const s = getSettings();
    function setupPicker(containerId, settingKey, onApply) {
        const container = document.getElementById(containerId);
        if (!container) return;
        container.querySelectorAll(".dp-icon-opt, .dp-color-dot").forEach(el => {
            const val = el.dataset.icon || el.dataset.color;
            if (val === s[settingKey]) el.classList.add("dp-sel");
            el.addEventListener("click", () => {
                container.querySelectorAll(".dp-icon-opt, .dp-color-dot").forEach(e => e.classList.remove("dp-sel"));
                el.classList.add("dp-sel");
                s[settingKey] = val;
                saveSettings();
                refreshWandIcons();
            });
        });
    }
    setupPicker("dp-pen-icons", "penIcon");
    setupPicker("dp-pen-colors", "penColor");
    setupPicker("dp-set-icons", "settingsIcon");
    setupPicker("dp-set-colors", "settingsColor");

    populateProfileSelect();
    // ST 슬래시커맨드 등록이 약간 늦게 끝나는 경우를 대비한 재시도
    setTimeout(() => populateProfileSelect(), 2000);
    console.log("[한마디] ✅ 패널 주입 완료");
}

function injectWand() {
    if (wandDone || document.getElementById("dp-wand")) { wandDone = true; updateWandMode(); return; }
    const s = getSettings();
    const btn = document.createElement("div");
    btn.id = "dp-wand"; btn.className = "dp-wand"; btn.title = "한마디 — 인풋 대필";
    btn.innerHTML = renderIconHtml(s.penIcon, s.penColor);
    btn.addEventListener("click", triggerGenerate);
    for (const sel of ["#leftSendForm","#extensionsSendButton","#send_form","#rightSendForm"]) {
        const el = document.querySelector(sel);
        if (el) { el.appendChild(btn); wandDone = true; console.log(`[한마디] ✅ 완드 버튼 → ${sel}`); updateWandMode(); return; }
    }
}

function refreshWandIcons() {
    const s = getSettings();
    const wand = document.getElementById("dp-wand");
    if (wand) wand.innerHTML = renderIconHtml(s.penIcon, s.penColor);
    const settingsBtn = document.getElementById("dp-wand-settings");
    if (settingsBtn) settingsBtn.innerHTML = renderIconHtml(s.settingsIcon, s.settingsColor);
}

function updateWandMode() {
    const s = getSettings();
    const wand = document.getElementById("dp-wand");
    if (!wand) return;
    let settingsBtn = document.getElementById("dp-wand-settings");
    if (s.quickMode) {
        wand.title = s.quickAutoSend ? "한마디 — 바로 대필 후 자동 전송" : "한마디 — 바로 대필";
        if (!settingsBtn) {
            settingsBtn = document.createElement("div");
            settingsBtn.id = "dp-wand-settings";
            settingsBtn.className = "dp-wand dp-wand-settings";
            settingsBtn.title = "한마디 — 대필 설정";
            settingsBtn.innerHTML = renderIconHtml(s.settingsIcon, s.settingsColor);
            settingsBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                showSettingsPopup();
            });
            wand.parentElement.insertBefore(settingsBtn, wand);
        }
    } else {
        wand.title = "한마디 — 인풋 대필";
        if (settingsBtn) settingsBtn.remove();
    }
}

function tryInject() {
    if (!wandDone)  injectWand();
    if (!panelDone) injectPanel();
}

// ─────────────────────────────────────────────────────────────────────────────
//  Init
// ─────────────────────────────────────────────────────────────────────────────

jQuery(async () => {
    console.log("[한마디] 확장 로드 시작");

    try {
        const m = await import("../../../../script.js");
        stGenerateRaw = m.generateRaw ?? null;
        stIsGenerating = m.isGenerating ?? null;
        stSave     = m.saveSettingsDebounced ?? null;
        stGetCtx   = m.getContext ?? null;
    } catch (e) { console.warn("[한마디] script.js import 실패:", e.message); }

    try {
        const m = await import("../../../extensions.js");
        stSettings = m.extension_settings ?? null;
    } catch (e) { stSettings = window.extension_settings ?? null; }

    try {
        const m = await import("../../../power-user.js");
        stPowerUser = m.power_user ?? null;
    } catch (e) { stPowerUser = window.power_user ?? null; }

    try {
        const m = await import("../../shared.js");
        stConnectionRequest = m.ConnectionManagerRequestService ?? null;
    } catch (e) { console.warn("[한마디] 전용 연결 프로필 요청 모듈 import 실패:", e.message); }

    const stApi = window.SillyTavern?.getContext?.();
    stGenerateRaw ??= window.generateRaw        ?? stApi?.generateRaw ?? null;
    stConnectionRequest ??= stApi?.ConnectionManagerRequestService ?? null;
    stSave      ??= window.saveSettingsDebounced ?? stApi?.saveSettingsDebounced ?? null;
    stGetCtx    ??= window.getContext            ?? (window.SillyTavern?.getContext?.bind(window.SillyTavern)) ?? null;
    stSettings  ??= window.extension_settings    ?? stApi?.extensionSettings ?? null;
    stPowerUser ??= window.power_user            ?? stApi?.powerUserSettings ?? null;

    const chatEvents = stApi?.eventTypes ?? stApi?.event_types;
    if (stApi?.eventSource && chatEvents?.CHAT_CHANGED) {
        stApi.eventSource.on(chatEvents.CHAT_CHANGED, handleDraftChatChanged);
    }

    tryInject();

    const observer = new MutationObserver(() => { tryInject(); syncTheme(); });
    observer.observe(document.body, { childList:true, subtree:true, attributes:true, attributeFilter:["class","style"] });

    const poll = setInterval(() => {
        tryInject();
        if (wandDone && panelDone) { clearInterval(poll); }
    }, 500);
    setTimeout(() => clearInterval(poll), 60000);

    // 이벤트

    $(document)
        .on("change", "#dp-panel-profile", function () {
            const s = getSettings();
            s.profileId = this.value || "";
            s.profileName = "";
            saveSettings();
        })
        .on("click", "#dp-panel-profile-refresh", function () {
            populateProfileSelect();
        });

    console.log("[한마디] 초기화 완료");
});
