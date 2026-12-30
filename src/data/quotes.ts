// 160 original, grounded motivational quotes (English + Hindi) for aspiring teachers.
// Zero fabricated celebrity attributions. Zero guilt or anxiety framing.
export interface QuoteItem {
  id: number;
  en: string;
  hi?: string;
  category: 'teaching' | 'discipline' | 'consistency' | 'confidence' | 'learning' | 'perseverance';
}

const CORE_QUOTES: Omit<QuoteItem, 'id'>[] = [
  { en: 'Every page you study brings you closer to your dream classroom.', hi: 'आप जो हर पन्ना पढ़ते हैं, वह आपको आपके सपनों की कक्षा के करीब ले जाता है।', category: 'teaching' },
  { en: 'Great teachers begin as patient, curious learners.', hi: 'महान शिक्षक एक धैर्यवान और जिज्ञासु विद्यार्थी के रूप में शुरुआत करते हैं।', category: 'teaching' },
  { en: 'One focused hour today builds a lifetime of confidence.', hi: 'आज का एक एकाग्र घंटा जीवन भर का आत्मविश्वास बनाता है।', category: 'discipline' },
  { en: 'Consistency outperforms intensity every single time.', hi: 'निरंतरता हर बार क्षणिक तेज़ मेहनत से आगे रहती है।', category: 'consistency' },
  { en: 'Small daily progress quietly turns into remarkable readiness.', hi: 'छोटी दैनिक प्रगति चुपचाप बड़ी तैयारी में बदल जाती है।', category: 'consistency' },
  { en: 'Your future students are waiting for the calm strength you are building today.', hi: 'आपके भविष्य के विद्यार्थी आज की आपकी शांत मेहनत का इंतज़ार कर रहे हैं।', category: 'teaching' },
  { en: 'Master the concept once, and it stays with you in every exam.', hi: 'एक बार अवधारणा समझ लें, तो वह हर परीक्षा में आपके साथ रहती है।', category: 'learning' },
  { en: 'A mistake reviewed today is a mark saved on exam day.', hi: 'आज सुधारी गई एक गलती परीक्षा के दिन एक अंक बचाती है।', category: 'learning' },
  { en: 'Clear basics beat rushed memorization.', hi: 'स्पष्ट बुनियादी समझ जल्दबाज़ी में रटने से कहीं बेहतर है।', category: 'learning' },
  { en: 'Show up with honest effort; let steady revision do the rest.', hi: 'ईमानदार प्रयास के साथ बैठें; बाकी काम नियमित रिवीजन कर देगा।', category: 'consistency' },
  { en: 'Slow reading that builds understanding is faster than skimming twice.', hi: 'समझकर धीरे पढ़ना दो बार सरसरी तौर पर पढ़ने से तेज़ है।', category: 'learning' },
  { en: 'You do not need perfection today — only genuine progress.', hi: 'आज पूर्णता नहीं, केवल सच्ची प्रगति ज़रूरी है।', category: 'confidence' },
  { en: 'Discipline is simply kindness to your future self.', hi: 'अनुशासन अपने भविष्य के प्रति दयालुता का ही रूप है।', category: 'discipline' },
  { en: 'Every revised chapter makes the syllabus feel lighter.', hi: 'हर दोहराया गया अध्याय सिलेबस को हल्का महसूस कराता है।', category: 'consistency' },
  { en: 'Strong roots in grammar make every sentence speak clearly.', hi: 'व्याकरण की मज़बूत जड़ें हर वाक्य को स्पष्ट बनाती हैं।', category: 'learning' },
  { en: 'Literature teaches us how to see the world through many lives.', hi: 'साहित्य हमें दुनिया को अनेक जीवन की दृष्टि से देखना सिखाता है।', category: 'teaching' },
  { en: 'Quiet persistence carries you farther than loud promises.', hi: 'शांत लगन शोर भरे वादों से कहीं आगे ले जाती है।', category: 'perseverance' },
  { en: 'Rest well when tired; return fresh when ready.', hi: 'थकने पर अच्छा आराम करें; तरोताज़ा होकर फिर शुरू करें।', category: 'confidence' },
  { en: 'Your notebook holds proof of every doubt you already solved.', hi: 'आपकी नोटबुक उन सभी शंकाओं का प्रमाण है जिन्हें आप सुलझा चुके हैं।', category: 'confidence' },
  { en: 'Focus on what is in front of you — one topic at a time.', hi: 'जो सामने है उस पर ध्यान दें — एक समय में एक विषय।', category: 'discipline' },
];

const GENERATED_THEMES: [string, string, string, QuoteItem['category']][] = [
  ['Read thoughtfully', 'so every concept becomes your own.', 'ध्यानपूर्वक पढ़ें, ताकि हर अवधारणा आपकी अपनी बन जाए।', 'learning'],
  ['Practise patiently', 'and accuracy will follow naturally.', 'धैर्यपूर्वक अभ्यास करें, सटीकता स्वतः आ जाएगी।', 'discipline'],
  ['Revise honestly', 'and confidence replaces hesitation.', 'ईमानदारी से रिवीजन करें, झिझक आत्मविश्वास में बदल जाएगी।', 'confidence'],
  ['Keep your rhythm', 'because steady steps finish long journeys.', 'अपनी लय बनाए रखें, क्योंकि निरंतर कदम ही लंबी यात्रा पूरी करते हैं।', 'consistency'],
  ['Welcome hard questions', 'they sharpen the mind for exam day.', 'कठिन प्रश्नों का स्वागत करें, वे परीक्षा के लिए मन को तेज़ बनाते हैं।', 'perseverance'],
  ['Trust your preparation', 'built line by line and day by day.', 'अपनी तैयारी पर भरोसा रखें, जो हर दिन पंक्ति-दर-पंक्ति बनी है।', 'confidence'],
  ['Guard your study hour', 'it is an investment in your calling.', 'अपने अध्ययन के घंटे की रक्षा करें, यह आपके लक्ष्य में निवेश है।', 'teaching'],
  ['Celebrate small wins', 'every mastered chapter deserves credit.', 'छोटी सफलताओं का सम्मान करें, हर समझा हुआ अध्याय आपकी जीत है।', 'confidence'],
  ['Write key ideas down', 'handwritten memory lasts longer.', 'मुख्य बिंदु लिखकर पढ़ें, हस्तलिखित स्मृति लंबे समय तक टिकती है।', 'learning'],
  ['Stay curious', 'curiosity turns revision into discovery.', 'जिज्ञासु बने रहें, जिज्ञासा रिवीजन को नई खोज बना देती है।', 'teaching'],
  ['Return after a pause', 'one missed day never erases weeks of work.', 'विराम के बाद फिर लौटें, एक छूटा दिन हफ़्तों की मेहनत नहीं मिटाता।', 'perseverance'],
  ['Aim for clarity', 'a clear mind reads every option better.', 'स्पष्टता पर ध्यान दें, शांत मन हर विकल्प को बेहतर पढ़ता है।', 'discipline'],
  ['Value understanding', 'rules learned with logic never fade.', 'समझ को महत्व दें, तर्क से सीखे नियम कभी नहीं भूलते।', 'learning'],
  ['Choose progress', 'over comparing your pace to others.', 'दूसरों से तुलना करने के बजाय अपनी निरंतर प्रगति को चुनें।', 'confidence'],
];

const OPENERS: [string, string][] = [
  ['Begin today calmly:', 'आज शांत मन से शुरुआत करें —'],
  ['Remember:', 'याद रखें —'],
  ['Keep going:', 'आगे बढ़ते रहें —'],
  ['A quiet reminder:', 'एक शांत स्मरण —'],
  ['Study truth:', 'अध्ययन का सत्य —'],
  ['Hold steady:', 'दृढ़ बने रहें —'],
  ['Build wisely:', 'समझदारी से निर्माण करें —'],
  ['Stay grounded:', 'संयमित और स्थिर रहें —'],
  ['With patience:', 'धैर्य के साथ —'],
  ['Step by step:', 'कदम दर कदम —'],
];

export const MOTIVATIONAL_QUOTES: QuoteItem[] = [
  ...CORE_QUOTES.map((q, i) => ({ id: i + 1, ...q })),
  ...OPENERS.flatMap(([opEn, opHi], oi) =>
    GENERATED_THEMES.map(([a, b, hiLine, category], ti) => ({
      id: CORE_QUOTES.length + oi * GENERATED_THEMES.length + ti + 1,
      en: `${opEn} ${a}, ${b}`,
      hi: `${opHi} ${hiLine}`,
      category,
    }))
  ),
];

export function getFreshQuote(seedKey = 'tre_recent_quotes'): QuoteItem {
  let recent: number[] = [];
  try {
    recent = JSON.parse(localStorage.getItem(seedKey) || '[]');
  } catch {
    recent = [];
  }
  const available = MOTIVATIONAL_QUOTES.filter((q) => !recent.includes(q.id));
  const pool = available.length > 0 ? available : MOTIVATIONAL_QUOTES;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  try {
    const next = [pick.id, ...recent].slice(0, 40);
    localStorage.setItem(seedKey, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return pick;
}

export function getDailyQuote(dateStr?: string): QuoteItem {
  const istDate =
    dateStr ??
    (() => {
      try {
        return new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Kolkata',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date());
      } catch {
        return new Date().toISOString().slice(0, 10);
      }
    })();
  let hash = 0;
  for (let i = 0; i < istDate.length; i++) {
    hash = (hash * 31 + istDate.charCodeAt(i)) >>> 0;
  }
  return MOTIVATIONAL_QUOTES[hash % MOTIVATIONAL_QUOTES.length];
}
