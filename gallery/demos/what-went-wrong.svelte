<script lang="ts">
  import Problem from '../../src/Problem.svelte';
  let tries = $state(0);
</script>

<div class="card">
  <label class="row">Name <input type="text" value="Film/2026" aria-label="Name" /></label>
  <Problem>A name cannot have a / in it.</Problem>
</div>
<div class="card">
  <Problem retry={() => tries++}>The server did not answer{tries ? `, ${tries + 1} times now` : ''}.</Problem>
</div>
<div class="card">
  <Problem mild>AVIF cannot carry this photo’s color profile, so colors may shift.</Problem>
</div>

<style>
  .card {
    --under: var(--card);
    padding: 12px 14px;
    border-radius: var(--radius-lg);
    background: var(--card);
    box-shadow: var(--raised-low);
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 52px;
  }
  .card + .card {
    margin-top: 12px;
  }
  input {
    min-width: 0;
  }
</style>
