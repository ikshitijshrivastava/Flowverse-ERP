import { AppLanguage } from '../types/domain';

export type VoiceLocale = 'en-IN' | 'hi-IN';

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

export interface SpeechRecognitionResultLike {
  0?: SpeechRecognitionAlternativeLike;
  isFinal?: boolean;
}

export interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

export interface SpeechRecognitionErrorEventLike {
  error: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

export function isVoiceSearchSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function resolveVoiceLocale(lang: AppLanguage, overrideLocale?: VoiceLocale): VoiceLocale {
  if (overrideLocale) return overrideLocale;
  return lang === 'hi' ? 'hi-IN' : 'en-IN';
}

export function normalizeVoiceSearchTranscript(raw: string): string {
  return (raw || '')
    .trim()
    .replace(/^(?:search\s+for|find|show\s+me|खोजें|ढूंढें)\s+/i, '')
    .replace(/[।.?,!]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractTranscriptFromSpeechEvent(ev: SpeechRecognitionEventLike): string {
  if (!ev?.results || ev.results.length === 0) return '';
  const parts: string[] = [];
  for (let i = 0; i < ev.results.length; i++) {
    const firstAlt = ev.results[i]?.[0];
    if (firstAlt?.transcript) {
      parts.push(firstAlt.transcript);
    }
  }
  return normalizeVoiceSearchTranscript(parts.join(' '));
}
