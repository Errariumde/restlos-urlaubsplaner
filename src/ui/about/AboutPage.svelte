<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: EUPL-1.2
-->
<script lang="ts">
  // The help's About page: the logo, the version, the data status of the holiday rules, where to get the source and
  // report bugs, restlos's licence and the licence of each bundled component, from the build's About data.
  import { dayFromIso } from "../../engine/days.ts";
  import { formatDate } from "../i18n/format.ts";
  import { i18n, type Locale } from "../i18n/i18n.svelte.ts";
  import { settings } from "../state/settings.svelte.ts";
  import { logoUrl } from "./logo.ts";
  import type { AboutData, HolidayStatus } from "./types.ts";

  interface Props {
    data: AboutData;
    locale: Locale;
  }

  let { data, locale }: Props = $props();

  const t = (key: string, args?: Record<string, string | number>): string => i18n.t(key, args, locale);

  const EUPL_LANGUAGES = "https://interoperable-europe.ec.europa.eu/collection/eupl/eupl-text-eupl-12";

  /** The licences of what restlos itself ships besides its code, each with the label of what it covers. */
  const LICENCES: readonly { label: () => string; name: string; href: string }[] = [
    { label: () => t("about.helpTexts"), name: "CC BY 4.0", href: "https://creativecommons.org/licenses/by/4.0/" },
    { label: () => t("about.examples"), name: "MIT-0", href: "https://spdx.org/licenses/MIT-0.html" },
    { label: () => t("about.artwork"), name: "CC BY-SA 4.0", href: "https://creativecommons.org/licenses/by-sa/4.0/" },
    { label: () => t("about.wordmark"), name: "SIL Open Font License 1.1", href: "https://openfontlicense.org/" },
  ];

  const date = (iso: string): string => formatDate(dayFromIso(iso), locale, "longNoWeekday");

  function holidays(status: HolidayStatus): string {
    const country = t(status.nameKey);
    return status.first === status.last
      ? t("about.holidays", { country, date: date(status.first) })
      : t("about.holidaysRange", { country, first: date(status.first), last: date(status.last) });
  }

  /** The logo's URL with the text colour read from the page; none until it is read, so no frame shows a wrong colour. */
  let logo = $state<string>();

  /**
   * Reads the page's text colour into the logo, and again when the app's mode or colour scheme, the system's colour
   * scheme or forced colours change. The colour is computed by the browser, so it can't be derived; the attachment reruns
   * on a change of the mode or the colour scheme, also one from another tab.
   */
  function readColour(element: HTMLDivElement): () => void {
    void settings.values.mode;
    void settings.values.scheme;
    const update = (): void => {
      logo = logoUrl(data.logo, getComputedStyle(element).color);
    };
    update();
    const queries = [matchMedia("(prefers-color-scheme: dark)"), matchMedia("(forced-colors: active)")];
    for (const query of queries) query.addEventListener("change", update);
    return () => {
      for (const query of queries) query.removeEventListener("change", update);
    };
  }
</script>

{#snippet external(href: string, text: string)}
  <a {href} target="_blank" rel="noopener noreferrer">{text}&#32;<span>{t("help.externalNote")}</span></a>
{/snippet}

{#snippet url(href: string)}
  {@render external(href, href.replace(/^https:\/\//, ""))}
{/snippet}

<div class="about-page" {@attach readColour}>
  <h2 tabindex="-1" data-help-title>{t("about.title")}</h2>
  {#if logo !== undefined}
    <img class="logo" src={logo} alt="" />
  {/if}
  <p>{t("app.subtitle")}</p>
  <p>{t("about.version", { version: data.version })}</p>
  {#each data.holidays as status (status.country)}
    <p>{holidays(status)}</p>
  {/each}
  <p>{t("about.newerData")}</p>
  <p>{t("about.source")} {@render url(data.repository)}</p>
  <p>{t("about.report")} {@render url(`${data.repository}/issues/new/choose`)}</p>

  <h3>{t("about.licenceHeading")}</h3>
  <p>{t("about.licence")}</p>
  <p>{t("about.copyright")}</p>
  <details>
    <summary>{t("about.euplText")}</summary>
    <pre lang="en">{data.licence.text}</pre>
  </details>
  <p>{t("about.euplLanguages")} {@render url(EUPL_LANGUAGES)}</p>
  <p>{t("about.passOn")}</p>
  <ul>
    {#each LICENCES as licence (licence.href)}
      <li>{licence.label()} {@render external(licence.href, licence.name)}</li>
    {/each}
  </ul>

  <h3>{t("about.software")}</h3>
  {#each data.components as component (component.name)}
    <h4>{t("about.component", { name: component.name, version: component.version })}</h4>
    <p>{t("about.componentLicence")} <span lang="en">{component.licence}</span></p>
    {#if component.source !== undefined}
      <p>{t("about.componentSource")} {@render url(component.source)}</p>
    {/if}
    <details>
      <summary>{t("about.licenceTextOf", { name: component.name })}</summary>
      <pre lang="en">{component.text}</pre>
    </details>
  {/each}
</div>

<style>
  @layer components {
    .about-page {
      line-height: 1.5;

      & h2 {
        margin-block: 0 var(--space-3);
        font-size: var(--font-size-3);
      }

      & h3 {
        margin-block: var(--space-5) var(--space-2);
        font-size: var(--font-size-2);
      }

      & h4 {
        margin-block: var(--space-4) var(--space-2);
        font-size: var(--font-size-2);
      }

      & h2,
      & h3,
      & h4,
      & p,
      & li,
      & a,
      & summary {
        overflow-wrap: anywhere;
      }

      & p,
      & ul,
      & details {
        margin-block: 0 var(--space-3);
      }

      & ul {
        padding-inline-start: var(--space-5);
      }

      & .logo {
        display: block;
        inline-size: min(12rem, 60%);
        block-size: auto;
        margin-block: 0 var(--space-3);
      }

      & pre {
        margin-block: var(--space-2) 0;
        font-family: inherit;
        font-size: var(--font-size-2);
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }
    }
  }
</style>
