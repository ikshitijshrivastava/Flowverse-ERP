import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, X } from 'lucide-react';
import type { AppLanguage } from '../../types/domain';
import {
  extractTranscriptFromSpeechEvent,
  getSpeechRecognitionCtor
} from '../../lib/voiceSearchEngine';
import {
  matchRetailVoiceCommand,
  RETAIL_VOICE_COMMANDS,
  type VoiceCommandMatch
} from '../../lib/retailVoiceCommandEngine';
import { speakVoiceHint } from '../../lib/accessibilitySettingsEngine';
import { rText } from '../../lib/retailFlowConfig';

interface Props {
  lang: AppLanguage;
  onExecuteCommand: (match: VoiceCommandMatch) => void;
}

export const RetailVoiceCommandButton: React.FC<Props> = ({
  lang,
  onExecuteCommand
}) => {
  const [open, setOpen] = useState(false);
  const voiceContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const handleOutside = (ev: MouseEvent | TouchEvent) => {
      const target = ev.target as Node | null;
      if (voiceContainerRef.current && target && !voiceContainerRef.current.contains(target)) {
        setOpen(false);
      }
    };
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);
  const [listening, setListening] = useState(false);
  const [typedCmd, setTypedCmd] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const runTranscript = (raw: string) => {
    const match = matchRetailVoiceCommand(raw, lang);
    const msg = lang === 'hinglish' || lang === 'hi' ? match.feedbackHinglish : match.feedbackEn;
    setFeedback(msg);
    speakVoiceHint(msg, lang, true);
    if (match.matched) {
      onExecuteCommand(match);
      setTypedCmd('');
      setOpen(false);
    }
  };

  const handleStartMic = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setOpen(true);
      setFeedback(
        rText(
          lang,
          'Voice microphone is not supported in this browser, so tap a quick command or type below.',
          'इस ब्राउज़र में माइक उपलब्ध नहीं है, इसलिए नीचे से कमांड चुनें या लिखें।'
        )
      );
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = lang === 'hinglish' || lang === 'hi' ? 'hi-IN' : 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.continuous = false;
      setListening(true);
      setFeedback(rText(lang, 'Listening... say "naya bill" or "stock dekho"', 'सुन रहे हैं... बोलें "नया बिल" या "स्टॉक देखो"'));
      rec.onresult = (ev) => {
        const txt = extractTranscriptFromSpeechEvent(ev);
        setListening(false);
        if (txt) runTranscript(txt);
      };
      rec.onerror = () => {
        setListening(false);
        setOpen(true);
        setFeedback(
          rText(
            lang,
            'Could not hear clearly, so tap a quick command below or try speaking closer.',
            'आवाज़ साफ़ नहीं सुनाई दी, इसलिए नीचे से कमांड दबाएँ या पास से बोलें।'
          )
        );
      };
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
      setOpen(true);
    }
  };

  return (
    <div ref={voiceContainerRef} className="relative inline-flex items-center">
      <button
        type="button"
        data-compact-touch="true"
        data-testid="retail-voice-command-btn"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex min-h-[36px] sm:min-h-[40px] items-center gap-1 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold ${
          listening
            ? 'border-rose-600 bg-rose-600 text-white'
            : 'border-indigo-300 bg-indigo-50 text-indigo-950 hover:bg-indigo-100'
        }`}
      >
        {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4 text-indigo-700" />}
        <span>{rText(lang, 'Voice', 'बोलकर चलाएँ')}</span>
      </button>

      {open && (
        <div
          role="dialog"
          data-testid="retail-voice-command-popover"
          className="fixed inset-x-3 top-14 sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 z-50 w-auto sm:w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border-2 border-indigo-300 bg-white p-4 text-xs shadow-2xl space-y-3"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <p className="text-sm font-extrabold text-slate-900">
              {rText(lang, 'Hinglish Voice Commands', 'हिंग्लिश वॉइस कमांड')}
            </p>
            <button
              type="button"
              aria-label="Close voice commands"
              onClick={() => setOpen(false)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            data-testid="retail-voice-listen-btn"
            onClick={handleStartMic}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-indigo-800"
          >
            <Mic className="h-4 w-4" />
            <span>{listening ? rText(lang, 'Listening...', 'सुन रहे हैं...') : rText(lang, 'Tap & Speak (e.g. "naya bill")', 'टैप करें और बोलें ("नया बिल", "स्टॉक देखो")')}</span>
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (typedCmd.trim()) runTranscript(typedCmd);
            }}
            className="flex gap-1.5"
          >
            <input
              type="text"
              data-testid="retail-voice-text-input"
              value={typedCmd}
              onChange={(e) => setTypedCmd(e.target.value)}
              placeholder={rText(lang, 'Type: naya bill, stock dekho...', 'लिखें: नया बिल, स्टॉक देखो...')}
              className="min-h-[44px] flex-1 rounded-xl border border-slate-300 px-3 text-base"
            />
            <button
              type="submit"
              data-testid="retail-voice-run-btn"
              aria-label="Run voice command"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>

          {feedback && (
            <p data-testid="retail-voice-feedback" className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 font-bold text-slate-800">
              {feedback}
            </p>
          )}

          <div className="flex flex-wrap gap-1.5">
            {RETAIL_VOICE_COMMANDS.slice(0, 6).map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                data-testid={`voice-quick-cmd-${cmd.id}`}
                onClick={() => runTranscript(cmd.sampleHinglish)}
                className="min-h-[38px] rounded-xl border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-[11px] font-bold text-indigo-950 hover:bg-indigo-100"
              >
                {lang === 'hinglish' || lang === 'hi' ? cmd.sampleHinglish : cmd.sampleEn}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
