// What is read aloud, and in which voice. No browser calls here.
import { HELPLINE_NOTE } from './api'

const URL = /https?:\/\/|\bwww\.|\b[\w-]+\.(com|org|net|edu|gov|in|uk|io|co|info|app|me)\b/i
/** Short helpline and emergency numbers, which the length rule below would miss. */
const SHORT_NUMBER = /\b(100|101|102|108|112|181|911|988|999|1098)\b/

/** A telephone number: a helpline, or five digits or more written as one. */
function hasNumber(sentence: string) {
  if (SHORT_NUMBER.test(sentence)) return true
  // "5-4-3-2-1" is a grounding exercise: a number has a group of three or more
  return (sentence.match(/\d+([ .()-]{1,2}\d+)*/g) ?? []).some(
    (run) => run.replace(/\D/g, '').length >= 5 && /\d{3}/.test(run))
}

/** Sentences and lines, each short enough for browsers that stop long ones. */
export function sentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+|\n+/).map((part) => part.trim()).filter(Boolean)
}

/**
 * A normal reply as read aloud: without the helpline line, and without any
 * sentence holding a link or a telephone number. The screen still shows it all.
 */
export function speakable(text: string): string[] {
  return sentences(text.replaceAll(HELPLINE_NOTE, ' ')).filter((part) => !URL.test(part) && !hasNumber(part))
}

type Voice = Pick<SpeechSynthesisVoice, 'name' | 'lang'>

function score({ name, lang }: Voice) {
  let points = 0
  if (/^en([-_]|$)/i.test(lang)) points += 100
  if (/natural|neural/i.test(name)) points += 20
  if (/online|premium|enhanced/i.test(name)) points += 10
  if (/^google/i.test(name)) points += 8
  if (/samantha|ava|karen|moira|serena|fiona|veena/i.test(name)) points += 6
  if (/female|zira|hazel|catherine|heera|aria|jenny|sonia|neerja/i.test(name)) points += 2
  return points
}

/** English voices, most natural-sounding first; any voice if there is no English one. */
export function rankVoices<T extends Voice>(voices: T[]): T[] {
  const english = voices.filter((voice) => /^en([-_]|$)/i.test(voice.lang))
  return [...(english.length ? english : voices)].sort((a, b) => score(b) - score(a))
}
