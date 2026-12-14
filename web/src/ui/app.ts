import { puzzleNumber } from '../game/dates';
import { loadIndex } from '../game/puzzle';
import { clear, h } from '../lib/dom';
import { openStore } from '../state/storage';
import { renderArchive } from './archive';
import type { Ctx } from './context';
import { showHelp, showSettings, showStats } from './dialogs';
import { renderHome } from './home';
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
      h('span', { class: 'brand-name' }, 'Un', h('span', { class: 'stamp' }, 'mapped')),
      ctx.today >= 1 && ctx.today <= ctx.index.days ? h('span', { class: 'brand-no' }, `#${ctx.today}`) : null,
    ),
    btn(ICONS.help, 'How to play', () => showHelp(ctx)),
    btn(ICONS.stats, 'Statistics', () => showStats(ctx)),
    btn(ICONS.globe, 'Your discovered world', () => ctx.navigate('#/discovered')),
    btn(ICONS.settings, 'Settings', () => showSettings(ctx)),
  );
}

export async function startApp(app: HTMLElement): Promise<void> {
  const store = openStore();
  const media = window.matchMedia?.('(prefers-color-scheme: dark)');
  const applySettings = (): void => {
    const st = store.state.settings;
    const dark = st.theme === 'dark' || (st.theme === 'auto' && media?.matches);
    const root = document.documentElement;
    const changed = root.dataset.theme !== (dark ? 'dark' : 'light');
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.palette = st.palette;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#172126' : '#f3efe6');
    setSound(st.sound);
    if (changed) window.dispatchEvent(new Event('unmapped:theme'));
  };
  applySettings();
  media?.addEventListener('change', applySettings);

  let index;
  try {
    index = await loadIndex();
  } catch (err) {
    console.error(err);
    clear(app);
    app.append(h('div', { class: 'loading' }, 'Unmapped could not load its puzzle list. Please check your connection and reload.'));
    return;
  }
  const ctx: Ctx = {
    store,
    today: puzzleNumber(new Date()),
    index,
    applySettings,
    navigate: (hash) => {
      if (location.hash === hash) void route();
      else location.hash = hash;
    },
  };
  const main = h('main', { id: 'main', style: 'flex:1;display:flex;flex-direction:column' });
  let cleanup: Cleanup = () => undefined;
  let headerEl = header(ctx);
  clear(app);
  app.append(headerEl, main);

  const route = async (): Promise<void> => {
    cleanup();
    cleanup = () => undefined;
    ctx.today = puzzleNumber(new Date());
    const fresh = header(ctx);
    headerEl.replaceWith(fresh);
    headerEl = fresh;
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    const [page, arg] = parts;
    const num = arg ? Number.parseInt(arg, 10) : NaN;
    window.scrollTo(0, 0);
    // The map library is large: load it only for screens that show a map.
    const needsMap = ['play', 'archive', 'practice', 'discovered'].includes(page ?? '') && !(page === 'archive' && !arg);
    const { renderGame, renderDiscovered } = needsMap ? await import('./mapViews') : { renderGame: null, renderDiscovered: null };
    if (page === 'play' && ctx.today >= 1 && ctx.today <= index.days) {
      const n = Number.isFinite(num) && num >= 1 && num <= ctx.today ? num : ctx.today;
      cleanup = await renderGame!(main, ctx, 'daily', n);
    } else if (page === 'archive' && Number.isFinite(num) && num >= 1 && num < ctx.today && num <= index.days) {
      cleanup = await renderGame!(main, ctx, 'archive', num);
    } else if (page === 'archive') {
      cleanup = renderArchive(main, ctx);
    } else if (page === 'practice') {
      cleanup = await renderGame!(main, ctx, 'practice', null);
    } else if (page === 'discovered') {
      cleanup = renderDiscovered!(main, ctx);
    } else {
      cleanup = renderHome(main, ctx);
    }
    main.focus?.();
  };
  window.addEventListener('hashchange', () => void route());
  window.addEventListener('unmapped:theme', () => void route());
  await route();
  if (!store.state.tutorialSeen) showHelp(ctx, true);
}
