// One piece on a page of its own, as the gallery shows it in its frames:
// frame.html?piece=NoticeCard&theme=dark. It tells the gallery how high it is.
import 'app-looks';
import { mount, type Component } from 'svelte';
import { file, GROUPS } from './catalog';

const asked = new URLSearchParams(location.search);
const name = asked.get('piece') ?? '';
const theme = asked.get('theme');
if (theme) document.documentElement.dataset.theme = theme;

const demos = import.meta.glob<Component>('./demos/*.svelte', { import: 'default' });
const load = demos[`./demos/${name}.svelte`];
const target = document.getElementById('app')!;
if (GROUPS.some((g) => g.pieces.some((p) => p.editor && file(p.name) === name))) target.className = 'editor';
target.style.cssText = 'padding: 16px; display: flow-root; height: auto; min-height: 0;';
// A key goes down under a finger on iOS only on a page that listens for touches.
document.addEventListener('touchstart', () => {}, { passive: true });
if (load) {
  mount(await load(), { target });
  new ResizeObserver(() => parent.postMessage({ piece: name, theme, width: innerWidth, height: Math.ceil(target.getBoundingClientRect().height) }, location.origin)).observe(target);
} else target.textContent = `No demo called ${name}`;
