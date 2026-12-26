import { QURAN_QUOTES } from './quotes-quran.js';

const MAIN_QUOTES = [
  {
    id: 'q1',
    topic: 'Hope & Ease',
    arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا • إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    text: 'For indeed, with hardship [will be] ease. Indeed, with hardship [will be] ease.',
    source: 'Quran 94:5–6'
  },
  {
    id: 'q2',
    topic: 'Remembrance',
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    text: 'Unquestionably, by the remembrance of Allah hearts are assured.',
    source: 'Quran 13:28'
  },
  {
    id: 'q3',
    topic: 'Patience',
    arabic: 'إِنَّ اللَّهَ مَعَ الصَّابِرِينَ',
    text: 'Indeed, Allah is with the patient.',
    source: 'Quran 2:153'
  },
  {
    id: 'q4',
    topic: 'Hope & Ease',
    arabic: 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
    text: 'Allah does not burden a soul beyond that it can bear.',
    source: 'Quran 2:286'
  },
  {
    id: 'q5',
    topic: 'Gratitude',
    arabic: 'لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ',
    text: 'If you are grateful, I will surely increase you [in favor].',
    source: 'Quran 14:7'
  },
  {
    id: 'q6',
    topic: 'Remembrance',
    arabic: 'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ',
    text: 'So remember Me; I will remember you. And be grateful to Me and do not deny Me.',
    source: 'Quran 2:152'
  },
  {
    id: 'q7',
    topic: 'Hope & Ease',
    arabic: 'وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ',
    text: 'And whoever relies upon Allah — then He is sufficient for him.',
    source: 'Quran 65:3'
  },
  {
    id: 'q8',
    topic: 'Kindness',
    arabic: '',
    text: 'The most beloved people to Allah are those who are most beneficial to people.',
    source: 'Al-Mu\'jam al-Awsat 6192 (Hasan)'
  },
  {
    id: 'q9',
    topic: 'Character',
    arabic: '',
    text: 'The strongest among you is not the one who overpowers others in wrestling, but the one who controls himself in anger.',
    source: 'Sahih al-Bukhari 6114'
  },
  {
    id: 'q10',
    topic: 'Kindness',
    arabic: '',
    text: 'A good word is charity.',
    source: 'Sahih al-Bukhari 2989, Sahih Muslim 1009'
  },
  {
    id: 'q11',
    topic: 'Kindness',
    arabic: '',
    text: 'Your smiling in the face of your brother is charity.',
    source: 'Jami\' at-Tirmidhi 1956'
  },
  {
    id: 'q12',
    topic: 'Hope & Ease',
    arabic: 'قُلْ يَا عِبَادِيَ الَّذِينَ أَسْرَفُوا عَلَىٰ أَنفُسِهِمْ لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ',
    text: 'Say, "O My servants who have transgressed against themselves, do not despair of the mercy of Allah. Indeed, Allah forgives all sins."',
    source: 'Quran 39:53'
  },
  {
    id: 'q13',
    topic: 'Prayer',
    arabic: '',
    text: 'The closest that a servant comes to his Lord is when he is prostrating, so make abundant supplication.',
    source: 'Sahih Muslim 482'
  },
  {
    id: 'q14',
    topic: 'Character',
    arabic: '',
    text: 'None of you truly believes until he loves for his brother what he loves for himself.',
    source: 'Sahih al-Bukhari 13, Sahih Muslim 45'
  },
  {
    id: 'q15',
    topic: 'Patience',
    arabic: '',
    text: 'Wondrous is the affair of the believer, for there is good for him in every matter: if something good befalls him, he is grateful; and if harm befalls him, he is patient — and that is good for him.',
    source: 'Sahih Muslim 2999'
  },
  {
    id: 'q16',
    topic: 'Gratitude',
    arabic: '',
    text: 'Look at those who are below you and do not look at those who are above you, for that is more likely to prevent you from belittling the favors of Allah upon you.',
    source: 'Sahih Muslim 2963'
  },
  {
    id: 'q17',
    topic: 'Knowledge',
    arabic: '',
    text: 'Whoever treads a path in search of knowledge, Allah will make easy for him the path to Paradise.',
    source: 'Sahih Muslim 2699'
  },
  {
    id: 'q18',
    topic: 'Prayer',
    arabic: 'وَاسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ',
    text: 'And seek help through patience and prayer.',
    source: 'Quran 2:45'
  },
  {
    id: 'q19',
    topic: 'Character',
    arabic: '',
    text: 'Allah does not look at your appearances or your wealth, rather He looks at your hearts and your deeds.',
    source: 'Sahih Muslim 2564'
  },
  {
    id: 'q20',
    topic: 'Hope & Ease',
    arabic: 'وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰ',
    text: 'And your Lord is going to give you, and you will be satisfied.',
    source: 'Quran 93:5'
  },
  {
    id: 'q21',
    topic: 'Kindness',
    arabic: '',
    text: 'He who does not show mercy to others will not be shown mercy.',
    source: 'Sahih al-Bukhari 5997'
  },
  {
    id: 'q22',
    topic: 'Remembrance',
    arabic: '',
    text: 'Two words are light on the tongue, heavy on the Scale, and beloved to the Most Merciful: SubhanAllahi wa bihamdihi, SubhanAllahil-\'Azim.',
    source: 'Sahih al-Bukhari 6406'
  },
  {
    id: 'q23',
    topic: 'Character',
    arabic: 'ادْفَعْ بِالَّتِي هِيَ أَحْسَنُ',
    text: 'Repel [evil] by that [deed] which is better; and thereupon the one whom between you and him is enmity [will become] as though he was a devoted friend.',
    source: 'Quran 41:34'
  },
  {
    id: 'q24',
    topic: 'Patience',
    arabic: '',
    text: 'The most beloved deeds to Allah are those that are most consistent, even if they are small.',
    source: 'Sahih al-Bukhari 6464'
  }
];

// Only quotes with their Arabic are shown; add `arabic` to a hadith above to bring it back
export const INSPIRATION_QUOTES = [...MAIN_QUOTES, ...QURAN_QUOTES].filter((q) => q.arabic);
