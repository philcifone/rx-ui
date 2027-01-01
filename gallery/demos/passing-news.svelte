<script lang="ts">
  import NoticeCard from '../../src/NoticeCard.svelte';
  import NoticeDock from '../../src/NoticeDock.svelte';
  import { CircleCheck, Copy, FolderOpen } from '@lucide/svelte';

  let n = $state(1);
  let which = $state<'saved' | 'dupe' | null>('saved');
  const say = (w: 'saved' | 'dupe') => (n++, (which = w));
</script>

<div class="keys">
  <button class="button" onclick={() => say('saved')}>Save</button>
  <button class="button" onclick={() => say('dupe')}>Duplicate</button>
</div>

<NoticeDock raise={n}>
  {#if which === 'saved'}
    <!-- Kept up here to be looked at; in an app it goes after 5 seconds. -->
    <NoticeCard
      Icon={CircleCheck}
      title="Saved DSCF8112-edit.jpg"
      detail="~/exports"
      action={{ name: 'Show in folder', Icon: FolderOpen, act: () => {} }}
      ongone={() => (which = null)}
      stay={3e5}
    />
  {:else if which === 'dupe'}
    <NoticeCard Icon={Copy} title="Duplicated, with an edit of its own" ongone={() => (which = null)} />
  {/if}
</NoticeDock>

<style>
  .keys {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
</style>
