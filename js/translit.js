// Which letters the transliteration is written in, chosen per screen in Settings
import { tamilTranslit } from './translit-ta.js';

export const translitScript = (state, screen) => state.translit?.[screen] || (state.appLanguage === 'ta' ? 'ta' : 'en');

export const translitFor = (state, screen, arabic, english) =>
  (translitScript(state, screen) === 'ta' && arabic ? tamilTranslit(arabic) : english);
