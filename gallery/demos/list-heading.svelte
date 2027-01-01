<script lang="ts">
  import ListBar from '../../src/ListBar.svelte';
  import StairsMark from '../../src/StairsMark.svelte';
  import EaselMark from '../../src/EaselMark.svelte';
  import { STEPS } from '../../src/words';

  let folded = $state(false);
  let editing = $state(false);
  let working = $state(false);
</script>

<ListBar name="Steps" Icon={StairsMark} words={STEPS} any {editing} {folded} {working} onfold={() => (folded = !folded)} onedit={() => (editing = !editing)} onunsmush={() => {}} />
<div class="second">
  <ListBar name="Canvas" Icon={EaselMark} words={STEPS} any={false} editing={false} folded={false} onfold={() => {}} onedit={() => {}} onunsmush={() => {}} />
</div>
<button class="button" onclick={() => (working = !working)}>{working ? 'Stop' : 'Work'}</button>

<style>
  .second {
    margin: 12px 0;
  }
</style>
