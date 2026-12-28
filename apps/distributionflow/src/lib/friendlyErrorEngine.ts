import type { AppLanguage } from '../types/domain';

export interface FriendlyErrorMessage {
  sentenceEn: string;
  sentenceHinglish: string;
  category: 'AUTH' | 'NETWORK' | 'PERMISSION' | 'MRP' | 'CONFLICT' | 'DEVICE' | 'QUOTA' | 'STORAGE' | 'PRINTER' | 'IMPORT' | 'VALIDATION' | 'UNKNOWN';
}

export function stripTechnicalErrorCodes(raw: string): string {
  return (raw || '')
    .replace(/FirebaseError:\s*/gi, '')
    .replace(/\(auth\/[a-z0-9-]+\)\.?/gi, '')
    .replace(/\b(?:ERR|TS|HTTP|CODE)(?:-|_|:|\s)?\d{3,5}\b/gi, '')
    .replace(/\b[a-z]+\/[a-z0-9-]+\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function toFriendlyOneSentenceError(
  rawError: unknown,
  lang: AppLanguage = 'en'
): { text: string; details: FriendlyErrorMessage } {
  const raw = rawError instanceof Error ? rawError.message : String(rawError ?? '');
  const low = raw.toLowerCase();

  let details: FriendlyErrorMessage;

  if (/wrong-password|invalid-credential|user-not-found|invalid-login-credentials/.test(low)) {
    details = {
      category: 'AUTH',
      sentenceEn: 'Your email or password did not match, so check both and tap Sign In again.',
      sentenceHinglish: 'आपका ईमेल या पासवर्ड सही नहीं है, इसलिए दोनों जाँचकर फिर से Sign In दबाएँ।'
    };
  } else if (/too-many-requests/.test(low)) {
    details = {
      category: 'AUTH',
      sentenceEn: 'Too many sign-in tries happened just now, so wait one minute before trying again.',
      sentenceHinglish: 'अभी बहुत बार गलत प्रयास हुए हैं, इसलिए एक मिनट रुककर फिर से कोशिश करें।'
    };
  } else if (/email-already-in-use/.test(low)) {
    details = {
      category: 'AUTH',
      sentenceEn: 'This email already has an account, so switch to Sign In or tap Forgot Password.',
      sentenceHinglish: 'इस ईमेल से खाता पहले से बना है, इसलिए Sign In या Forgot Password दबाएँ।'
    };
  } else if (/weak-password|at least 6/.test(low)) {
    details = {
      category: 'AUTH',
      sentenceEn: 'Your password is too short, so enter at least six letters or numbers and try again.',
      sentenceHinglish: 'पासवर्ड बहुत छोटा है, इसलिए कम से कम 6 अक्षर या अंक डालकर फिर से प्रयास करें।'
    };
  } else if (/invalid-email/.test(low)) {
    details = {
      category: 'AUTH',
      sentenceEn: 'That email address looks incomplete, so type your full email and try again.',
      sentenceHinglish: 'यह ईमेल पता अधूरा लग रहा है, इसलिए पूरा ईमेल लिखकर फिर से प्रयास करें।'
    };
  } else if (/offline|network|failed to fetch|timeout|unavailable|econn/.test(low)) {
    details = {
      category: 'NETWORK',
      sentenceEn: 'Internet is unavailable right now, so keep billing normally and your saved bills will sync automatically when online.',
      sentenceHinglish: 'अभी इंटरनेट बंद है, इसलिए बेफिक्र होकर bill बनाते रहें और नेटवर्क आते ही सब अपने-आप sync हो जाएगा।'
    };
  } else if (/printer|bluetooth|paper/.test(low)) {
    details = {
      category: 'PRINTER',
      sentenceEn: 'The receipt printer did not respond, so share the bill on WhatsApp now and check the printer roll later.',
      sentenceHinglish: 'प्रिंटर से संपर्क नहीं हुआ, इसलिए अभी bill WhatsApp पर भेजें और बाद में प्रिंटर जाँचें।'
    };
  } else if (/csv|excel|spreadsheet|ocr|photo/.test(low)) {
    details = {
      category: 'IMPORT',
      sentenceEn: 'Some rows could not be read clearly, so edit the highlighted items on the review screen and tap Confirm.',
      sentenceHinglish: 'कुछ लाइनें साफ़ नहीं पढ़ी जा सकीं, इसलिए रिव्यू स्क्रीन पर उन्हें सुधारें और Confirm दबाएँ।'
    };
  } else if (/over-return|already fully returned|duplicate return/.test(low)) {
    details = {
      category: 'VALIDATION',
      sentenceEn: 'This item or bill was already returned, so check the remaining returnable quantity before making a new return.',
      sentenceHinglish: 'यह आइटम या बिल पहले ही वापस हो चुका है, इसलिए नई वापसी से पहले बाकी बची मात्रा जाँचें।'
    };
  } else if (/already voided|cannot void/.test(low)) {
    details = {
      category: 'VALIDATION',
      sentenceEn: 'This bill cannot be cancelled now, so return the remaining items individually instead.',
      sentenceHinglish: 'यह बिल अब रद्द नहीं हो सकता, इसलिए बाकी बचे आइटम की अलग से वापसी दर्ज करें।'
    };
  } else if (/credit limit|khata limit/.test(low)) {
    details = {
      category: 'VALIDATION',
      sentenceEn: 'This customer has reached their credit limit, so collect a partial payment or ask the Owner to raise the limit.',
      sentenceHinglish: 'इस ग्राहक की उधार सीमा पूरी हो चुकी है, इसलिए कुछ भुगतान लें या Owner से सीमा बढ़वाएँ।'
    };
  } else if (/already locked|day close.*locked/.test(low)) {
    details = {
      category: 'VALIDATION',
      sentenceEn: 'Day Close for this date is already locked, so pick today’s open date to record new entries.',
      sentenceHinglish: 'इस तारीख़ का Day Close पहले ही लॉक हो चुका है, इसलिए नई एंट्री के लिए आज की खुली तारीख़ चुनें।'
    };
  } else if (/split.*cash|tender.*mismatch|must equal/.test(low)) {
    details = {
      category: 'VALIDATION',
      sentenceEn: 'The Cash and UPI split amounts do not match the bill total, so adjust the Cash box until both totals match.',
      sentenceHinglish: 'कैश और UPI की राशि कुल बिल से मेल नहीं खा रही, इसलिए कैश राशि सुधारकर मिलान पूरा करें।'
    };
  } else if (/cross-site/.test(low)) {
    details = {
      category: 'DEVICE',
      sentenceEn: 'This till is linked to the other website, so open the matching website or ask the Owner to check Tills & Sync.',
      sentenceHinglish: 'यह Till दूसरी वेबसाइट से जुड़ा है, इसलिए सही वेबसाइट खोलें या Owner से Tills & Sync जाँचवाएँ।'
    };
  } else if (/mrp/.test(low)) {
    details = {
      category: 'MRP',
      sentenceEn: 'This price is higher than the printed MRP, so lower the rate or add a short reason note to proceed.',
      sentenceHinglish: 'यह दाम छपे हुए MRP से ज़्यादा है, इसलिए दाम कम करें या आगे बढ़ने के लिए छोटा कारण लिखें।'
    };
  } else if (/version|conflict|another device/.test(low)) {
    details = {
      category: 'CONFLICT',
      sentenceEn: 'Another device just updated this item, so tap Reload Latest before saving your changes.',
      sentenceHinglish: 'किसी दूसरे डिवाइस ने इसे अभी बदला है, इसलिए सेव करने से पहले ताज़ा डेटा लोड करें।'
    };
  } else if (/unregistered|till.*lock|device/.test(low)) {
    details = {
      category: 'DEVICE',
      sentenceEn: 'This tablet is not registered as a billing till yet, so ask the Owner or Manager to register it in Tills & Sync.',
      sentenceHinglish: 'यह टैबलेट अभी बिलिंग Till के रूप में रजिस्टर नहीं है, इसलिए Owner या Manager से इसे रजिस्टर करवाएँ।'
    };
  } else if (/quota|resource-exhausted|limit/.test(low)) {
    details = {
      category: 'QUOTA',
      sentenceEn: 'Today’s free cloud limit is nearly full, so keep billing on this device and sync will resume automatically tomorrow.',
      sentenceHinglish: 'आज की मुफ़्त क्लाउड लिमिट लगभग पूरी हो गई है, इसलिए इस डिवाइस पर बिलिंग जारी रखें और कल अपने-आप sync होगा।'
    };
  } else if (/storage|quotaexceeded|indexeddb/.test(low)) {
    details = {
      category: 'STORAGE',
      sentenceEn: 'Device storage is nearly full, so tap Download Verified Backup in Safety & Backup right now.',
      sentenceHinglish: 'डिवाइस की मेमोरी लगभग भर गई है, इसलिए अभी Safety & Backup में जाकर बैकअप डाउनलोड करें।'
    };
  } else if (/permission|denied|unauthorized|role/.test(low)) {
    details = {
      category: 'PERMISSION',
      sentenceEn: 'Your current login does not have permission for this action, so ask your Owner or Manager to approve it.',
      sentenceHinglish: 'आपके लॉगिन को इस काम की अनुमति नहीं है, इसलिए कृपया अपने Owner या Manager से इसकी मंज़ूरी लें।'
    };
  } else if (/pin/.test(low)) {
    details = {
      category: 'VALIDATION',
      sentenceEn: 'That PIN did not match, so ask the Manager to enter their four-digit PIN again.',
      sentenceHinglish: 'यह PIN मेल नहीं खाया, इसलिए Manager से दोबारा सही 4 अंकों का PIN डलवाएँ।'
    };
  } else if (/empty|required|invalid|missing|gstin|mobile|phone|reason/.test(low)) {
    details = {
      category: 'VALIDATION',
      sentenceEn: 'A required field is missing or incomplete, so fill the highlighted box and tap Save again.',
      sentenceHinglish: 'कोई ज़रूरी जानकारी छूटी या अधूरी है, इसलिए हाइलाइट किया हुआ बॉक्स भरकर फिर से Save दबाएँ।'
    };
  } else {
    details = {
      category: 'UNKNOWN',
      sentenceEn: 'Something did not save cleanly, so your work is kept safely on this device and you can tap Retry now.',
      sentenceHinglish: 'सेव करने में थोड़ी दिक्कत आई, लेकिन आपका काम इस डिवाइस पर सुरक्षित है और आप फिर से प्रयास कर सकते हैं।'
    };
  }

  const isHi = lang === 'hinglish' || lang === 'hi';
  return {
    text: stripTechnicalErrorCodes(isHi ? details.sentenceHinglish : details.sentenceEn),
    details
  };
}
