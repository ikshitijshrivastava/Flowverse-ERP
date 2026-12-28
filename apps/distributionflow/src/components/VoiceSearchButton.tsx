import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { AppLanguage } from '../types/domain';
import {
  extractTranscriptFromSpeechEvent,
  getSpeechRecognitionCtor,
  resolveVoiceLocale,
  SpeechRecognitionLike,
  VoiceLocale
} from '../lib/voiceSearchEngine';

interface Props {
  lang?: AppLanguage;
  onResult: (transcript: string) => void;
  onError?: (msg: string) => void;
  ariaLabel?: string;
  testId?: string;
  compact?: boolean;
}

export const VoiceSearchButton: React.FC<Props> = ({
  lang = 'en',
  onResult,
  onError,
  ariaLabel = 'Voice Search (Hindi / English)',
  testId = 'voice-search-btn',
  compact = false
}) => {
  const [listening, setListening] = useState(false);
  const [voiceLocale, setVoiceLocale] = useState<VoiceLocale>(() => resolveVoiceLocale(lang));
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    setVoiceLocale(resolveVoiceLocale(lang));
  }, [lang]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup stop errors
      }
    };
  }, []);

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    setListening(false);
  };

  const handleToggle = () => {
    if (listening) {
      stopListening();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      onError?.('Voice search works in Android Chrome / Edge / Safari. Please type to search on this browser.');
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = voiceLocale;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.continuous = false;

      rec.onresult = (ev) => {
        const cleaned = extractTranscriptFromSpeechEvent(ev);
        if (cleaned) {
          onResult(cleaned);
        }
      };
      rec.onerror = (ev) => {
        setListening(false);
        recognitionRef.current = null;
        if (ev?.error && ev.error !== 'aborted' && ev.error !== 'no-speech') {
          onError?.(`Voice search error (${ev.error}). Check microphone permission.`);
        }
      };
      rec.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch (err: unknown) {
      setListening(false);
      recognitionRef.current = null;
      onError?.(err instanceof Error ? err.message : 'Unable to start voice search.');
    }
  };

  const toggleLocale = () => {
    setVoiceLocale((prev) => (prev === 'hi-IN' ? 'en-IN' : 'hi-IN'));
  };

  return (
    <div className="inline-flex shrink-0 items-center gap-1">
      <button
        type="button"
        data-testid={testId}
        onClick={handleToggle}
        aria-label={ariaLabel}
        title={listening ? 'Tap to stop listening' : `Speak in ${voiceLocale === 'hi-IN' ? 'Hindi (हिंदी)' : 'English (IN)'}`}
        className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
          listening
            ? 'animate-pulse border-rose-500 bg-rose-600 text-white shadow'
            : 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
        }`}
      >
        {listening ? <MicOff className="h-4 w-4 shrink-0" /> : <Mic className="h-4 w-4 shrink-0" />}
        {!compact && (
          <span className="hidden sm:inline">
            {listening ? (voiceLocale === 'hi-IN' ? 'सुन रहे...' : 'Listening...') : (voiceLocale === 'hi-IN' ? 'बोलें' : 'Voice')}
          </span>
        )}
      </button>
      <button
        type="button"
        data-compact-touch="true"
        data-testid={`${testId}-locale`}
        onClick={toggleLocale}
        title="Switch Voice Language (English / Hindi)"
        aria-label="Toggle Voice Language"
        className="flex h-11 min-w-[36px] items-center justify-center rounded-xl border border-slate-200 bg-white px-2 text-[10px] font-extrabold text-slate-700 hover:bg-slate-100"
      >
        {voiceLocale === 'hi-IN' ? 'HI' : 'EN'}
      </button>
    </div>
  );
};
