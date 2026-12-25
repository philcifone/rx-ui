<script lang="ts">
  // A key in a pane's header, or in the bar at its foot (EditBar): an icon
  // alone. In a header its face is 34 px high in a 44 px target, so it is easy
  // to hit without being big; in the bar it is as high as the keys beside it.
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';

  interface Props {
    title: string;
    label: string;
    onclick: () => void;
    /** In the bar at the foot (EditBar). */
    foot?: boolean;
    /** The app's hold-for-a-name tip, if it has one. */
    tip?: Attachment<HTMLElement>;
    /** The icon. */
    children: Snippet;
  }

  let { title, label, onclick, foot = false, tip, children }: Props = $props();
</script>

<button class={['button head-key', { foot }]} {@attach tip} {onclick} {title} aria-label={label}>
  {@render children()}
</button>

<style>
  /* (.button makes this outrank the apps' own.) */
  .button.head-key {
    flex: none;
    min-height: 44px;
    padding: 0 12px;
    color: var(--accent);
  }

  .button.head-key:not(.foot)::before,
  .button.head-key:not(.foot)::after {
    inset: calc(5px - var(--key-dy) / 2) 0 calc(5px + var(--key-dy) / 2);
  }

  /* The icon stands in the middle of the face, which is that much higher. */
  .button.head-key:not(.foot) > :global(svg) {
    translate: 0 calc(var(--key-dy) / -2);
  }

  .button.head-key.foot {
    min-height: 40px;
    padding: 4px 12px;
  }
</style>
