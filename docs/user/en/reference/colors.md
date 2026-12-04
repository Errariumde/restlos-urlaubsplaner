<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Colors

restlos draws in a mode and a color scheme. The mode chooses light or dark colors, the scheme which colors. Both are settings of this device ([Settings](settings#display)), and a change applies at once, also in the other open tabs.

## Mode {#mode}

- **{ui:toolbar.mode.light}** and **{ui:toolbar.mode.dark}:** dark text on light surfaces, or light text on dark surfaces.
- **{ui:toolbar.mode.auto}:** follows the light or dark setting of the system, also when it changes while restlos is open. It is the default.

The switch {ui:toolbar.mode} on the toolbar sets the mode, on the compact toolbar in the menu {ui:toolbar.more}. The dialog {ui:settings.title} has the same switch.

## Color schemes {#schemes}

The choice {ui:settings.scheme} in the dialog {ui:settings.title} sets the scheme. Each scheme has colors for both modes. The default is {ui:settings.scheme.standard}.

- **{ui:settings.scheme.standard}:** calm colors. The day types have pale fills with faint patterns, and only own leave and mandatory leave are strong colors.
- **{ui:settings.scheme.contrast}:** for people with low vision. Surfaces are white or black, borders are strong, and text has the highest contrast. The day types have dark patterns, so the shape of the pattern tells them apart. Leave is a solid fill and the strongest mark, and mandatory leave has stripes in the surface color. The day numbers have an outline, and the ring of a selected day is wider.
- **{ui:settings.scheme.cvd}:** for people who tell red and green, or blue and yellow, apart with difficulty. Its colors stay apart in these kinds of color blindness. They follow the palette of Okabe and Ito. Leave is blue, mandatory leave orange and a public holiday yellow. A few source colors still come close to each other. Their names always tell these sources apart. With up to nine sources that each keep the color of their place, their line styles do too.

## Where the scheme applies {#applies}

- **The screen:** in both modes.
- **The browser print:** the sheets print in the scheme's light colors, whatever the mode ([Print](print)).
- **Not the Typst export:** a `.typ` file and its templates keep their own colors ([Print](print#typst)).
- **Own colors of sources:** a calendar source with its own color from a file keeps that color in the file. restlos shows the source in one of its eight colors, the one of its place in the list, and that color changes with the scheme like the others ([Calendar sources](calendar-sources)).

## Contrast themes of the system {#system}

A contrast theme of the system replaces the colors of restlos with its own: a Windows contrast theme, or the setting of Firefox that overrides the colors of pages. The day types keep their patterns, drawn in the theme's colors. While such a theme is on, a hint below the choice {ui:settings.scheme} says so. The browser print keeps the scheme's colors.
