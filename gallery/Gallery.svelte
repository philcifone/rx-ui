<script lang="ts">
  // The style gallery: every approved piece, live, with its name and when to use it
  // (catalog.ts), in light and dark, on a phone and on a desktop.
  import { Hourglass, MessageSquare, SlidersHorizontal, Squircle, Wrench } from '@lucide/svelte';
  import CategoryCard from '../src/CategoryCard.svelte';
  import CategoryPage from '../src/CategoryPage.svelte';
  import { GROUPS, LATER } from './catalog';
  import Frame from './Frame.svelte';

  const ICONS = { messages: MessageSquare, settings: SlidersHorizontal, keys: Squircle, editing: Wrench };
  const groups = GROUPS.map((g) => ({ ...g, Icon: ICONS[g.id as keyof typeof ICONS] }));
  const REST = { id: 'later', name: 'Not here yet', Icon: Hourglass };

  const THEMES = ['light', 'dark'] as const;
  const SIZES = ['phone', 'desktop'] as const;
  type Shown = { theme: 'both' | 'light' | 'dark'; size: 'both' | 'phone' | 'desktop' };
  /** On a phone, the phone's: a desktop's would be too small to read. */
  const first: Shown = { theme: 'both', size: innerWidth < 761 ? 'phone' : 'both' };
  const KEY = 'rx-ui.gallery';
  function last(): Shown {
    try {
      return { ...first, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
    } catch {
      return first;
    }
  }
  let shown = $state(last());
  function show(next: Partial<Shown>) {
    shown = { ...shown, ...next };
    try {
      localStorage.setItem(KEY, JSON.stringify(shown));
    } catch {
      // Private browsing: for this visit only.
    }
  }
</script>

{#snippet choose(key: 'theme' | 'size', label: string, names: string[])}
  <div class="segmented" role="radiogroup" aria-label={label}>
    {#each names as n (n)}
      <button role="radio" aria-checked={shown[key] === n} class={{ on: shown[key] === n }} onclick={() => show({ [key]: n })}>{n[0].toUpperCase() + n.slice(1)}</button>
    {/each}
  </div>
{/snippet}

<main>
  <header>
    <h1 class="serif">Style gallery</h1>
    <div class="choices">
      {@render choose('theme', 'Theme', ['light', 'dark', 'both'])}
      {@render choose('size', 'Width', ['phone', 'desktop', 'both'])}
    </div>
  </header>
  <CategoryPage categories={[...groups, REST]}>
    {#each groups as g (g.id)}
      <CategoryCard id={g.id} name={g.name} Icon={g.Icon}>
        {#each g.pieces as p (p.name)}
          <section>
            <h4>{p.name}</h4>
            <p>{p.when}</p>
            {#if p.from}<p class="from">{p.from.join(', ')}</p>{:else}<p class="from">The app’s own style sheet</p>{/if}
            <div class="frames">
              {#each SIZES.filter((s) => shown.size === 'both' || shown.size === s) as size (size)}
                {#each THEMES.filter((t) => shown.theme === 'both' || shown.theme === t) as theme (theme)}
                  <Frame piece={p} {size} {theme} />
                {/each}
              {/each}
            </div>
          </section>
        {/each}
      </CategoryCard>
    {/each}
    <CategoryCard {...REST}>
      <p>In use in the apps. Each needs a photo, or an app’s edit, to stand on.</p>
      <ul>
        {#each LATER as l (l.name)}<li><code>{l.name}</code> <span class="dim">{l.what}</span></li>{/each}
      </ul>
    </CategoryCard>
  </CategoryPage>
</main>

<style>
  main {
    display: flex;
    flex-direction: column;
    height: 100dvh;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 20px;
    padding: 10px var(--pad);
    border-bottom: var(--hairline);
    background: var(--card);
    --under: var(--card);
  }
  h1 {
    margin: 0;
    font-size: 1.4rem;
    font-weight: 400;
  }
  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .choices .segmented {
    flex: 1;
  }
  .choices button {
    padding: 0 12px;
  }
  section {
    padding: 16px 0;
  }
  section + section {
    border-top: var(--hairline);
  }
  h4 {
    margin: 0;
    font-size: 1rem;
    font-weight: 600;
  }
  p {
    max-width: 68ch;
    margin: 4px 0 0;
    line-height: 1.4;
  }
  .from,
  code {
    font-family: var(--font-mono);
    font-size: 0.8rem;
    overflow-wrap: anywhere;
  }
  .from {
    color: var(--fg-dim);
  }
  .frames {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 14px;
    margin-top: 12px;
  }
  ul {
    margin: 8px 0;
    padding: 0;
    list-style: none;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 6px 16px;
    font-size: 0.9rem;
  }
</style>
