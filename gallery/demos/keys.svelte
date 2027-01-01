<script lang="ts">
  import { BookPlus, Download, Settings } from '@lucide/svelte';
</script>

<div class="card keys">
  <button class="button primary">Save</button>
  <button class="button">Cancel</button>
  <button class="button"><BookPlus size={18} strokeWidth={1.75} /> Add a library</button>
  <button class="button danger">Forget</button>
  <button class="button" disabled>Not now</button>
  <button class="icon-btn" aria-label="Settings"><Settings size={20} strokeWidth={1.75} /></button>
  <button class="icon-btn flat" aria-label="Download"><Download size={20} strokeWidth={1.75} /></button>
</div>
<div class="card keys">
  <span class="dim">In a row</span>
  <button class="button small">Change</button>
  <button class="button small">Load</button>
</div>

<style>
  .card {
    --under: var(--card);
    padding: 12px 14px;
    border-radius: var(--radius-lg);
    background: var(--card);
    box-shadow: var(--raised-low);
  }
  .keys {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
  .card + .card {
    margin-top: 12px;
  }
  .button > :global(svg) {
    color: var(--accent);
  }
</style>
