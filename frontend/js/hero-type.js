// Hero caption pill: a sign gloss chip, then the sentence Phoenix builds from it, typed out letter by letter.
import { getLang, onLangChange } from './i18n.js';
import { RM } from './motion.js';

const PHRASES = [
  ['ПРИВЕТ', ["Salom! Qalaysiz?", 'Привет! Как дела?', 'Hello! How are you?']],
  ['Я ВРАЧ', ["Men shifokorman.", 'Я врач.', "I'm a doctor."]],
  ['ПОМОЧЬ', ["Menga yordam kerak.", 'Мне нужна помощь.', 'I need help.']],
  ['СПАСИБО', ["Katta rahmat!", 'Большое спасибо!', 'Thank you so much!']],
];

export function initHeroType() {
  const sign = document.getElementById('ht-sign'), out = document.getElementById('ht-text');
  if (!sign || !out) return;
  const idx = () => ['uz', 'ru', 'en'].indexOf(getLang()) < 0 ? 0 : ['uz', 'ru', 'en'].indexOf(getLang());
  let i = 0, run = 0;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const show = () => { const [g, tx] = PHRASES[i]; sign.textContent = g; out.textContent = tx[idx()]; };
  if (RM) { show(); onLangChange(show); return; }
  const loop = async token => {
    while (token === run) {
      if (document.hidden) { await wait(500); continue; }
      const [g, tx] = PHRASES[i]; sign.textContent = g; out.textContent = '';
      await wait(650);
      const text = tx[idx()];
      for (let n = 1; n <= text.length && token === run; n++) { out.textContent = text.slice(0, n); await wait(48 + Math.random() * 40); }
      await wait(1900);
      for (let n = out.textContent.length; n > 0 && token === run; n--) { out.textContent = out.textContent.slice(0, n - 1); await wait(16); }
      i = (i + 1) % PHRASES.length;
    }
  };
  loop(++run);
  onLangChange(() => loop(++run));
}
