import { puzzleNumber } from '../game/dates';
import { clear, h } from '../lib/dom';
import { openStore } from '../state/storage';
import type { Ctx } from './context';
import { showHelp, showSettings, showStats } from './dialogs';
import { renderHome } from './home';
import { renderPlay } from './play';
import { dayOffset, initDev } from './dev';
import { renderPassport } from './passport';
import { renderPractice } from './practice';
import { awardStamps, isoDay } from '../state/passport';
import { CLUE_TYPE_LABEL, type ClueType } from '../game/content';
import { ICONS } from './icons';
import { setSound } from './sound';

type Cleanup = () => void;

function header(ctx: Ctx): HTMLElement {
  const btn = (icon: string, label: string, onClick: () => void): HTMLElement => {
    const b = h('button', { class: 'icon-btn', 'aria-label': label, title: label, html: icon });
    b.addEventListener('click', onClick);
    return b;
  };
  return h(
    'header',
    { class: 'topbar' },
    h(
      'a',
      { class: 'brand', href: '#/', 'aria-label': 'Unmapped home' },
      h('span', { class: 'brand-name' }, h('span', { class: 'un' }, 'Un'), 'mapped'),
      ctx.today >= 1 ? h('span', { class: 'brand-no' }, `#${ctx.today}`) : null,
    ),
    btn(ICONS.help, 'How to play', () => showHelp(ctx)),
    btn(ICONS.stats, 'Statistics', () => showStats(ctx)),
    btn(ICONS.book, 'Passport', () => ctx.navigate('#/passport')),
    btn(ICONS.settings, 'Settings', () => showSettings(ctx)),
  );
}

export function startApp(app: HTMLElement): void {
  initDev();
  const store = openStore();
  // stamps already earned in the clue book (after an update that added them) are awarded now
  if (!store.readOnly && awardStamps(store.state, isoDay(new Date())).length) store.save();
  const media = window.matchMedia?.('(prefers-color-scheme: dark)');
  const applySettings = (): void => {
    const st = store.state.settings;
    const dark = st.theme === 'dark' || (st.theme === 'auto' && media?.matches);
    const root = document.documentElement;
    const changed = root.dataset.theme !== (dark ? 'dark' : 'light');
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.palette = st.palette;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#141819' : '#f7f7f3');
    setSound(st.sound);
    if (changed) window.dispatchEvent(new Event('unmapped:theme'));
  };
  applySettings();
  media?.addEventListener('change', applySettings);

  const ctx: Ctx = {
    store,
    today: puzzleNumber(new Date()) + dayOffset(),
    applySettings,
    navigate: (hash) => {
      if (location.hash === hash) route();
      else location.hash = hash;
    },
  };
  const main = h('main', { id: 'main', style: 'flex:1;display:flex;flex-direction:column' });
  let cleanup: Cleanup = () => undefined;
  let headerEl = header(ctx);
  clear(app);
  app.append(headerEl, main);

  const route = (): void => {
    cleanup();
    cleanup = () => undefined;
    ctx.today = puzzleNumber(new Date()) + dayOffset();
    const fresh = header(ctx);
    headerEl.replaceWith(fresh);
    headerEl = fresh;
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    const [page, arg] = parts;
    window.scrollTo(0, 0);
    if (page === 'play' && ctx.today >= 1) {
      cleanup = renderPlay(main, ctx);
    } else if (page === 'practice') {
      cleanup = renderPractice(main, ctx, arg && arg in CLUE_TYPE_LABEL ? (arg as ClueType) : 'all');
    } else if (page === 'passport' || page === 'book') {
      cleanup = renderPassport(main, ctx);
    } else {
      cleanup = renderHome(main, ctx);
    }
    main.focus?.();
  };
  window.addEventListener('hashchange', () => route());
  window.addEventListener('unmapped:theme', () => route());
  route();
  if (!store.state.tutorialSeen) showHelp(ctx, true);
}
