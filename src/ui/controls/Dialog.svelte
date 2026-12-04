<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { help as helpDialog } from "../help/help.svelte.ts";
  import { pushLayer, type HelpTarget } from "../help/layers.svelte.ts";
  import { i18n } from "../i18n/i18n.svelte.ts";
  import IconButton from "./IconButton.svelte";
  import { hidePopoversBefore, modals } from "./modals.svelte.ts";

  interface Props {
    open: boolean;
    /** The `<dialog>` element's id, for code that tells one modal dialog from the others. */
    id?: string | undefined;
    /** Shown as the dialog's heading, and its accessible name. */
    title: string;
    /**
     * How the title shows: "heading" (the default) as a level-2 heading above the scrolling content; "label" as a
     * paragraph at the top of the scrolling content, for content that brings its own level-2 heading, such as the help.
     */
    nameAs?: "heading" | "label";
    /**
     * The help on this dialog: the "?" at the end of the title row opens it, and so does the key `?` while the dialog
     * is the top layer. Read at the press, so it follows the page that shows. Not with `nameAs="label"`.
     */
    help?: HelpTarget | undefined;
    /** The ids of the elements inside the dialog that describe it (`aria-describedby`), read when the dialog opens. */
    describedby?: string | undefined;
    /**
     * Called on Escape. The dialog stays open until the owner sets `open` to false: Escape is Cancel, or OK
     * where OK is the only choice.
     */
    onescape: () => void;
    /**
     * Where the focus goes on close. Unset or gone: the element that had the focus when the dialog opened; when that is
     * gone too and nothing has the focus, the screen's heading.
     */
    opener?: HTMLElement | undefined;
    /**
     * Whether the close gives the focus back, read when the dialog closes. False when the owner moves the focus
     * itself, such as to a screen the close leads to.
     */
    returnFocus?: boolean;
    /** The content, between the heading and the actions; it scrolls when the window is too low. */
    children: Snippet;
    /**
     * What stays in view directly above the actions while the content scrolls, such as what the primary button
     * would do. It takes no space while it renders nothing.
     */
    footer?: Snippet | undefined;
    /** The buttons, at the end. The first enabled one takes the focus on opening, unless `initialFocus` is set. */
    actions: Snippet;
    /** The element that takes the focus on opening in place of the first button, such as a heading with `tabindex="-1"`. */
    initialFocus?: HTMLElement | undefined;
    /** The title takes the focus on opening, with `tabindex="-1"`, unless `initialFocus` is set. */
    titleFocus?: boolean;
    /** A shadow at the content's top and bottom edge while more content lies beyond it, for content that often scrolls. */
    scrollCue?: boolean;
    /** Opens again after a close by the browser that the owner answers by staying open, such as with another page. */
    stays?: boolean;
    /**
     * Names the page of a dialog with several: when it changes, the content is scrolled to its top before the focus moves,
     * and the second press of a double one does nothing (`DoublePress`).
     */
    page?: unknown;
    /** False: the page names the dialog's buttons to `DoublePress` itself, so a change of `page` doesn't count there. */
    pageCounts?: boolean;
    /** The box that scrolls the content, for an owner that keeps or restores its scroll position. */
    scroller?: HTMLDivElement | undefined;
  }

  let { open, id, title, describedby, onescape, opener, returnFocus = true, children, footer, actions, initialFocus, titleFocus = false, scrollCue = false, stays = false, page, pageCounts = true, nameAs = "heading", help, scroller = $bindable() }: Props = $props();

  const uid = $props.id();

  let dialog = $state<HTMLDialogElement>();
  let titleElement = $state<HTMLElement>();
  let actionsElement = $state<HTMLDivElement>();
  let contentInner = $state<HTMLDivElement>();
  let helpButton = $state<HTMLButtonElement>();

  /** The element that had the focus when the dialog opened. */
  let previous: HTMLElement | undefined;
  /** Whether a key was the last input in the dialog: then the focus that goes back shows its ring. */
  let byKey = false;
  /** Whether this component closed the dialog, because `open` turned false: then the close is not the owner's to answer. */
  let closing = false;
  /**
   * Lowers the count of open modal dialogs (`modals`), since focusing an element scrolls the page to it, and takes
   * the dialog's layer off the stack the key `?` reads; set until the close event gave the focus back.
   */
  let uncount: (() => void) | undefined;

  /** The dialog gave the focus back, or is no longer on the page: it leaves the count of open modal dialogs and the layers. */
  function closed(): void {
    uncount?.();
    uncount = undefined;
  }

  // The title takes the focus by script only: set here rather than in the markup, where a static check can't see
  // that `tabindex="-1"` keeps it out of the Tab order.
  $effect(() => {
    if (!titleElement) return;
    if (titleFocus) titleElement.tabIndex = -1;
    else titleElement.removeAttribute("tabindex");
  });

  $effect(() => {
    if (!dialog) return;
    if (open && !dialog.open) {
      hidePopoversBefore(dialog);
      previous = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
      byKey = false;
      // The first focus belongs on the element the owner names, on the title, or on the first action. With `autofocus`
      // set, showModal() focuses it itself, with the style brought up to date: WebKit refuses a focus() right after
      // the content changed, and the "?", the first focusable element, never takes the focus in between.
      const first = initialFocus ?? (titleFocus ? titleElement : undefined) ?? actionsElement?.querySelector<HTMLElement>("button:not(:disabled)");
      if (first) first.autofocus = true;
      dialog.showModal();
      if (first) first.autofocus = false;
      closed();
      const uncountModal = modals.opened();
      const removeLayer = pushLayer(() => (nameAs === "heading" ? help : undefined));
      uncount = () => {
        uncountModal();
        removeLayer();
      };
      modals.shown();
    } else if (!open && dialog.open) {
      closing = true;
      dialog.close();
    }
  });

  let shownPage: unknown;
  // Another page's content begins at its top. An effect of the owner runs after this one, so its focus comes later.
  $effect(() => {
    if (scroller) scroller.scrollTop = 0;
    if (page !== shownPage && dialog?.open && pageCounts) modals.shown();
    shownPage = page;
  });

  /**
   * While the content is taller than its box and scrolls, the box is a Tab stop, a group named by the title, so keys
   * can scroll it: WebKit doesn't make a scrolling box focusable by itself. Set here rather than in the markup, where
   * a static check can't see that the role and the tab stop come and go together. The box keeps its size once the
   * dialog reaches its greatest height while the content grows, so both are watched.
   */
  $effect(() => {
    if (!scroller || !contentInner) return;
    const box = scroller;
    const titleId = `${uid}-title`;
    const observer = new ResizeObserver(() => {
      if (box.scrollHeight > box.clientHeight) {
        box.tabIndex = 0;
        box.setAttribute("role", "group");
        box.setAttribute("aria-labelledby", titleId);
      } else {
        box.removeAttribute("tabindex");
        box.removeAttribute("role");
        box.removeAttribute("aria-labelledby");
      }
    });
    observer.observe(box);
    observer.observe(contentInner);
    return () => observer.disconnect();
  });

  // A dialog removed from the page while open fires no close event; the focus still goes back.
  $effect(() => {
    const element = dialog;
    if (!element) return;
    return () => {
      if (element.open) restoreFocus();
      closed();
    };
  });

  /**
   * Firefox doesn't show the ring on the focus a dialog gives back, even after Escape, and focusing an element
   * that has the focus changes nothing. So the target lets go of the focus and takes it again, with the ring
   * when a key closed the dialog.
   */
  function restoreFocus(): void {
    // An opener the owner named but that left the page gives way to the element that had the focus.
    const target = [opener, previous].find((element) => element?.isConnected);
    previous = undefined;
    if (!returnFocus) return;
    if (!target) {
      // A window that got narrower may have taken both away with their toolbar: then the screen's heading takes the
      // focus. Only while nothing on the page has it, as a screen that replaced another focused its heading itself;
      // the closed dialog may still hold it until the browser's next layout.
      const active = document.activeElement;
      const lost = active === null || active === document.body || dialog?.contains(active) === true;
      if (lost) document.querySelector<HTMLElement>("h1[tabindex='-1']")?.focus({ focusVisible: byKey });
      return;
    }
    if (document.activeElement === target) target.blur();
    target.focus({ focusVisible: byKey });
  }

  /**
   * Escape: the owner decides, and closes the dialog by setting `open` to false. A `cancel` event that bubbles up from
   * an element inside, such as a file input's when its picker closes without a file, is no Escape and leaves the
   * dialog alone. A `cancel` the page can't prevent comes before a close the browser forces: `handleClose` asks the
   * owner then, once.
   */
  function handleCancel(event: Event): void {
    if (event.target !== event.currentTarget) return;
    if (!event.cancelable) return;
    event.preventDefault();
    onescape();
  }

  /**
   * A close this component didn't make while `open` is still true came from the browser: Chromium and the Firefox ESR
   * close the dialog on a second Escape without a click or key in between, after a `cancel` the page can't prevent.
   */
  function handleClose(): void {
    const ours = closing;
    closing = false;
    // Opened again before the close event came: the focus stays in the dialog.
    if (dialog?.open) return;
    if (!ours && open) {
      onescape();
      if (stays && open) {
        // The owner moves the focus, as after Escape.
        if (dialog) hidePopoversBefore(dialog);
        dialog?.showModal();
        return;
      }
    }
    restoreFocus();
    closed();
  }
</script>

<dialog
  bind:this={dialog}
  {id}
  class="dialog"
  aria-labelledby="{uid}-title"
  aria-describedby={describedby}
  oncancel={handleCancel}
  onclose={handleClose}
  onkeydown={() => (byKey = true)}
  onpointerdown={() => (byKey = false)}
>
  {#if nameAs === "heading"}
    <div class="title">
      <h2 bind:this={titleElement} id="{uid}-title">{title}</h2>
      {#if help}
        <IconButton
          icon="help"
          label={i18n.t("help.about", { title })}
          bind:element={helpButton}
          onclick={() => {
            if (help) helpDialog.show(help, helpButton);
          }}
        />
      {/if}
    </div>
  {/if}
  <div bind:this={scroller} class={["content", scrollCue && "scroll-cue"]}>
    {#if nameAs === "label"}
      <p bind:this={titleElement} id="{uid}-title" class="label">{title}</p>
    {/if}
    <div class="inner" bind:this={contentInner}>
      {@render children()}
    </div>
  </div>
  {#if footer}
    <div class="footer">
      {@render footer()}
    </div>
  {/if}
  <div class="actions" bind:this={actionsElement}>
    {@render actions()}
  </div>
</dialog>

<style>
  @layer components {
    /* In the middle of the window (the browser's place for a modal dialog), the content scrolling between the title and the actions. */
    .dialog {
      inline-size: 100%;
      max-inline-size: min(40rem, 100% - 2rem);
      max-block-size: 85dvh;
      /* The base styles take every margin away; the browser centres a modal dialog with auto margins. */
      margin: auto;
      padding: 0;
      border: 1px solid var(--r-border-strong);
      border-radius: var(--radius-sheet);
      background: var(--r-surface-raised);
      color: var(--r-text);
    }

    .dialog[open] {
      display: flex;
      flex-direction: column;
    }

    .dialog::backdrop {
      background: var(--r-backdrop);
    }

    /* The heading, and the "?" at the row's end when the dialog has help. */
    .title {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      padding: var(--space-4) var(--space-4) var(--space-3);
    }

    h2 {
      flex: 1 1 auto;
      min-inline-size: 0;
      margin: 0;
      font-size: var(--font-size-3);
    }

    .content {
      flex: 1 1 auto;
      min-block-size: 0;
      overflow: auto;
      padding-inline: var(--space-4);
    }

    /* The name as a label scrolls with the content; it brings the room that the heading has above it. */
    .label {
      margin: 0;
      padding-block: var(--space-4) var(--space-2);
      color: var(--r-text-muted);
      font-size: var(--font-size-1);
    }

    /*
     * The scroll cue: shadows fixed to the box's edges ("scroll"), each hidden under a cover of the dialog's colour
     * that scrolls with the content ("local") while the content reaches that edge. No script, and it works in the
     * Firefox ESR. Forced colours drop the backgrounds, and the cue with them.
     */
    .scroll-cue {
      background:
        linear-gradient(var(--r-surface-raised) 30%, transparent) center top / 100% 2.5rem no-repeat local,
        linear-gradient(transparent, var(--r-surface-raised) 70%) center bottom / 100% 2.5rem no-repeat local,
        radial-gradient(farthest-side at 50% 0, var(--r-shadow), transparent) center top / 100% 0.75rem no-repeat scroll,
        radial-gradient(farthest-side at 50% 100%, var(--r-shadow), transparent) center bottom / 100% 0.75rem no-repeat scroll;
      background-color: var(--r-surface-raised);
    }

    /* The focus ring of the scrolling box lies inside it: outside, the dialog's edges and the title would cut it. */
    .content:focus-visible {
      outline-offset: -2px;
    }

    .inner {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }

    /* No space of its own: what it holds brings its own room above it. */
    .footer {
      padding-inline: var(--space-4);
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: end;
      gap: var(--space-2);
      padding: var(--space-4);
    }
  }
</style>
