<script lang="ts">
  import NoticeCard from '../../src/NoticeCard.svelte';
  import { Star } from '@lucide/svelte';

  let part = $state(0.3);
  $effect(() => {
    const t = setInterval(() => (part = part >= 1 ? 0 : Math.min(1, part + 0.1)), 900);
    return () => clearInterval(t);
  });
</script>

<div class="all">
  <NoticeCard kind="wait" title="Opening Film" />
  <NoticeCard kind="wait" Icon={Star} title="Bringing back stars and edits" detail="{Math.round(part * 2083).toLocaleString()} of 2,083 photos so far" {part} />
</div>

<style>
  .all {
    display: flex;
    flex-direction: column;
    gap: 14px;
    max-width: 480px;
  }
</style>
