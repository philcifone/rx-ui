<script lang="ts">
  // Done, a gray key with a green check mark: how a mode is left (editing
  // the list, a mask, a photo's raw settings). The same key in the pane's
  // header and in the bar at its foot, beside the thumb.
  //
  // In a header its face is 34 px high in a 44 px target, so it is easy to
  // hit without being big; in the bar it is as high as the keys beside it.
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

<button class={['button done', { foot }]} {@attach tip} {onclick} {title} aria-label="Done">
  <Check size={20} strokeWidth={2.25} />
</button>

<style>
  /* (.button makes this outrank the apps' own.) */
  .button.done {
    flex: none;
    min-height: 44px;
    padding: 0 12px;
    color: var(--accent);
  }

  .button.done:not(.foot)::before,
  .button.done:not(.foot)::after {
    inset: calc(5px - var(--key-dy) / 2) 0 calc(5px + var(--key-dy) / 2);
  }

  /* The check stands in the middle of the face, which is that much higher. */
  .button.done:not(.foot) > :global(svg) {
    translate: 0 calc(var(--key-dy) / -2);
  }

  .button.done.foot {
    min-height: 40px;
    padding: 4px 12px;
  }
</style>
