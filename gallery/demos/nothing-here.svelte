<script lang="ts">
  import Empty from '../../src/Empty.svelte';
  import { Images } from '@lucide/svelte';
</script>

<div class="stage">
  <Empty Icon={Images} action={{ name: 'Search all photos', act: () => {} }}>No photos here match this filter.</Empty>
</div>

<style>
  .stage {
    background: var(--stage);
  }
</style>
