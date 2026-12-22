<script lang="ts">
  // Done, a green key with a check mark: how a mode is left (editing the
  // list). The same key in the pane's header and, a little taller, in the
  // bar at its foot, beside the thumb.
  import Check from '@lucide/svelte/icons/check';
  import type { Attachment } from 'svelte/attachments';

  interface Props {
    title: string;
    onclick: () => void;
    /** In the bar at the foot (EditBar). */
    foot?: boolean;
    /** The app's hold-for-a-name tip, if it has one. */
    tip?: Attachment<HTMLElement>;
  }

  let { title, onclick, foot = false, tip }: Props = $props();
</script>

<button class={["button primary done", { foot }]} {@attach tip} {onclick} {title} aria-label="Done">
  <Check size={20} strokeWidth={2} />
</button>

<style>
  .done {
    flex: none;
    padding: 4px 12px;
  }

  .foot {
    min-height: 40px;
  }
</style>
