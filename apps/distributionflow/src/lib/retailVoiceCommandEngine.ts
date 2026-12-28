import type { AppLanguage } from '../types/domain';

export type RetailVoiceCommandId =
  | 'OPEN_NEW_BILL'
  | 'OPEN_STOCK'
  | 'OPEN_TODAY'
  | 'OPEN_DAY_CLOSE'
  | 'OPEN_RETURNS'
  | 'OPEN_ORDERS'
  | 'OPEN_KHATA_DUES'
  | 'OPEN_PURCHASES'
  | 'OPEN_BACKUP'
  | 'OPEN_USABILITY_KIT'
  | 'OPEN_HELP';

export interface VoiceCommandMatch {
  matched: boolean;
  commandId?: RetailVoiceCommandId;
  retailSubView?: string;
  counterSubView?: 'POS' | 'BILLS';
  spokenTranscript: string;
  feedbackEn: string;
  feedbackHinglish: string;
}

export interface VoiceCommandDefinition {
  id: RetailVoiceCommandId;
  sampleHinglish: string;
  sampleEn: string;
  retailSubView?: string;
  counterSubView?: 'POS' | 'BILLS';
  patterns: RegExp[];
  feedbackEn: string;
  feedbackHinglish: string;
}

export const RETAIL_VOICE_COMMANDS: readonly VoiceCommandDefinition[] = [
  {
    id: 'OPEN_NEW_BILL',
    sampleHinglish: 'नया bill (naya bill)',
    sampleEn: 'New bill',
    retailSubView: 'COUNTER',
    counterSubView: 'POS',
    patterns: [/naya\s*bill/i, /नया\s*बिल/i, /नया\s*bill/i, /new\s*bill/i, /bill\s*banao/i, /बिल\s*बनाओ/i, /counter/i],
    feedbackEn: 'Opening New Bill counter.',
    feedbackHinglish: 'नया bill काउंटर खोल रहे हैं।'
  },
  {
    id: 'OPEN_STOCK',
    sampleHinglish: 'स्टॉक देखो (stock dekho)',
    sampleEn: 'Check stock',
    retailSubView: 'STOCK_CONTROL',
    patterns: [/stock\s*dekho/i, /स्टॉक\s*देखो/i, /stock\s*check/i, /check\s*stock/i, /maal\s*dekho/i, /स्टॉक/i],
    feedbackEn: 'Opening Stock & Reorder.',
    feedbackHinglish: 'स्टॉक और रीऑर्डर खोल रहे हैं।'
  },
  {
    id: 'OPEN_TODAY',
    sampleHinglish: 'आज का हिसाब (aaj ka hisab)',
    sampleEn: 'Today summary',
    retailSubView: 'TODAY',
    patterns: [/aaj\s*ka/i, /aaj\s*ki\s*bikri/i, /आज\s*का/i, /आज\s*की\s*बिक्री/i, /today/i, /summary/i],
    feedbackEn: 'Opening Today’s owner summary.',
    feedbackHinglish: 'आज का मालिक सारांश खोल रहे हैं।'
  },
  {
    id: 'OPEN_DAY_CLOSE',
    sampleHinglish: 'दुकान बंद (day close)',
    sampleEn: 'Close the day',
    retailSubView: 'DAY_CLOSE',
    patterns: [/day\s*close/i, /dukan\s*band/i, /दुकान\s*बंद/i, /shift\s*band/i, /शिफ्ट\s*बंद/i, /close\s*day/i, /cash\s*count/i],
    feedbackEn: 'Opening Day Close & Cash Count.',
    feedbackHinglish: 'Day Close और कैश गिनती खोल रहे हैं।'
  },
  {
    id: 'OPEN_RETURNS',
    sampleHinglish: 'वापसी (return / wapsi)',
    sampleEn: 'Take a return',
    retailSubView: 'COUNTER',
    counterSubView: 'BILLS',
    patterns: [/return/i, /wapsi/i, /vapsi/i, /वापसी/i, /bill\s*cancel/i, /void/i],
    feedbackEn: 'Opening Bills & Returns.',
    feedbackHinglish: 'बिल्स और वापसी स्क्रीन खोल रहे हैं।'
  },
  {
    id: 'OPEN_ORDERS',
    sampleHinglish: 'WhatsApp ऑर्डर (order dekho)',
    sampleEn: 'WhatsApp orders',
    retailSubView: 'ORDER_DESK',
    patterns: [/whatsapp/i, /order\s*dekho/i, /ऑर्डर/i, /orders/i],
    feedbackEn: 'Opening WhatsApp Order Desk.',
    feedbackHinglish: 'WhatsApp ऑर्डर डेस्क खोल रहे हैं।'
  },
  {
    id: 'OPEN_KHATA_DUES',
    sampleHinglish: 'उधार / बकाया (udhar dekho)',
    sampleEn: 'Check dues / UPI',
    retailSubView: 'PAYMENTS',
    patterns: [/udhar/i, /udhaar/i, /khata/i, /bakaya/i, /उधार/i, /बकाया/i, /खाता/i, /upi/i, /due/i],
    feedbackEn: 'Opening UPI & Customer Credit.',
    feedbackHinglish: 'UPI और ग्राहक उधार खोल रहे हैं।'
  },
  {
    id: 'OPEN_PURCHASES',
    sampleHinglish: 'खरीद बिल (purchase)',
    sampleEn: 'Receive purchase',
    retailSubView: 'PURCHASES',
    patterns: [/purchase/i, /kharid/i, /खरीद/i, /supplier\s*bill/i, /maal\s*aaya/i],
    feedbackEn: 'Opening Purchases.',
    feedbackHinglish: 'खरीद बिल स्क्रीन खोल रहे हैं।'
  },
  {
    id: 'OPEN_BACKUP',
    sampleHinglish: 'बैकअप (backup)',
    sampleEn: 'Backup & Safety',
    retailSubView: 'SAFETY_BACKUP',
    patterns: [/backup/i, /बैकअप/i, /safety/i, /सुरक्षा/i],
    feedbackEn: 'Opening Backup & Safety.',
    feedbackHinglish: 'बैकअप और सुरक्षा खोल रहे हैं।'
  },
  {
    id: 'OPEN_USABILITY_KIT',
    sampleHinglish: 'टेस्ट किट (test kit)',
    sampleEn: 'Usability test kit',
    retailSubView: 'USABILITY_KIT',
    patterns: [/usability/i, /test\s*kit/i, /टेस्ट\s*किट/i, /practice\s*test/i],
    feedbackEn: 'Opening Usability Test Kit.',
    feedbackHinglish: 'यूज़ेबिलिटी टेस्ट किट खोल रहे हैं।'
  },
  {
    id: 'OPEN_HELP',
    sampleHinglish: 'मदद (help)',
    sampleEn: 'Open Help',
    patterns: [/help/i, /madad/i, /मदद/i, /kaise\s*kare/i, /कैसे\s*करें/i],
    feedbackEn: 'Opening Help Center with 60 guides.',
    feedbackHinglish: '60 गाइड के साथ हेल्प सेंटर खोल रहे हैं।'
  }
];

export function matchRetailVoiceCommand(transcript: string, lang: AppLanguage = 'hinglish'): VoiceCommandMatch {
  const clean = (transcript || '').trim();
  for (const cmd of RETAIL_VOICE_COMMANDS) {
    if (cmd.patterns.some((re) => re.test(clean))) {
      return {
        matched: true,
        commandId: cmd.id,
        retailSubView: cmd.retailSubView,
        counterSubView: cmd.counterSubView,
        spokenTranscript: clean,
        feedbackEn: cmd.feedbackEn,
        feedbackHinglish: cmd.feedbackHinglish
      };
    }
  }
  return {
    matched: false,
    spokenTranscript: clean,
    feedbackEn: 'Did not catch that command, so try saying "naya bill", "stock dekho", or "day close".',
    feedbackHinglish:
      lang === 'en'
        ? 'Did not catch that command, so try saying "naya bill", "stock dekho", or "day close".'
        : 'यह कमांड समझ नहीं आया, इसलिए "नया बिल", "स्टॉक देखो" या "Day Close" बोलकर फिर से कोशिश करें।'
  };
}
