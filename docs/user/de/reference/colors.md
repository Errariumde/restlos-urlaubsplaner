<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Farben

restlos zeichnet in einer Darstellung und einem Farbschema. Die Darstellung wählt helle oder dunkle Farben, das Schema welche Farben. Beides sind Einstellungen dieses Geräts ([Einstellungen](settings#display)). Eine Änderung gilt sofort, auch in den anderen offenen Tabs.

## Darstellung {#mode}

- **{ui:toolbar.mode.light}** und **{ui:toolbar.mode.dark}:** dunkle Schrift auf hellen Flächen oder helle Schrift auf dunklen Flächen.
- **{ui:toolbar.mode.auto}:** folgt der hellen oder dunklen Einstellung des Systems, auch wenn sie sich ändert, während restlos offen ist. Das ist die Vorgabe.

Der Schalter {ui:toolbar.mode} in der Werkzeugleiste stellt die Darstellung ein, in der kompakten Werkzeugleiste im Menü {ui:toolbar.more}. Der Dialog {ui:settings.title} hat denselben Schalter.

## Farbschemas {#schemes}

Die Auswahl {ui:settings.scheme} im Dialog {ui:settings.title} stellt das Schema ein. Jedes Schema hat Farben für beide Darstellungen. Vorgabe ist {ui:settings.scheme.standard}.

- **{ui:settings.scheme.standard}:** ruhige Farben. Die Tagesarten haben helle Flächen mit zarten Mustern, und nur eigener Urlaub und Pflichturlaub sind kräftige Farben.
- **{ui:settings.scheme.contrast}:** für Menschen, die schlecht sehen. Die Flächen sind weiß oder schwarz, die Ränder kräftig, und die Schrift hat den stärksten Kontrast. Die Tagesarten haben dunkle Muster, sodass die Form des Musters sie unterscheidet. Urlaub ist eine volle Fläche und die stärkste Markierung. Pflichturlaub hat Streifen in der Farbe der Fläche. Die Tageszahlen haben einen Umriss, und der Ring eines ausgewählten Tages ist breiter.
- **{ui:settings.scheme.cvd}:** für Menschen, die Rot und Grün oder Blau und Gelb schwer unterscheiden. Seine Farben bleiben bei diesen Arten der Farbenblindheit unterscheidbar. Sie folgen der Palette von Okabe und Ito. Urlaub ist blau, Pflichturlaub orange und ein Feiertag gelb. Einige Farben von Quellen liegen trotzdem nah beieinander. Ihre Namen unterscheiden diese Quellen immer. Bei bis zu neun Quellen mit der Farbe ihres Platzes tun das auch ihre Linienarten.

## Wo das Schema gilt {#applies}

- **Der Bildschirm:** in beiden Darstellungen.
- **Der Druck des Browsers:** Die Blätter drucken in den hellen Farben des Schemas, gleich in welcher Darstellung ([Drucken](print)).
- **Nicht der Typst-Export:** Eine `.typ`-Datei und ihre Vorlagen behalten ihre eigenen Farben ([Drucken](print#typst)).
- **Eigene Farben von Quellen:** Eine Kalenderquelle mit eigener Farbe aus einer Datei behält diese Farbe in der Datei. restlos zeigt die Quelle in einer seiner acht Farben, der ihres Platzes in der Liste, und diese Farbe wechselt wie die anderen mit dem Schema ([Kalenderquellen](calendar-sources)).

## Kontrastdesigns des Systems {#system}

Ein Kontrastdesign des Systems ersetzt die Farben von restlos durch seine eigenen: ein Kontrastdesign von Windows oder die Einstellung von Firefox, die die Farben von Seiten überschreibt. Die Tagesarten behalten ihre Muster, in den Farben des Designs. Solange ein solches Design an ist, sagt ein Hinweis unter der Auswahl {ui:settings.scheme} das. Der Druck des Browsers behält die Farben des Schemas.
