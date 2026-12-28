<script lang="ts">
  // The bar at the foot of the list while it is edited: select all, Group
  // (Ungroup with one group selected whole), Smush and its menu, remove,
  // duplicate, and Done in the corner, where every screen has it.
  //
  // It always fits its panel. Where it is narrow, Group and Smush keep
  // their words and drop their icons; narrower still (a 320 px phone), the
  // keys sit closer. Its own width decides, not the screen's, as a desktop
  // panel can be narrower than a phone. (Measured, not a container query:
  // containment would trap the menu's full-screen scrim inside the bar.)
  import Square from '@lucide/svelte/icons/square';
  import SquareCheck from '@lucide/svelte/icons/square-check';
  import SquareMinus from '@lucide/svelte/icons/square-minus';
  import Group from '@lucide/svelte/icons/group';
  import Ungroup from '@lucide/svelte/icons/ungroup';
  import FoldVertical from '@lucide/svelte/icons/fold-vertical';
  import UnfoldVertical from '@lucide/svelte/icons/unfold-vertical';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import Copy from '@lucide/svelte/icons/copy';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import type { Attachment } from 'svelte/attachments';
  import DoneKey from './DoneKey.svelte';
  import { count, type Noun } from './words';

  interface Props {
    noun: Noun;
    /** How many there are, and how many of them are selected. */
    total: number;
    selected: number;
    onselectall: () => void;
    /** The selection is one group, whole: the key ungroups it. */
    whole: boolean;
    groupable: boolean;
    ongroup: () => void;
    /** A photo is open to smush, and nothing is being smushed. */
    cansmush: boolean;
    smushing: boolean;
    /** How many a smush through the selection takes (0: none selected),
     *  and the name of the last of them. */
    through: number;
    throughName: string;
    /** The smushed ones were kept, so they can come back. */
    kept: boolean;
    onsmush: (through: number) => void;
    onunsmush: () => void;
    ondone: () => void;
    onduplicate: () => void;
    /** What duplicating does, where it does more ("(new seeds)"). */
    duplicateNote?: string;
    onremove: () => void;
    tip?: Attachment<HTMLElement>;
  }

  let {
    noun,
    total,
    selected,
    onselectall,
    whole,
    groupable,
    ongroup,
    cansmush,
    smushing,
    through,
    throughName,
    kept,
    onsmush,
    onunsmush,
    ondone,
    onduplicate,
    duplicateNote = '',
    onremove,
    tip,
  }: Props = $props();

  // With a mouse, whose icon keys are 34 px wide, the widest it gets, icons
  // and "Smushing…" included, is 410 px; without the icons, 330. On touch
  // they are 44 px, 30 more in all, which they give back where there is no
  // room (the styles, below), so the same two steps serve.
  let width = $state(Infinity);
  const snug = $derived(width < 412);
  const tight = $derived(width < 334);

  const all = $derived(selected > 0 && selected === total);
  let menu = $state(false);

  function pick(act: () => void) {
    menu = false;
    act();
  }
</script>

<div class={["bar lip-up", { snug, tight }]} role="toolbar" aria-label="Selected {noun.many}" bind:clientWidth={width}>
  <button
    class="icon"
    {@attach tip}
    onclick={onselectall}
    disabled={!total}
    role="checkbox"
    aria-checked={all ? 'true' : selected ? 'mixed' : 'false'}
    title={all ? 'Select none' : 'Select all'}
    aria-label={all ? 'Select none' : 'Select all'}
  >
    {#if all}
      <SquareCheck size={22} strokeWidth={1.75} />
    {:else if selected}
      <SquareMinus size={22} strokeWidth={1.75} />
    {:else}
      <Square size={22} strokeWidth={1.75} />
    {/if}
  </button>
  <button
    class="button act"
    onclick={ongroup}
    disabled={!whole && !groupable}
    title={whole ? `Keep the ${noun.many}, drop the group` : `Group the selected ${noun.many}: one switch, one blend`}
  >
    {#if !snug}
      {#if whole}<Ungroup size={17} strokeWidth={1.75} />{:else}<Group size={17} strokeWidth={1.75} />{/if}
    {/if}
    {whole ? 'Ungroup' : 'Group'}
  </button>
  <!-- A menu, since a smush is always through a point. -->
  <div class="smush">
    <button
      class={['button act', { busy: smushing }]}
      onclick={() => (menu = !menu)}
      disabled={!cansmush || smushing || (!total && !kept)}
      aria-haspopup="menu"
      aria-expanded={menu}
      aria-label={smushing ? 'Smushing' : 'Smush'}
      title="Press {noun.many} into one picture, so only the {noun.many} below re-render"
    >
      {#if !snug}<FoldVertical size={17} strokeWidth={1.75} />{/if}
      <!-- Narrow, the running line alone says it is under way. -->
      {smushing && !snug ? 'Smushing…' : 'Smush'}
      <ChevronDown size={15} strokeWidth={1.75} />
      {#if smushing}<i class="run"></i>{/if}
    </button>
    {#if menu}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="scrim" onclick={() => (menu = false)}></div>
      <div class="menu" role="menu" aria-label="Smush">
        <button role="menuitem" onclick={() => pick(() => onsmush(through))} disabled={!through}>
          <FoldVertical size={18} strokeWidth={1.75} />
          <span class="mtext">
            {#if through}<span>Smush through <span class="serif">{throughName}</span></span>
              <span class="dim">the first {through === 1 ? noun.one : count(through, noun)}</span>
            {:else}<span>Smush through here</span><span class="dim">select a {noun.one}: it and every {noun.one} above</span>{/if}
          </span>
        </button>
        <button role="menuitem" onclick={() => pick(() => onsmush(total))} disabled={!total}>
          <FoldVertical size={18} strokeWidth={1.75} />
          <span class="mtext"><span>Smush all</span><span class="dim">{count(total, noun)}</span></span>
        </button>
        {#if kept}
          <button role="menuitem" onclick={() => pick(onunsmush)}>
            <UnfoldVertical size={18} strokeWidth={1.75} />
            <span class="mtext"><span>Unsmush</span><span class="dim">the kept {noun.many} back on top</span></span>
          </button>
        {/if}
      </div>
    {/if}
  </div>
  <span class="grow"></span>
  <button class="icon danger" {@attach tip} onclick={onremove} disabled={!selected} title="Remove the selected {noun.many} (undo brings them back)" aria-label="Remove the selected {noun.many}">
    <Trash2 size={19} strokeWidth={1.75} />
  </button>
  <button class="icon" {@attach tip} onclick={onduplicate} disabled={!selected} title="Duplicate the selected {noun.many}{duplicateNote && ` ${duplicateNote}`}" aria-label="Duplicate the selected {noun.many}">
    <Copy size={19} strokeWidth={1.75} />
  </button>
  <span class="after"><DoneKey foot {tip} title="Done: back to the cards" onclick={ondone} /></span>
</div>

<style>
  .bar {
    position: sticky;
    bottom: 0;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 8px 4px calc(8px + env(safe-area-inset-bottom));
    margin-top: auto;
    --under: var(--pane, var(--bg));
    z-index: 2;
  }

  /* The bar's plate, and the shade it casts up over the list (depth.css's
     .lip-up): both run past the bar to the panel's edges, through its
     padding, --pad. Apart from the bar, whose own width is measured. */
  .bar::before,
  .bar::after {
    left: calc(var(--pad, 0px) * -1);
    right: calc(var(--pad, 0px) * -1);
  }

  .bar::before {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    z-index: -1;
    background: var(--under);
    /* Its lip, where the light catches it. */
    box-shadow: inset 0 1px 0 rgb(255 255 255 / calc(var(--well-light) * var(--track-share)));
  }

  .grow {
    flex: 1;
  }

  /* Group and Smush: a word, not only an icon. */
  .act {
    gap: 6px;
    min-height: 40px;
    padding: 4px 12px;
    color: var(--accent);
    font-size: 0.9rem;
  }

  .smush {
    position: relative;
    display: flex;
  }

  .smush .act {
    gap: 4px;
    padding-right: 8px;
  }

  /* A little room between the icons and Done's side. */
  .after {
    display: flex;
    margin-left: 4px;
  }

  .tight {
    gap: 2px;
    padding-left: 0;
    padding-right: 0;
  }

  .tight .act {
    padding-left: 5px;
    padding-right: 5px;
  }

  .tight .smush .act {
    margin-left: 3px; /* clear of Group's side */
    gap: 0;
    padding-right: 4px;
  }

  .tight .after {
    margin-left: 2px;
  }

  .tight :global(.button.done.foot) {
    padding-left: 9px;
    padding-right: 9px;
  }

  /* On touch the apps hold every icon key to 44 px wide, which a phone has
     no room for here. They start at that and give way only as far as the
     bar needs, never under a mouse's 34; their height stays 44. (.bar and
     button make this outrank the apps' own button.icon.) */
  @media (pointer: coarse) {
    .bar button.icon {
      flex: 0 1 var(--touch, 44px);
      min-width: 34px;
    }
  }

  .scrim {
    position: fixed;
    inset: 0;
    z-index: 3;
  }

  /* Opens upward from the bar, as a popover. */
  .menu {
    position: absolute;
    bottom: calc(100% + 8px);
    left: 0;
    z-index: 4;
    width: min(290px, calc(100vw - 32px));
    padding: 6px;
    border-radius: 16px;
    background: color-mix(in srgb, var(--card) 97%, transparent);
    backdrop-filter: saturate(180%) blur(22px);
    box-shadow: var(--raised);
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  /* From the panel's edge, where the key's own place would push it off. */
  .snug .smush {
    position: static;
  }

  .snug .menu {
    left: 4px;
  }

  .menu button {
    justify-content: flex-start;
    gap: 10px;
    padding: 8px 10px;
    background: none;
    color: var(--accent);
    font-weight: 400;
    text-align: left;
  }

  .menu button:disabled {
    color: var(--fg-dim);
  }

  .mtext {
    display: flex;
    flex-direction: column;
    min-width: 0;
    color: var(--fg);
  }

  .mtext .dim {
    font-size: 0.8rem;
  }
</style>
