export const DAILY_RAKATS = [
  {
    prayer: 'Fajr',
    arabic: 'الفجر',
    timing: 'Dawn until Sunrise',
    summary: '2 Sunnah + 2 Fard (4 Total)',
    segments: [
      { label: 'Sunnah Mu\'akkadah', count: 2, type: 'sunnah', note: 'Performed before Fard; strongly emphasized by the Prophet (peace be upon him).' },
      { label: 'Fard (Obligatory)', count: 2, type: 'fard', note: 'Recited aloud in congregation or individually.' }
    ]
  },
  {
    prayer: 'Dhuhr',
    arabic: 'الظهر',
    timing: 'Past Solar Noon until Asr',
    summary: '4 Sunnah + 4 Fard + 2 Sunnah + 2 Nafl',
    segments: [
      { label: 'Sunnah Mu\'akkadah (Before)', count: 4, type: 'sunnah', note: 'Prayed as 4 (or 2+2) before the Fard prayer.' },
      { label: 'Fard (Obligatory)', count: 4, type: 'fard', note: 'Recited silently; Tashahhud after 2nd & 4th rakat.' },
      { label: 'Sunnah Mu\'akkadah (After)', count: 2, type: 'sunnah', note: 'Prayed immediately after Fard.' },
      { label: 'Nafl (Optional)', count: 2, type: 'nafl', note: 'Recommended voluntary prayer.' }
    ]
  },
  {
    prayer: 'Asr',
    arabic: 'العصر',
    timing: 'Mid-Afternoon until Sunset',
    summary: '4 Sunnah (Optional) + 4 Fard',
    segments: [
      { label: 'Sunnah Ghair Mu\'akkadah', count: 4, type: 'nafl', note: 'Non-emphasized Sunnah before Fard (2+2 or 4).' },
      { label: 'Fard (Obligatory)', count: 4, type: 'fard', note: 'Recited silently; Tashahhud after 2nd & 4th rakat.' }
    ]
  },
  {
    prayer: 'Maghrib',
    arabic: 'المغرب',
    timing: 'Sunset until Twilight Ends',
    summary: '3 Fard + 2 Sunnah + 2 Nafl',
    segments: [
      { label: 'Fard (Obligatory)', count: 3, type: 'fard', note: 'First 2 rakats aloud, 3rd silent; Tashahhud after 2nd & 3rd.' },
      { label: 'Sunnah Mu\'akkadah', count: 2, type: 'sunnah', note: 'Prayed after Fard.' },
      { label: 'Nafl (Optional)', count: 2, type: 'nafl', note: 'Voluntary prayer after Sunnah.' }
    ]
  },
  {
    prayer: 'Isha',
    arabic: 'العشاء',
    timing: 'Nightfall until Fajr',
    summary: '4 Sunnah (Opt.) + 4 Fard + 2 Sunnah + 2 Nafl + 3 Witr',
    segments: [
      { label: 'Sunnah Ghair Mu\'akkadah', count: 4, type: 'nafl', note: 'Non-emphasized Sunnah before Fard.' },
      { label: 'Fard (Obligatory)', count: 4, type: 'fard', note: 'First 2 rakats aloud, 3rd & 4th silent.' },
      { label: 'Sunnah Mu\'akkadah', count: 2, type: 'sunnah', note: 'Prayed after Fard.' },
      { label: 'Nafl (Optional)', count: 2, type: 'nafl', note: 'Optional voluntary rakats.' },
      { label: 'Witr (Highly Emphasized)', count: 3, type: 'witr', note: '1, 3, or odd number (1+2 or 3 together) before sleep or Tahajjud.' }
    ]
  }
];

export const SPECIAL_RAKATS = [
  {
    name: 'Jumu\'ah (Friday)',
    arabic: 'الجمعة',
    rakats: '2 Fard (Congregation) + 4 Sunnah before / 2–4 Sunnah after',
    description: 'Replaces Dhuhr on Friday when prayed in congregation after the two Khutbahs (sermons). Both Fard rakats are recited aloud by the Imam.'
  },
  {
    name: 'Taraweeh (Ramadan)',
    arabic: 'التراويح',
    rakats: '8 or 20 Rakats (in sets of 2)',
    description: 'Special night prayer during Ramadan performed after Isha, prayed two rakats at a time with short rests, followed by Witr.'
  },
  {
    name: 'Tahajjud (Qiyam al-Layl)',
    arabic: 'التهجد',
    rakats: '2 to 8+ Rakats (in sets of 2)',
    description: 'Voluntary night prayer, best offered in the last third of the night before Fajr, concluding with Witr if not prayed earlier.'
  },
  {
    name: 'Duha (Forenoon)',
    arabic: 'الضحى',
    rakats: '2 to 8 Rakats (in sets of 2)',
    description: 'Voluntary prayer performed roughly 20 minutes after sunrise until shortly before Dhuhr.'
  },
  {
    name: 'Eid al-Fitr & Eid al-Adha',
    arabic: 'صلاة العيد',
    rakats: '2 Rakats (with extra Takbirs)',
    description: 'Congregational prayer after sunrise on Eid morning with additional Takbirs in each rakat before recitation, followed by a Khutbah.'
  },
  {
    name: 'Salatul Janazah (Funeral)',
    arabic: 'صلاة الجنازة',
    rakats: '4 Takbirs (No Ruku or Sujud)',
    description: 'Communal obligation (Fard Kifayah) performed standing: 1st Takbir (Al-Fatihah), 2nd (Salawat upon the Prophet), 3rd (Dua for the deceased), 4th (Dua & Taslim).'
  }
];

export const PRAYER_POSTURE_STEPS = [
  {
    step: 1,
    posture: 'Qiyam & Takbiratul Ihram',
    arabicTitle: 'القيام وتكبيرة الإحرام',
    arabic: 'اللَّهُ أَكْبَرُ',
    transliteration: 'Allaahu Akbar',
    english: 'Allah is the Greatest.',
    instruction: 'Stand facing the Qibla with calm focus, form your intention (Niyyah) in the heart, raise both hands to ear/shoulder level, and say Takbir, then place right hand over left on the chest.'
  },
  {
    step: 2,
    posture: 'Al-Fatihah & Quran Recitation',
    arabicTitle: 'قراءة الفاتحة وما تيسر',
    arabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ ...',
    transliteration: 'Alhamdu lillaahi Rabbil \'aalameen ... (plus a short Surah in Rakats 1 & 2)',
    english: 'All praise is due to Allah, Lord of the worlds...',
    instruction: 'Recite Surah Al-Fatihah in every Rakat. In the first two Rakats of Fard (and all Rakats of Sunnah/Nafl), follow Al-Fatihah with another Surah or verses.'
  },
  {
    step: 3,
    posture: 'Ruku (Bowing)',
    arabicTitle: 'الركوع',
    arabic: 'سُبْحَانَ رَبِّيَ الْعَظِيمِ',
    transliteration: 'Subhaana Rabbiyal-\'Azeem (3×)',
    english: 'Glory be to my Lord, the Almighty.',
    instruction: 'Say "Allahu Akbar", bow with your back straight and hands gripping your knees, and recite the tasbih calmly at least 3 times.'
  },
  {
    step: 4,
    posture: 'I\'tidal (Standing After Ruku)',
    arabicTitle: 'الاعتدال',
    arabic: 'سَمِعَ اللَّهُ لِمَنْ حَمِدَهُ • رَبَّنَا وَلَكَ الْحَمْدُ',
    transliteration: 'Sami\'allaahu liman hamidah • Rabbanaa wa lakal-hamd',
    english: 'Allah hears the one who praises Him • Our Lord, to You belongs all praise.',
    instruction: 'Rise smoothly back to upright standing posture, pausing briefly in composure before moving down to prostration.'
  },
  {
    step: 5,
    posture: 'Sujud (First Prostration)',
    arabicTitle: 'السجود الأول',
    arabic: 'سُبْحَانَ رَبِّيَ الْأَعْلَى',
    transliteration: 'Subhaana Rabbiyal-A\'laa (3×)',
    english: 'Glory be to my Lord, the Most High.',
    instruction: 'Say "Allahu Akbar" and prostrate with seven parts touching the ground (forehead & nose, both palms, both knees, toes of both feet). Recite calmly 3 times and make dua.'
  },
  {
    step: 6,
    posture: 'Jalsah & Second Sujud',
    arabicTitle: 'الجلوس بين السجدتين والسجود الثاني',
    arabic: 'رَبِّ اغْفِرْ لِي',
    transliteration: 'Rabbigh-fir lee (between prostrations), then repeat Sujud',
    english: 'My Lord, forgive me.',
    instruction: 'Sit up briefly between the two prostrations asking Allah for forgiveness, then perform the second Sujud saying "Subhaana Rabbiyal-A\'laa" (3×). This completes one full Rakat.'
  },
  {
    step: 7,
    posture: 'Tashahhud & Salawat (Sitting)',
    arabicTitle: 'التشهد والصلاة الإبراهيمية',
    arabic: 'التَّحِيَّاتُ لِلَّهِ وَالصَّلَوَاتُ وَالطَّيِّبَاتُ، السَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ، السَّلَامُ عَلَيْنَا وَعَلَى عِبَادِ اللَّهِ الصَّالِحِينَ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ',
    transliteration: 'At-tahiyyaatu lillaahi was-salawaatu wat-tayyibaat, as-salaamu \'alayka ayyuhan-nabiyyu wa rahmatullaahi wa barakaatuh, as-salaamu \'alaynaa wa \'alaa \'ibaadillaahis-saaliheen. Ash-hadu an laa ilaaha illallaahu wa ash-hadu anna Muhammadan \'abduhu wa rasooluh.',
    english: 'All compliments, prayers and pure words are due to Allah. Peace be upon you, O Prophet, and the mercy of Allah and His blessings. Peace be upon us and upon the righteous servants of Allah. I bear witness that there is no deity worthy of worship except Allah, and I bear witness that Muhammad is His servant and Messenger.',
    instruction: 'Sit after every 2nd Rakat (for Tashahhud) and in the final Rakat (adding Durood Ibrahim and final dua before Taslim).'
  },
  {
    step: 8,
    posture: 'Taslim (Closing the Prayer)',
    arabicTitle: 'التسليم',
    arabic: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ',
    transliteration: 'As-salaamu \'alaykum wa rahmatullaah',
    english: 'Peace and mercy of Allah be upon you.',
    instruction: 'Turn your head gently to the right and say the greeting, then turn your head to the left and repeat. This concludes the prayer.'
  }
];
