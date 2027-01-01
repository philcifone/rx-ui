<script lang="ts">
  import CategoryCard from '../../src/CategoryCard.svelte';
  import CategoryPart from '../../src/CategoryPart.svelte';
  import SwitchKey from '../../src/SwitchKey.svelte';
  import { FileImage } from '@lucide/svelte';

  let location = $state(false);
</script>

<CategoryCard id="file" name="The file" Icon={FileImage}>
  <CategoryPart label="Format" about="Small and readable everywhere. Fine detail is smoothed a little.">
    <div class="row">
      Format
      <select aria-label="Format"><option>JPEG</option><option>TIFF</option></select>
    </div>
  </CategoryPart>
  <CategoryPart label="What goes in">
    <label class="row">Include location <SwitchKey on={location} label="Include location" onclick={() => (location = !location)} /></label>
  </CategoryPart>
</CategoryCard>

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
</style>
