// Character voices ("full cast"): finds who speaks each line of dialogue and gives every character their own
// voice, the same one all through the book. Rule based (speech verbs, names, he/she, turn taking), so it costs
// nothing and runs the same in the browser (building the cast list) and on the cloud narrator (reading).

export type Gender = "f" | "m" | "?";

export interface Span {
  text: string;
  /** Spoken dialogue (inside quotation marks). */
  quote: boolean;
  /** Display name of who says it, when known. Only set on quotes. */
  speaker?: string;
}

export interface CastMember {
  name: string;
  voice: string;
  gender: Gender;
  lines: number;
}

export interface BookCast {
  enabled: boolean;
  members: CastMember[];
  /** Voices for speakers who aren't in the list, by he or she, and when nobody can tell. */
  femaleVoice: string;
  maleVoice: string;
  otherVoice: string;
  /** How to say names the voice gets wrong, as sound-alike spellings ("Siobhan" -> "shi-vawn"). Used even with the cast off. */
  pronounce?: Pronunciation[];
}

export interface Pronunciation {
  word: string;
  say: string;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Swaps each listed word for its sound-alike spelling before the voice reads it (whole words, any case, keeping a
 * possessive "'s"). The text shown in read-along stays as the book has it.
 */
export function applyPronunciations(text: string, list: Pronunciation[] | undefined): string {
  if (!list?.length) return text;
  let out = text;
  // Longest first, so "Kaer Vhaldris" wins over "Kaer".
  for (const { word, say } of [...list].sort((a, b) => b.word.length - a.word.length)) {
    if (!word.trim() || !say.trim()) continue;
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(word.trim())}(?![\\p{L}\\p{N}])`, "giu");
    out = out.replace(re, say.trim());
  }
  return out;
}

const FEMALE_VOICES = ["af_bella", "bf_emma", "af_nicole", "af_sarah", "bf_isabella", "af_sky", "af_nova", "bf_alice", "af_river", "bf_lily", "af_jessica", "af_kore", "af_aoede", "af_alloy"];
const MALE_VOICES = ["am_michael", "bm_george", "am_adam", "bm_lewis", "am_eric", "bm_daniel", "am_liam", "am_onyx", "bm_fable", "am_echo", "am_puck", "am_fenrir"];
/** Every English Kokoro-82M v1.0 voice the cast picker offers. */
export const CAST_VOICES = [
  { id: "af_heart", name: "Heart", accent: "American", gender: "f" },
  ...FEMALE_VOICES.map((id) => ({ id, name: cap(id.slice(3)), accent: id[0] === "b" ? "British" : "American", gender: "f" })),
  ...MALE_VOICES.map((id) => ({ id, name: cap(id.slice(3)), accent: id[0] === "b" ? "British" : "American", gender: "m" })),
] as const;

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const SAY =
  "said|says|asked|asks|replied|replies|answered|answers|whispered|shouted|cried|called|muttered|murmured|added|continued|exclaimed|began|repeated|snapped|laughed|sighed|explained|insisted|demanded|yelled|screamed|growled|breathed|returned|observed|remarked|interrupted|agreed|protested|retorted|admitted|declared|suggested|told|went on|groaned|hissed|stammered|mumbled|pleaded|urged|warned|announced|wondered|thought|spoke|called out";
const TITLES = "Mr|Mrs|Ms|Miss|Dr|Sir|Lady|Lord|Captain|Professor|Aunt|Uncle|Madame|Monsieur|Mister|Mistress|Father|Mother|Sister|Brother|Prince|Princess|King|Queen|Colonel|Major|Count|Countess";
// "the Hatter" and "the March Hare" count too: an optional "the", a title, then up to three capitalised words.
const NAME = `(?:[Tt]he\\s+)?(?:(?:${TITLES})\\.?\\s+)?[A-Z][a-z'’\\-]+(?:\\s+[A-Z][a-z'’\\-]+){0,2}`;
const NOT_NAMES = new Set(
  "however besides indeed meanwhile yet though although upon do did does is are was were have has had can could will would shall should may might must let come go look dear good poor oh ah why sure certainly perhaps instead nay aye he she i it they we you the a an but and then so there this that his her what why how when where yes no oh well now one some all if as at in on of to for with not my your our their its who which here after before while just still even only once again perhaps maybe nobody somebody everyone someone something nothing chapter part book".split(
    " ",
  ),
);
// Common first names: a strong hint for gender when a book uses he and she loosely around a speaker.
const FEMALE_FIRST = new Set(
  "elizabeth jane mary anne ann anna emma catherine kitty lydia charlotte margaret marianne elinor fanny harriet jo meg beth amy alice dorothy sarah sara emily hermione ginny luna lily rose rosa ruth helen ellen eleanor isabella isabel jessica laura lucy louisa julia maria marie martha clara katherine kate susan grace hannah jenny joan judith esther rebecca rachel leah violet daisy diana georgiana caroline sophia sophie olivia ava mia chloe zoe nora claire scarlett hazel ivy ella matilda agnes beatrice bella cecily edith elsie eva evelyn florence frances gwen hester iris irene josephine june lilian lillian mabel maggie marilla molly nancy nell pearl polly sylvia tess winifred wendy arya sansa cersei katniss bridget penelope daphne eloise francesca hyacinth".split(" "),
);
const MALE_FIRST = new Set(
  "john james william george charles henry edward thomas robert richard harry ron fred tom tim jim jack joe sam peter paul mark david michael daniel arthur albert alfred frederick frank fitzwilliam edmund edgar heathcliff hareton hindley linton oliver philip pip joseph matthew andrew stephen simon luke adam benjamin ben bill bob dick ned ted walter wilfred hugh ralph roger rupert sherlock watson holmes dorian basil victor hamlet romeo gandalf frodo bilbo sirius remus severus draco neville albus jon tyrion jaime bran rob robb ned anthony colin benedict gregory simon".split(" "),
);

function firstNameGender(name: string): Gender {
  const first = bareName(name).split(/\s+/)[0];
  if (FEMALE_FIRST.has(first)) return "f";
  if (MALE_FIRST.has(first)) return "m";
  return "?";
}

const MALE_TITLES = /^(mr|sir|lord|uncle|monsieur|mister|father|brother|prince|king|colonel|major|count)\b/i;
const FEMALE_TITLES = /^(mrs|ms|miss|lady|aunt|madame|mistress|mother|sister|princess|queen|countess)\b/i;

const AFTER_SAY_NAME = new RegExp(`^[\\s,;:—–-]*(?:${SAY})\\s+(${NAME})`);
const AFTER_NAME_SAY = new RegExp(`^[\\s,;:—–-]*(${NAME})\\s+(?:[a-z]+ly\\s+)?(?:${SAY})\\b`);
const BEFORE_NAME_SAY = new RegExp(`(${NAME})\\s+(?:[a-z]+ly\\s+)?(?:${SAY})\\b[^.!?"“”]*[,:—–-]?\\s*$`);
const AFTER_SAY_PRONOUN = new RegExp(`^[\\s,;:—–-]*(?:(?:${SAY})\\s+(he|she)|(he|she)\\s+(?:[a-z]+ly\\s+)?(?:${SAY}))\\b`, "i");
const AFTER_THEY = new RegExp(`^[\\s,;:—–-]*(?:(?:${SAY})(?:\\s+out)?\\s+(?:they|we|all|everyone|both)|(?:they|we|all|everyone|both)\\s+(?:[a-z]+ly\\s+)?(?:${SAY}))\\b`, "i");
const LEAD_NAME = new RegExp(`^\\s*(${NAME})\\b`);

function bareName(name: string): string {
  return name
    .replace(new RegExp(`^(?:${TITLES})\\.?\\s+`), "")
    .toLowerCase()
    .replace(/[’']s$/, "")
    .trim();
}

/** Case-free key that keeps Mr. and Mrs. Weasley apart: a gendered title stays as m: or f:. */
export function nameKey(name: string): string {
  const g = titleGender(name);
  return g === "?" ? bareName(name) : `${g}:${bareName(name)}`;
}

/** "Mr. Darcy" and "Darcy" are the same person; "Mr. Weasley" and "Mrs. Weasley" aren't. */
export function sameCharacter(a: string, b: string): boolean {
  if (nameKey(a) === nameKey(b)) return true;
  const ta = titleGender(a);
  const tb = titleGender(b);
  return (ta === "?" || tb === "?") && bareName(a) === bareName(b);
}

function cleanName(raw: string): string | null {
  let words = raw.replace(/[’']s$/, "").trim().split(/\s+/);
  if (words.length > 1 && /^the$/i.test(words[0])) words = words.slice(1);
  if (NOT_NAMES.has(words[0].toLowerCase())) return null;
  // "Harry Then" or "Ron But": stop at the first common word.
  const cut = words.findIndex((w, i) => i > 0 && NOT_NAMES.has(w.toLowerCase()));
  if (cut > 0) words = words.slice(0, cut);
  return words.join(" ");
}

function titleGender(name: string): Gender {
  if (MALE_TITLES.test(name)) return "m";
  if (FEMALE_TITLES.test(name)) return "f";
  return "?";
}

/** Splits a paragraph into narration and quoted speech. A quote left open runs to the end of the paragraph. */
export function splitQuotes(paragraph: string): Span[] {
  const out: Span[] = [];
  const re = /“([^”]*)(?:”|$)|"([^"]*)(?:"|$)/g;
  let last = 0;
  for (let m = re.exec(paragraph); m; m = re.exec(paragraph)) {
    if (m.index > last) out.push({ text: paragraph.slice(last, m.index), quote: false });
    const inner = (m[1] ?? m[2] ?? "").trim();
    if (inner) out.push({ text: inner, quote: true });
    last = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex++;
  }
  if (last < paragraph.length) out.push({ text: paragraph.slice(last), quote: false });
  return out.filter((s) => s.quote || /[A-Za-z0-9]/.test(s.text));
}

/** Per-chapter memory for working out speakers: who spoke last, and the last he and she seen. */
export interface CastState {
  recent: string[];
  lastByGender: Record<"f" | "m", string | undefined>;
  /** The last name seen whose gender isn't known yet. */
  lastName?: string;
  genders: Map<string, Gender>;
}

export function newCastState(genders: Map<string, Gender> = new Map()): CastState {
  return { recent: [], lastByGender: { f: undefined, m: undefined }, genders };
}

function genderOf(name: string, state: CastState): Gender {
  const t = titleGender(name);
  if (t !== "?") return t;
  for (const [k, g] of state.genders) if (g !== "?" && sameCharacter(k, name)) return g;
  return firstNameGender(name);
}

interface Attribution {
  speaker?: string;
  /** he or she used for the speaker, which also hints at their gender. */
  pronoun?: "f" | "m";
}

function attribute(spans: Span[], state: CastState): Attribution {
  const narr = (i: number) => (spans[i] && !spans[i].quote ? spans[i].text : "");
  for (let i = 0; i < spans.length; i++) {
    if (!spans[i].quote) continue;
    const after = narr(i + 1);
    const before = narr(i - 1);
    const m = after.match(AFTER_SAY_NAME) ?? after.match(AFTER_NAME_SAY) ?? before.match(BEFORE_NAME_SAY);
    const name = m && cleanName(m[1]);
    if (name) return { speaker: name };
    const p = after.match(AFTER_SAY_PRONOUN);
    if (p) {
      const g = (p[1] ?? p[2]).toLowerCase() === "she" ? "f" : "m";
      const lead = leadName(spans);
      const candidate = state.lastByGender[g] ?? (lead && genderOf(lead, state) !== (g === "f" ? "m" : "f") ? lead : undefined) ?? state.lastName;
      return { speaker: candidate, pronoun: g };
    }
  }
  // An action beat: "Harry looked up. “...”" makes Harry the speaker.
  const lead = leadName(spans);
  if (lead) return { speaker: lead };
  // Two people taking turns: an untagged line goes to whoever spoke the line before last.
  if (spans.every((s) => s.quote) && state.recent.length >= 2 && !sameCharacter(state.recent[0], state.recent[1])) return { speaker: state.recent[1] };
  return {};
}

/** A quote's own tag, when it has one: a name ("said Ann"), or a group ("they cried") that no one voice should take. */
function ownTag(spans: Span[], i: number): { name?: string; group?: boolean } {
  const narr = (k: number) => (spans[k] && !spans[k].quote ? spans[k].text : "");
  const after = narr(i + 1);
  const m = after.match(AFTER_SAY_NAME) ?? after.match(AFTER_NAME_SAY) ?? narr(i - 1).match(BEFORE_NAME_SAY);
  const name = m ? cleanName(m[1]) : null;
  if (name) return { name };
  return AFTER_THEY.test(after) ? { group: true } : {};
}

function leadName(spans: Span[]): string | undefined {
  if (spans[0].quote) return undefined;
  const lead = spans[0].text.match(LEAD_NAME);
  return (lead && cleanName(lead[1])) || undefined;
}

function rememberNames(text: string, state: CastState) {
  const re = new RegExp(`(?:^|[.!?]\\s+|\\s)(${NAME})`, "g");
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const name = cleanName(m[1]);
    if (!name) continue;
    const g = genderOf(name, state);
    if (g === "f" || g === "m") state.lastByGender[g] = name;
    else state.lastName = name;
  }
}

function learnGender(name: string, g: Gender, state: CastState) {
  if (g === "?" || genderOf(name, state) !== "?") return;
  state.genders.set(nameKey(name), g);
}

/** Splits one paragraph and names the speaker of its quotes. Updates the chapter's state as it goes. */
export function analyzeParagraph(paragraph: string, state: CastState): { spans: Span[]; pronoun?: "f" | "m" } {
  const spans = splitQuotes(paragraph);
  const hasQuote = spans.some((s) => s.quote);
  const a = hasQuote ? attribute(spans, state) : {};
  if (a.speaker) {
    const speaker = a.speaker;
    // Each quote keeps its own tag when it has one ("No room!" they cried. "Plenty!" said Alice.); the rest are the
    // paragraph's speaker.
    spans.forEach((s, i) => {
      if (!s.quote) return;
      const own = ownTag(spans, i);
      s.speaker = own.name ?? (own.group ? undefined : speaker);
    });
    state.recent = [speaker, ...state.recent.filter((n) => !sameCharacter(n, speaker))].slice(0, 4);
    // he or she in the tag, or in the paragraph's own narration, tells us more about who this is.
    const narration = spans.filter((s) => !s.quote).map((s) => s.text).join(" ");
    const she = (narration.match(/\b(she|her|hers|herself)\b/gi) ?? []).length;
    const he = (narration.match(/\b(he|him|his|himself)\b/gi) ?? []).length;
    learnGender(speaker, a.pronoun ?? (she > he ? "f" : he > she ? "m" : "?"), state);
    const g = genderOf(speaker, state);
    if (g === "f" || g === "m") state.lastByGender[g] = speaker;
    else state.lastName = speaker;
  }
  for (const s of spans) if (!s.quote) rememberNames(s.text, state);
  return { spans, pronoun: a.pronoun };
}

export function paragraphsOf(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n|\n/)
    .map((p) => p.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean);
}

/**
 * Builds a book's cast from its chapters' text: everyone who speaks at least twice, most lines first, each with a
 * voice of their own (none shared with the narrator) and a guessed gender from titles and he or she nearby.
 */
export function buildCast(chapterTexts: string[], narratorVoice: string): BookCast {
  const lines = new Map<string, { name: string; n: number; f: number; m: number; forms: Map<string, number> }>();
  const tally = (speaker: string, para: string, pronoun?: "f" | "m") => {
    let key = nameKey(speaker);
    if (!lines.has(key)) {
      // "Darcy" joins "Mr. Darcy" only when there is just one person it could be.
      const matches = [...lines.entries()].filter(([, v]) => sameCharacter(v.name, speaker));
      if (matches.length === 1) key = matches[0][0];
    }
    const e = lines.get(key) ?? { name: speaker, n: 0, f: 0, m: 0, forms: new Map() };
    e.n++;
    e.forms.set(speaker, (e.forms.get(speaker) ?? 0) + 1);
    const g = titleGender(speaker) !== "?" ? titleGender(speaker) : firstNameGender(speaker);
    if (g === "f") e.f += 3;
    if (g === "m") e.m += 3;
    if (pronoun === "f") e.f += 2;
    if (pronoun === "m") e.m += 2;
    e.f += (para.match(/\b(she|her|hers|herself)\b/gi) ?? []).length * 0.25;
    e.m += (para.match(/\b(he|him|his|himself)\b/gi) ?? []).length * 0.25;
    lines.set(key, e);
  };
  for (const text of chapterTexts) {
    const state = newCastState();
    for (const para of paragraphsOf(text)) {
      const { spans, pronoun } = analyzeParagraph(para, state);
      const speaker = spans.find((s) => s.quote && s.speaker)?.speaker;
      if (speaker) tally(speaker, para, pronoun);
    }
  }
  const people = [...lines.values()]
    .filter((e) => e.n >= 2)
    .sort((a, b) => b.n - a.n)
    .slice(0, 40)
    .map((e) => ({
      name: [...e.forms.entries()].sort((a, b) => b[1] - a[1])[0][0],
      lines: e.n,
      gender: (e.f > e.m * 1.3 ? "f" : e.m > e.f * 1.3 ? "m" : "?") as Gender,
    }));
  const pools = { f: FEMALE_VOICES.filter((v) => v !== narratorVoice), m: MALE_VOICES.filter((v) => v !== narratorVoice) };
  const used = { f: 0, m: 0 };
  let alt: "f" | "m" = "f";
  const pick = (g: Gender) => {
    const k = g === "?" ? (alt = alt === "f" ? "m" : "f") : g;
    return pools[k][used[k]++ % pools[k].length];
  };
  const members = people.map((p) => ({ ...p, voice: pick(p.gender) }));
  return {
    enabled: true,
    members,
    femaleVoice: pools.f[pools.f.length - 1],
    maleVoice: pools.m[pools.m.length - 1],
    otherVoice: narratorVoice.startsWith("bm") || narratorVoice.startsWith("am") ? pools.f[pools.f.length - 2] : pools.m[pools.m.length - 2],
  };
}

/** Which voice reads a quote. Unknown speakers get a voice by he or she, else the "someone" voice. */
export function voiceForSpeaker(cast: BookCast, speaker: string | undefined, state: CastState): string {
  if (!speaker) return cast.otherVoice;
  const key = nameKey(speaker);
  const loose = cast.members.filter((x) => sameCharacter(x.name, speaker));
  const m = cast.members.find((x) => nameKey(x.name) === key) ?? (loose.length === 1 ? loose[0] : undefined);
  if (m) return m.voice;
  const g = genderOf(speaker, state);
  return g === "f" ? cast.femaleVoice : g === "m" ? cast.maleVoice : cast.otherVoice;
}

const VOICE_RE = /^[a-z]{2}_[a-z]+$/;

/** Checks a cast sent by the app before it is stored. Returns null when it isn't usable. */
export function cleanCast(input: unknown): BookCast | null {
  if (!input || typeof input !== "object") return null;
  const c = input as Partial<BookCast>;
  const voice = (v: unknown, fallback: string) => (typeof v === "string" && VOICE_RE.test(v) ? v : fallback);
  const members = Array.isArray(c.members)
    ? c.members
        .slice(0, 60)
        .filter((m): m is CastMember => !!m && typeof m.name === "string" && m.name.trim().length > 0)
        .map((m) => ({
          name: m.name.trim().slice(0, 60),
          voice: voice(m.voice, "af_bella"),
          gender: (m.gender === "f" || m.gender === "m" ? m.gender : "?") as Gender,
          lines: Math.max(0, Math.min(1e6, Math.round(Number(m.lines) || 0))),
        }))
    : [];
  const pronounce = Array.isArray(c.pronounce)
    ? c.pronounce
        .filter((x): x is Pronunciation => !!x && typeof x.word === "string" && typeof x.say === "string" && !!x.word.trim() && !!x.say.trim())
        .slice(0, 100)
        .map((x) => ({ word: x.word.trim().slice(0, 60), say: x.say.trim().replace(/[<>[\]{}]/g, "").slice(0, 80) }))
    : [];
  return {
    enabled: c.enabled !== false,
    members,
    femaleVoice: voice(c.femaleVoice, "bf_lily"),
    maleVoice: voice(c.maleVoice, "am_fenrir"),
    otherVoice: voice(c.otherVoice, "am_puck"),
    ...(pronounce.length ? { pronounce } : {}),
  };
}
