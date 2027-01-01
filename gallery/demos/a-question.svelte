<script lang="ts">
  import AskWindow from '../../src/AskWindow.svelte';
  let exclude: AskWindow;
  let forget: AskWindow;
  let fails: AskWindow;
  // Open from the start, to be seen; without taking the gallery's focus.
  $effect(() => {
    exclude.show();
    (document.activeElement as HTMLElement | null)?.blur();
  });
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
</script>

<div class="keys">
  <button class="button" onclick={() => exclude.show()}>Exclude</button>
  <button class="button" onclick={() => forget.show()}>Forget</button>
  <button class="button" onclick={() => fails.show()}>One that fails</button>
</div>

<AskWindow bind:this={exclude} title="Exclude darktable?" keys={[{ name: 'Exclude', kind: 'primary', act: () => {} }]}>
  <p>Its 6 photos are hidden. Flags, stars and labels in it are kept. Include it again in Settings.</p>
</AskWindow>
<AskWindow bind:this={forget} title="Forget Film?" keys={[{ name: 'Forget', kind: 'danger', act: () => wait(1200) }]}>
  <p>Its stars, flags, keywords and edits are deleted. Your photos are not touched.</p>
</AskWindow>
<AskWindow
  bind:this={fails}
  title="DSCF8112-edit.jpg already exists"
  keys={[
    { name: 'Keep both', act: () => {} },
    {
      name: 'Replace',
      kind: 'primary',
      act: async () => {
        await wait(600);
        throw new Error('The file is open in another program.');
      },
    },
  ]}
>
  <p>Replace it with this export, or keep both under the next free name.</p>
</AskWindow>

<style>
  .keys {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
</style>
