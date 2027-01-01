<script lang="ts">
  import CategoryPage from '../../src/CategoryPage.svelte';
  import CategoryCard from '../../src/CategoryCard.svelte';
  import CategoryPart from '../../src/CategoryPart.svelte';
  import SwitchKey from '../../src/SwitchKey.svelte';
  import { Download, Grid2x2, TabletSmartphone } from '@lucide/svelte';

  const DEVICE = { id: 'device', name: 'Device preferences', Icon: TabletSmartphone };
  const GRID = { id: 'grid', name: 'Grid and culling', Icon: Grid2x2 };
  const EXPORT = { id: 'export', name: 'Export', Icon: Download };
  let on = $state([true, false, true, false, false, true]);
  const rows = ['Keep the screen on', 'Large thumbnails', 'Show file names', 'Next after a flag', 'Include location', 'Setlist beside it'];
</script>

<div class="window">
  <CategoryPage categories={[DEVICE, GRID, EXPORT]}>
    {#each [DEVICE, GRID, EXPORT] as c, i (c.id)}
      <CategoryCard {...c}>
        <CategoryPart label="A part" about="What this part is about, for whoever asks.">
          {#each [0, 1] as k (k)}
            <label class="row">{rows[2 * i + k]} <SwitchKey on={on[2 * i + k]} label={rows[2 * i + k]} onclick={() => (on[2 * i + k] = !on[2 * i + k])} /></label>
          {/each}
        </CategoryPart>
        <CategoryPart label="Another">
          <div class="row">Folder <button class="button">Change</button></div>
        </CategoryPart>
      </CategoryCard>
    {/each}
  </CategoryPage>
</div>

<style>
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 52px;
  }
  .row + .row {
    border-top: var(--hairline);
  }
  /* The body of a window, which it fills. */
  .window {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: var(--card);
  }
</style>
