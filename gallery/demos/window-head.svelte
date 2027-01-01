<script lang="ts">
  import XMark from '../../src/XMark.svelte';
</script>

<div class="window">
  <div class="window-head lip">
    <button class="icon-btn flat" aria-label="Close"><XMark /></button>
    <h2>Export</h2>
    <button class="button primary">Save</button>
  </div>
  <div class="body"></div>
</div>
<div class="window">
  <div class="window-head lip closes">
    <h2>Settings</h2>
    <button class="icon-btn flat" aria-label="Close"><XMark /></button>
  </div>
  <div class="body"></div>
</div>

<style>
  .window {
    --under: var(--card);
    max-width: 520px;
    border-radius: var(--radius-window);
    background: var(--card);
    box-shadow: var(--raised-low);
    overflow: hidden;
  }
  .window + .window {
    margin-top: 16px;
  }
  .body {
    height: 40px;
    background: var(--bg);
  }
</style>
