import { QURAN_DUAS } from './duas-quran.js';

export const DUA_CATEGORIES = [
  'All',
  'Morning & Evening',
  'Prayer & Mosque',
  'Daily Life',
  'Protection & Ease',
  'Forgiveness',
  'Family & Guidance',
  'Travel'
];

const MAIN_DUAS = [
  {
    id: 'dua-1',
    title: 'Upon Waking Up',
    category: 'Morning & Evening',
    arabic: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ',
    transliteration: 'Alhamdu lillaahil-lazee ahyaanaa ba\'da maa amaatanaa wa ilayhin-nushoor.',
    english: 'All praise is for Allah who gave us life after having taken it from us, and unto Him is the resurrection.',
    source: 'Sahih al-Bukhari 6312'
  },
  {
    id: 'dua-2',
    title: 'Before Sleeping',
    category: 'Morning & Evening',
    arabic: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا',
    transliteration: 'Bismika Allaahumma amootu wa ahyaa.',
    english: 'In Your name, O Allah, I die and I live.',
    source: 'Sahih al-Bukhari 6324'
  },
  {
    id: 'dua-3',
    title: 'Morning & Evening Protection',
    category: 'Morning & Evening',
    arabic: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    transliteration: 'Bismillaahil-lazee laa yadurru ma\'as-mihi shay\'un fil-ardi wa laa fis-samaa\'i wa Huwas-Samee\'ul-\'Aleem.',
    english: 'In the name of Allah, with whose name nothing on earth or in the heaven can cause harm, and He is the All-Hearing, the All-Knowing. (Recite 3 times)',
    source: 'Abu Dawud 5088, At-Tirmidhi 3388'
  },
  {
    id: 'dua-4',
    title: 'Contentment in Faith (Morning & Evening)',
    category: 'Morning & Evening',
    arabic: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا',
    transliteration: 'Radeetu billaahi Rabban, wa bil-Islaami deenan, wa bi Muhammadin (sallallaahu \'alayhi wa sallam) nabiyyaa.',
    english: 'I am pleased with Allah as my Lord, with Islam as my religion, and with Muhammad (peace and blessings be upon him) as my Prophet.',
    source: 'Abu Dawud 5072, At-Tirmidhi 3389'
  },
  {
    id: 'dua-5',
    title: 'Entering the Mosque',
    category: 'Prayer & Mosque',
    arabic: 'أَعُوذُ بِاللَّهِ الْعَظِيمِ، وَبِوَجْهِهِ الْكَرِيمِ، وَسُلْطَانِهِ الْقَدِيمِ، مِنَ الشَّيْطَانِ الرَّجِيمِ. اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ',
    transliteration: 'A\'oozu billaahil-\'Azeem, wa bi-wajhihil-Kareem, wa sultaanihil-qadeem, minash-shaytaanir-rajeem. Allaahummaf-tah lee abwaaba rahmatik.',
    english: 'I seek refuge in Allah the Almighty, in His Noble Face, and in His eternal authority from the accursed Satan. O Allah, open for me the doors of Your mercy.',
    source: 'Sahih Muslim 713, Abu Dawud 466'
  },
  {
    id: 'dua-6',
    title: 'Leaving the Mosque',
    category: 'Prayer & Mosque',
    arabic: 'بِسْمِ اللَّهِ وَالصَّلَاةُ وَالسَّلَامُ عَلَى رَسُولِ اللَّهِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ',
    transliteration: 'Bismillaahi was-salaatu was-salaamu \'alaa Rasoolillaah, Allaahumma innee as\'aluka min fadlik.',
    english: 'In the name of Allah, and peace and blessings be upon the Messenger of Allah. O Allah, indeed I ask You from Your bounty.',
    source: 'Sahih Muslim 713'
  },
  {
    id: 'dua-7',
    title: 'After Hearing the Adhan',
    category: 'Prayer & Mosque',
    arabic: 'اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ، وَالصَّلَاةِ الْقَائِمَةِ، آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ، وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ',
    transliteration: 'Allaahumma Rabba haazihid-da\'watit-taammah, was-salaatil-qaa\'imah, aati Muhammadanil-waseelata wal-fadeelah, wab\'ath-hu maqaaman mahmoodanil-lazee wa\'adtah.',
    english: 'O Allah, Lord of this perfect call and established prayer, grant Muhammad the intercession and favor, and raise him to the praised station that You have promised him.',
    source: 'Sahih al-Bukhari 614'
  },
  {
    id: 'dua-8',
    title: 'Help in Remembering & Worshipping Allah',
    category: 'Prayer & Mosque',
    arabic: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ، وَشُكْرِكَ، وَحُسْنِ عِبَادَتِكَ',
    transliteration: 'Allaahumma a\'innee \'alaa zikrika, wa shukrika, wa husni \'ibaadatik.',
    english: 'O Allah, help me to remember You, to thank You, and to worship You in the best of manners.',
    source: 'Abu Dawud 1522, An-Nasa\'i 1303'
  },
  {
    id: 'dua-9',
    title: 'Before Eating',
    category: 'Daily Life',
    arabic: 'بِسْمِ اللَّهِ',
    transliteration: 'Bismillaah. (If forgotten: Bismillaahi fee awwalihi wa aakhirih.)',
    english: 'In the name of Allah. (If forgotten at the start: In the name of Allah at its beginning and its end.)',
    source: 'Abu Dawud 3767, At-Tirmidhi 1858'
  },
  {
    id: 'dua-10',
    title: 'After Eating',
    category: 'Daily Life',
    arabic: 'الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ',
    transliteration: 'Alhamdu lillaahil-lazee at\'amanee haazaa wa razaqaneehi min ghayri hawlin minnee wa laa quwwah.',
    english: 'All praise is for Allah who fed me this and provided it for me without any might or power from myself.',
    source: 'At-Tirmidhi 3458, Abu Dawud 4023'
  },
  {
    id: 'dua-11',
    title: 'Leaving the Home',
    category: 'Daily Life',
    arabic: 'بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    transliteration: 'Bismillaah, tawakkaltu \'alallaah, wa laa hawla wa laa quwwata illaa billaah.',
    english: 'In the name of Allah, I place my trust in Allah, and there is no might nor power except with Allah.',
    source: 'Abu Dawud 5095, At-Tirmidhi 3426'
  },
  {
    id: 'dua-12',
    title: 'Entering the Home',
    category: 'Daily Life',
    arabic: 'بِسْمِ اللَّهِ وَلَجْنَا، وَبِسْمِ اللَّهِ خَرَجْنَا، وَعَلَى رَبِّنَا تَوَكَّلْنَا',
    transliteration: 'Bismillaahi walajnaa, wa bismillaahi kharajnaa, wa \'alaa Rabbinaa tawakkalnaa.',
    english: 'In the name of Allah we enter, and in the name of Allah we leave, and upon our Lord we rely.',
    source: 'Abu Dawud 5096'
  },
  {
    id: 'dua-13',
    title: 'When It Rains',
    category: 'Daily Life',
    arabic: 'اللَّهُمَّ صَيِّبًا نَافِعًا',
    transliteration: 'Allaahumma sayyiban naafi\'aa.',
    english: 'O Allah, make it a beneficial downpour.',
    source: 'Sahih al-Bukhari 1032'
  },
  {
    id: 'dua-14',
    title: 'Relief from Anxiety & Sorrow',
    category: 'Protection & Ease',
    arabic: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْبُخْلِ وَالْجُبْنِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ',
    transliteration: 'Allaahumma innee a\'oozu bika minal-hammi wal-hazan, wal-\'ajzi wal-kasal, wal-bukhli wal-jubn, wa dala\'id-dayni wa ghalabatir-rijaal.',
    english: 'O Allah, I seek refuge in You from worry and grief, from incapacity and laziness, from miserliness and cowardice, and from being heavily in debt and overpowered by others.',
    source: 'Sahih al-Bukhari 6369'
  },
  {
    id: 'dua-15',
    title: 'Dua of Prophet Yunus (In Distress)',
    category: 'Protection & Ease',
    arabic: 'لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ',
    transliteration: 'Laa ilaaha illaa Anta subhaanaka innee kuntu minaz-zaalimeen.',
    english: 'There is no deity except You; exalted are You. Indeed, I have been of the wrongdoers.',
    source: 'Quran 21:87 • At-Tirmidhi 3505'
  },
  {
    id: 'dua-16',
    title: 'Making Difficult Tasks Easy',
    category: 'Protection & Ease',
    arabic: 'اللَّهُمَّ لَا سَهْلَ إِلَّا مَا جَعَلْتَهُ سَهْلًا، وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلًا',
    transliteration: 'Allaahumma laa sahla illaa maa ja\'altahu sahlaa, wa Anta taj\'alul-hazna izaa shi\'ta sahlaa.',
    english: 'O Allah, there is no ease except in that which You have made easy, and You make the difficulty, if You wish, easy.',
    source: 'Ibn Hibban 974'
  },
  {
    id: 'dua-17',
    title: 'Sayyidul Istighfar (Master Supplication for Forgiveness)',
    category: 'Forgiveness',
    arabic: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',
    transliteration: 'Allaahumma Anta Rabbee laa ilaaha illaa Anta, khalaqtanee wa ana \'abduk, wa ana \'alaa \'ahdika wa wa\'dika mas-tata\'t, a\'oozu bika min sharri maa sana\'t, aboo\'u laka bini\'matika \'alayya, wa aboo\'u bizambee faghfir lee fa-innahu laa yaghfiruz-zunooba illaa Ant.',
    english: 'O Allah, You are my Lord, none has the right to be worshipped except You. You created me and I am Your servant, and I abide to Your covenant and promise as best I can. I seek refuge in You from the evil of what I have done. I acknowledge Your favor upon me and I acknowledge my sin, so forgive me, for verily none can forgive sins except You.',
    source: 'Sahih al-Bukhari 6306'
  },
  {
    id: 'dua-18',
    title: 'Seeking Mercy & Forgiveness (Prophet Adam)',
    category: 'Forgiveness',
    arabic: 'رَبَّنَا ظَلَمْنَا أَنْفُسَنَا وَإِنْ لَمْ تَغْفِرْ لَنَا وَتَرْحَمْنَا لَنَكُونَنَّ مِنَ الْخَاسِرِينَ',
    transliteration: 'Rabbanaa zalamnaa anfusanaa wa in lam taghfir lanaa wa tarhamnaa lanakoonanna minal-khaasireen.',
    english: 'Our Lord, we have wronged ourselves, and if You do not forgive us and have mercy upon us, we will surely be among the losers.',
    source: 'Quran 7:23'
  },
  {
    id: 'dua-19',
    title: 'Forgiveness in Laylatul Qadr / Daily Prayer',
    category: 'Forgiveness',
    arabic: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي',
    transliteration: 'Allaahumma innaka \'Afuwwun tuhibbul-\'afwa fa\'fu \'annee.',
    english: 'O Allah, You are Pardoning and love to pardon, so pardon me.',
    source: 'At-Tirmidhi 3513, Ibn Majah 3850'
  },
  {
    id: 'dua-20',
    title: 'For Parents',
    category: 'Family & Guidance',
    arabic: 'رَّبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا',
    transliteration: 'Rabbir-hamhumaa kamaa rabbayaanee sagheeraa.',
    english: 'My Lord, have mercy upon them [my parents] as they brought me up when I was small.',
    source: 'Quran 17:24'
  },
  {
    id: 'dua-21',
    title: 'For Righteous Family & Spouse',
    category: 'Family & Guidance',
    arabic: 'رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا',
    transliteration: 'Rabbanaa hab lanaa min azwaajinaa wa zurriyyaatinaa qurrata a\'yunin waj-\'alnaa lil-muttaqeena imaamaa.',
    english: 'Our Lord, grant us from among our spouses and offspring comfort to our eyes and make us an example for the righteous.',
    source: 'Quran 25:74'
  },
  {
    id: 'dua-22',
    title: 'Seeking Beneficial Knowledge',
    category: 'Family & Guidance',
    arabic: 'رَّبِّ زِدْنِي عِلْمًا',
    transliteration: 'Rabbi zidnee \'ilmaa.',
    english: 'My Lord, increase me in knowledge.',
    source: 'Quran 20:114'
  },
  {
    id: 'dua-23',
    title: 'Good in This World & the Hereafter',
    category: 'Family & Guidance',
    arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
    transliteration: 'Rabbanaa aatinaa fid-dunyaa hasanatan wa fil-aakhirati hasanatan wa qinaa \'azaaban-naar.',
    english: 'Our Lord, give us in this world [that which is] good and in the Hereafter [that which is] good and protect us from the punishment of the Fire.',
    source: 'Quran 2:201'
  },
  {
    id: 'dua-24',
    title: 'Steadfastness of the Heart',
    category: 'Family & Guidance',
    arabic: 'يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ',
    transliteration: 'Yaa Muqallibal-quloob thabbit qalbee \'alaa deenik.',
    english: 'O Turner of the hearts, keep my heart steadfast upon Your religion.',
    source: 'At-Tirmidhi 2140'
  },
  {
    id: 'dua-25',
    title: 'Starting a Journey (Travel Dua)',
    category: 'Travel',
    arabic: 'سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُونَ',
    transliteration: 'Subhaanal-lazee sakh-khara lanaa haazaa wa maa kunnaa lahoo muqrineen, wa innaa ilaa Rabbinaa lamunqaliboon.',
    english: 'Glory to Him who has subjected this to us, and we could never have it [by our efforts]. And indeed, to our Lord we will surely return.',
    source: 'Quran 43:13-14 • Sahih Muslim 1342'
  },
  {
    id: 'dua-26',
    title: 'Returning from Travel',
    category: 'Travel',
    arabic: 'آيِبُونَ تَائِبُونَ عَابِدُونَ لِرَبِّنَا حَامِدُونَ',
    transliteration: 'Aayiboona, taa\'iboona, \'aabidoona, li-Rabbinaa haamidoon.',
    english: 'We return, repenting, worshipping, and praising our Lord.',
    source: 'Sahih al-Bukhari 1797, Sahih Muslim 1344'
  }
];

export const DUAS = [...MAIN_DUAS, ...QURAN_DUAS];
