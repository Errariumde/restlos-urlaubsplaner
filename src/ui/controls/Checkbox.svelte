<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  interface Props {
    label: string;
    checked: boolean;
    /** Neither checked nor unchecked: the box shows a dash (the `indeterminate` property). */
    mixed?: boolean;
    onchange: (checked: boolean) => void;
    disabled?: boolean;
    /** Unavailable for a reason that `describedby` gives (`aria-disabled`): the box can have the focus, looks disabled and ignores presses. */
    ariaDisabled?: boolean;
    /** The ids of the texts that describe the box, such as an explanation below it, for `aria-describedby`. */
    describedby?: string | undefined;
    /** The keys that switch it, for `aria-keyshortcuts` (`ariaKeyshortcuts` in src/ui/state/shortcut-table.ts). */
    keyshortcuts?: string | undefined;
    /** The hover title of the whole label, apart from the name, such as the key that switches it ("K"). */
    title?: string | undefined;
    /** The `<input>`, for the owner's focus. */
    element?: HTMLInputElement | undefined;
    /** An id for the label's text, so another control's name can name it (`aria-labelledby`). */
    labelId?: string | undefined;
  }

  let { label, checked, mixed = false, onchange, disabled = false, ariaDisabled = false, describedby, keyshortcuts, title, element = $bindable(), labelId }: Props = $props();

  /**
   * Fully controlled: a click only asks the owner. The box then shows `checked` as the owner left it (a
   * prop reads the owner's current state), also when the owner keeps it as it was. A click clears the mixed state,
   * so it is set back too.
   */
  function change(event: Event & { currentTarget: HTMLInputElement }): void {
    const box = event.currentTarget;
    onchange(box.checked);
    box.checked = checked;
    box.indeterminate = mixed;
  }

  /** While `ariaDisabled`, a press by pointer or key changes nothing. */
  function click(event: MouseEvent): void {
    if (ariaDisabled) event.preventDefault();
  }
</script>

<!-- A native checkbox (docs/dev/en/reference/controls.md, "Settings switches"): the browser draws the check mark, the label makes the whole text clickable. -->
<label class="checkbox" {title}>
  <input bind:this={element} type="checkbox" {checked} indeterminate={mixed} {disabled} aria-disabled={ariaDisabled ? "true" : undefined} aria-describedby={describedby} aria-keyshortcuts={keyshortcuts} onclick={click} onchange={change} />
  <span id={labelId}>{label}</span>
</label>

<style>
  @layer components {
    .checkbox {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      min-block-size: 2.25rem;
      cursor: pointer;
    }

    @media (pointer: coarse) {
      .checkbox {
        min-block-size: 2.5rem;
      }
    }

    input {
      flex: none;
      inline-size: 1.125rem;
      block-size: 1.125rem;
      margin: 0;
      accent-color: var(--r-primary);
      cursor: inherit;
    }

    input:is(:disabled, [aria-disabled="true"]),
    input:is(:disabled, [aria-disabled="true"]) + span {
      opacity: 0.5;
    }

    .checkbox:has(input:is(:disabled, [aria-disabled="true"])) {
      cursor: not-allowed;
    }

    :global([data-force="focus"]) input {
      outline: 2px solid var(--r-focus);
      outline-offset: 2px;
    }
  }
</style>
