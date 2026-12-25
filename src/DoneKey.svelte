<script lang="ts">
  // Done, a gray key with a green check mark: how a mode is left (editing
  // the list, a mask, a photo's raw settings). The same key in the pane's
  // header and in the bar at its foot, beside the thumb.
  import Check from '@lucide/svelte/icons/check';
  import type { Attachment } from 'svelte/attachments';
  import HeadKey from './HeadKey.svelte';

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

<HeadKey {title} label="Done" {onclick} {foot} {tip}><Check size={20} strokeWidth={2.25} /></HeadKey>
