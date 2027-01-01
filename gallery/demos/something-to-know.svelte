<script lang="ts">
  import NoticeCard from '../../src/NoticeCard.svelte';
  import NoticeDock from '../../src/NoticeDock.svelte';
  import { Unplug } from '@lucide/svelte';

  let failed = $state(true);
  let away = $state(true);
</script>

<button class="button" onclick={() => (failed = away = true)}>Say them again</button>

<NoticeDock raise={failed}>
  {#if away}
    <NoticeCard kind="read" Icon={Unplug} title="External drive Photos not found." detail="Ensure your disk is plugged in and mounted." onok={() => (away = false)} />
  {/if}
  {#if failed}
    <NoticeCard kind="bad" title="Not exported" detail="No room left on the disk." onok={() => (failed = false)} />
  {/if}
</NoticeDock>
