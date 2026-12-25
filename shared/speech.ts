// How a chapter or an episode script becomes spoken segments. Shared by the browser recorder and the cloud
// narrator (runner/narrate.ts) so both read a book the same way.
import { analyzeParagraph, nameKey, newCastState, paragraphsOf, voiceForSpeaker, type BookCast, type Gender } from "./cast";
import { chunkForSpeech, spokenTitle } from "./text";
import type { EpisodeContent } from "./types";

export interface Segment {
  text: string;
  voice: string;
  pauseAfter: number;
  /** Who says it (dialogue read in a character's voice); shown in read-along. */
  speaker?: string;
  /** First piece of a new paragraph, so read-along can lay the text out the way the book does. */
  para?: boolean;
}

function headSegment(title: string, voice: string): Segment {
  return { text: spokenTitle(title.replace(/\s+/g, " ").trim()).replace(/([^.!?])$/, "$1."), voice, pauseAfter: 0.9, para: true };
}

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
const isHeading = (first: string, title: string) => squash(first) === squash(title) || /^(chapter|book|part|letter)\s+[ivxlcdm\d]+\.?$/i.test(first.trim());

export function narrationSegments(title: string, text: string, voice: string): Segment[] {
  const chunks = chunkForSpeech(text);
  // Most books repeat the chapter heading as the first line; don't read it twice.
  if (chunks.length > 1 && isHeading(chunks[0].text, title)) chunks.shift();
  let newPara = true;
  return [
    headSegment(title, voice),
    ...chunks.map((c) => {
      const seg: Segment = { text: c.text, voice, pauseAfter: c.pauseAfter, para: newPara };
      newPara = c.pauseAfter > 0.3;
      return seg;
    }),
  ];
}

/**
 * Like narrationSegments, but dialogue is read by each character's own voice from the book's cast and the rest by
 * the narrator. Quotes the rules can't place go to a "someone" voice so speech still stands apart from narration.
 */
export function castSegments(title: string, text: string, voice: string, cast: BookCast): Segment[] {
  const genders = new Map<string, Gender>(cast.members.map((m) => [nameKey(m.name), m.gender]));
  const state = newCastState(genders);
  const paras = paragraphsOf(text);
  if (paras.length > 1 && isHeading(paras[0], title)) paras.shift();
  const out: Segment[] = [headSegment(title, voice)];
  for (const para of paras) {
    const { spans } = analyzeParagraph(para, state);
    let first = true;
    spans.forEach((span, si) => {
      const v = span.quote ? voiceForSpeaker(cast, span.speaker, state) : voice;
      const pieces = chunkForSpeech(span.quote ? span.text : span.text.replace(/^[\s,;:—–-]+/, ""));
      pieces.forEach((c, ci) => {
        const lastOfPara = si === spans.length - 1 && ci === pieces.length - 1;
        out.push({ text: c.text, voice: v, pauseAfter: lastOfPara ? 0.45 : ci === pieces.length - 1 ? 0.08 : 0.12, para: first, ...(span.quote && span.speaker ? { speaker: span.speaker } : {}) });
        first = false;
      });
    });
  }
  return out;
}

export function episodeSegments(ep: EpisodeContent, voiceA: string, voiceB: string): Segment[] {
  const out: Segment[] = [];
  for (const line of ep.lines) {
    const voice = line.speaker === "B" ? voiceB : voiceA;
    const chunks = chunkForSpeech(line.text);
    chunks.forEach((c, i) => out.push({ text: c.text, voice, pauseAfter: i === chunks.length - 1 ? 0.35 : 0.12 }));
  }
  return out;
}
