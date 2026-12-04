<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Built-in colour schemes: research

Every ratio and distance here was computed with the method in section 3. "Surface" means the Standard surface: oklch(99.5% 0 0) in light mode and oklch(21.5% 0 0) in dark mode. "dE" is ΔE OK, taken as the minimum over normal vision and the protan, deutan and tritan simulations. All sources were read on 2026-12-02.

## 1. Okabe-Ito (scheme "Color vision deficiency")

The palette comes from Okabe and Ito, *Color Universal Design*, https://jfly.uni-koeln.de/color/. The page shows the palette only as an image, so the hex values are taken from Wilke's table 19.1, https://clauswilke.com/dataviz/color-pitfalls.html.

| Name | Hex | oklch | vs light surface | vs dark surface |
| --- | --- | --- | --- | --- |
| black | #000000 | 0% 0 0 | 20.7 | 1.2 |
| orange | #E69F00 | 75.3% 0.158 77 | **2.22** | 7.78 |
| sky blue | #56B4E9 | 73.5% 0.117 236 | **2.27** | 7.59 |
| bluish green | #009E73 | 62.0% 0.130 165 | 3.37 | 5.12 |
| yellow | #F0E442 | 90.2% 0.172 105 | **1.30** | 13.25 |
| blue | #0072B2 | 53.2% 0.131 244 | 5.11 | 3.38 |
| vermilion | #D55E00 | 62.1% 0.170 48 | 3.81 | 4.53 |
| reddish purple | #CC79A7 | 67.9% 0.118 346 | 3.02 | 5.72 |

- **On a light surface,** orange, sky blue and yellow work only as pale fills. As lines they need darker variants.
- **On a dark surface,** black is replaced by the light ink, and blue only just passes 3:1.
- **Pairs that come closest:**

  | Vision | Closest pairs (dE) |
  | --- | --- |
  | normal | orange–vermilion 0.156 |
  | protan | blue–purple 0.090, green–purple 0.104 |
  | deutan | green–purple 0.079, sky blue–purple 0.101 |
  | tritan | orange–purple 0.084, vermilion–purple 0.091, green–blue 0.092 |

  jfly names the same confusions: blue–violet and sky blue–pink, and blue–green for tritans.
- **The palette's own floor** is about **0.08 dE**.

### Variants

Each variant keeps the hue and lowers or raises the lightness. Chroma drops only where the colour would leave the gamut.

| Colour | 3:1 on light | 4.5:1 on light | 4.5:1 on dark |
| --- | --- | --- | --- |
| orange | oklch(66.8% 0.138 77) #C38709 | oklch(56.8% 0.118 77) #9D6C03 | original |
| sky blue | oklch(66% 0.117 236) #3C9CD0 | oklch(55.5% 0.117 236) #0A7CAE | original |
| yellow | oklch(66.2% 0.140 105) #A09602 | oklch(55.7% 0.118 105) #7E7701 | original |
| vermilion | original | oklch(57.6% 0.156 48) #C05502 | original |
| purple | original | oklch(57.9% 0.118 346) #AB5B89 | original |
| blue | original | original | oklch(60.2% 0.131 244) #2987C9 |

**Darkening collapses pairs.** The darkened orange is only 0.006 from purple under the tritan simulation, and the darkened yellow only 0.009 from the darkened orange under the deutan simulation. Eight Okabe-Ito colours can't all reach 3:1 on white and stay apart. The slot order therefore gives pairs that collapse different line styles: accents 1, 4 and 7 are solid, 2, 5 and 8 dashed, 3 and 6 dotted.

### Proposed roles

| Role | Light | Dark | Notes |
| --- | --- | --- | --- |
| leave | #0072B2 (5.11) | #0072B2 (3.38) | White digits on it reach 5.19:1. In light mode the leave aura becomes the text colour, because a white halo vanishes on the surface. |
| mandatory | #C38709 (3.03) | #E69F00 (7.78) | Blue against orange is at least 0.23 dE in every simulation. Digits in the text colour reach 5.6:1 in light and 7.7:1 in dark mode. |
| holiday | oklch(94% 0.07 105) #F2EFB8 | oklch(40% 0.07 105) #4D4A17 | Keeps its dots. Text on it reaches 14.6:1 in light and 7.4:1 in dark mode. |
| weekend | as in Standard | as in Standard | Keeps its hatch. |
| other plan | #CC79A7 (3.02) | #CC79A7 (5.72) | Its border is dashed and accent 3 is dotted. Bluish green would repeat issue 0028 (other-plan colour close to a source accent), because accent 5 is dashed. Its distance from leave under protan is 0.090. |
| overdraft | #C05502 (4.56) | oklch(70% 0.15 48) #E87E42 (6.23) | |
| today | #D55E00 (3.81) | #D55E00 (4.53) | Today is a ring and the overdraft is text, so the two never take the same form. |
| focus, selection | the text colour | the text colour | Okabe-Ito's black, and unlike every hue. |

| Accent | Hue | Light | Dark |
| --- | --- | --- | --- |
| 1 | sky blue | #3C9CD0 (3.01) | #56B4E9 (7.59) |
| 2 | vermilion | #D55E00 (3.81) | #D55E00 (4.53) |
| 3 | purple | #CC79A7 (3.02) | #CC79A7 (5.72) |
| 4 | orange | #C38709 (3.03) | #E69F00 (7.78) |
| 5 | bluish green | #009E73 (3.37) | #009E73 (5.12) |
| 6 | yellow | oklch(50% 0.106 105) #6D6600 (5.85) | #F0E442 (13.25) |
| 7 | grey | oklch(50% 0 0) (5.91) | oklch(65% 0 0) (5.42) |
| 8 | ink | oklch(22% 0 0) (17.1) | oklch(93% 0 0) (14.3) |

Each slot keeps its hue in both modes. How far apart the accents are:

- Accents with the same line style: at least 0.112 dE (vermilion–green).
- Accents against leave: at least 0.090 dE (purple under protan).
- Pairs with different line styles still come close: orange–purple 0.006 under tritan in light mode, and sky blue–green, yellow–grey and purple–grey all under 0.05.

## 2. High contrast

### What established themes do

| Source | What it does |
| --- | --- |
| Windows contrast themes (https://learn.microsoft.com/en-us/windows/apps/design/accessibility/high-contrast-themes) | A constrained palette, "typically at or above 7:1". Eight roles in pairs: Window/WindowText, Hotlight (links), GrayText (disabled only), Highlight/HighlightText, ButtonFace/ButtonText. Borders only for the contrast theme, 2 px on flyouts. |
| VS Code (https://code.visualstudio.com/api/references/theme-color, https://raw.githubusercontent.com/microsoft/vscode/main/src/vs/platform/theme/common/colors/baseColors.ts) | Adds `contrastBorder`, "an extra border around elements". hcDark: focus #F38518 (orange), border #6FC3DF, text #FFFFFF. hcLight: focus #006BBD, border #0F4A85, text #292929. |
| GitHub Primer (https://unpkg.com/@primer/primitives@11.10.0/dist/css/functional/themes/light-high-contrast.css, …/dark-high-contrast.css) | Light: background #FFFFFF, text #010409, muted #454C54, focus #0349B4, danger #960D1E. Dark: #010409, #FFFFFF, muted #B7BDC8, accent #74B9FF, danger #FF9492. The muted border is the same colour as the default border and the muted text: there are no faint dividers. |
| macOS "Increase contrast" (https://support.apple.com/guide/mac-help/unac089) | Strengthens "borders around buttons or boxes". Firefox reports it as `prefers-contrast: more` (https://bugzilla.mozilla.org/show_bug.cgi?id=1691793). |
| WCAG 2.2 (https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html, https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) | SC 1.4.6: 7:1 for text, 4.5:1 for large text, never rounded. SC 1.4.11: 3:1 against adjacent colours for controls and for the parts of a graphic "required … to understand" it. |

### A fill can't meet 3:1 and carry 7:1 digits

A fill reaches 3:1 against white only if Y ≤ 0.30, and black digits reach 7:1 on it only if Y ≥ 0.30. The same holds in dark mode. So in high contrast the day-type fills stay light, and their contrast comes from an **opaque pattern ink of at least 7:1 against its fill**. This follows issue 0061 (borders and day-type fills under 3:1 contrast). For comparison, Standard's pattern reaches 1.3:1.

Leave stays solid, so it is the strongest mark. Mandatory leave stripes its colour with the surface, not with the text, so it reads lighter than leave.

| Role | Light | Ratio | Dark | Ratio |
| --- | --- | --- | --- | --- |
| surface | #FFFFFF | – | #000000 | – |
| surface sunken | oklch(95% 0 0) | – | oklch(17% 0 0) | – |
| text | #000000 | 21 | #FFFFFF | 21 |
| text muted | oklch(40% 0 0) #484848 | 9.2 | oklch(80% 0 0) #BEBEBE | 11.2 |
| border = border strong | oklch(45% 0 0) #555555 | 7.4 | oklch(72% 0 0) #A4A4A4 | 8.5 |
| leave | oklch(43% 0.135 257) #134D98 | 8.2, white digits 8.2 | oklch(81% 0.095 245) #8CC8FB | 11.7, black digits 11.7 |
| mandatory | oklch(40% 0.16 300) #57288F | 10.0 | oklch(80% 0.11 300) #C8AEFA | 10.9 |
| weekend fill | oklch(90% 0 0) | 1.35 | oklch(28% 0 0) | 1.44 |
| holiday fill | oklch(93% 0.07 95) #F6E8B3 | 1.22 | oklch(30% 0.06 95) #372D02 | 1.54 |
| required work ½ fill | oklch(96% 0 0) | – | oklch(20% 0 0) | – |
| day pattern (opaque) | oklch(35% 0 0) | 8.4 / 9.2 on weekend / holiday | oklch(80% 0 0) | 7.8 / 7.3 |
| other plan (2 px dashed) | oklch(48% 0.21 330) #990F94 | 7.4 | oklch(78% 0.15 330) #EC92E5 | 9.8 |
| overdraft | oklch(42% 0.16 27) #901114 | 9.2 | oklch(80% 0.11 25) #FDA19A | 10.8 |
| today | oklch(52% 0.13 52) #A14F09 | 5.8 | oklch(80% 0.13 60) #FBA962 | 10.9 |
| focus, selection | #000000 | 21 | #FFFFFF | 21 |

- **Leave against the day-type fills:** 6.3:1 against weekend and 7.0:1 against holiday in light mode, 7.9:1 against weekend in dark mode.
- **Weekend against holiday:** only 1.1:1 as fills. The pattern's shape tells them apart.
- **Rings on leave:** a ring on a leave fill reaches only about 1.4:1, so the ring needs a 1 px gap in the surface colour. Focus is the text colour because blue belongs to leave; VS Code and Primer use a colour of their own for focus.

| Accent | Light (≥ 4.5) | Dark (≥ 7) |
| --- | --- | --- |
| 1 sky blue | oklch(56% 0.117 236) #0E7EAF | #56B4E9 |
| 2 vermilion | oklch(58.1% 0.158 48) #C25601 | oklch(68.6% 0.17 48) #EB7327 |
| 3 olive / yellow | oklch(45% 0.095 105) #5D5801 | #F0E442 |
| 4 purple | oklch(50% 0.118 346) #914471 | oklch(68.9% 0.118 346) #CF7CAA |
| 5 green | oklch(55% 0.114 165) #078661 | oklch(65.5% 0.13 165) #21A97D |
| 6 grey | oklch(55% 0 0) | oklch(80% 0 0) |
| 7 ink | #000000 | #FFFFFF |
| 8 brown / orange | oklch(40% 0.10 60) #6D3800 | oklch(80% 0.12 77) #E9B35E |

How far apart the accents are:

- Accents with the same line style: at least 0.095 dE.
- Sky blue against leave: 0.066 dE. Acceptable, because a lane lies on a band in the surface colour.
- Pairs with different line styles: as close as 0.021 (sky blue–green).

## 3. Checks in plain TypeScript

1. **oklch to linear sRGB.** Compute a = C·cos h and b = C·sin h, then apply Ottosson's inverse matrices (https://bottosson.github.io/posts/oklab/):
   - l′ = L + 0.3963377774a + 0.2158037573b
   - m′ = L − 0.1055613458a − 0.0638541728b
   - s′ = L − 0.0894841775a − 1.2914855480b
   - Cube each of l′, m′ and s′ to get l, m and s, then:
     - R = 4.0767416621l − 3.3077115913m + 0.2309699292s
     - G = −1.2684380046l + 2.6097574011m − 0.3413193965s
     - B = −0.0041960863l − 0.7034186147m + 1.7076147010s
2. **Gamut.** A channel outside [0, 1] is out of gamut. CSS gamut-maps by reducing chroma with a JND of 0.02 (https://www.w3.org/TR/css-color-4/#gamut-mapping). A check should assert that every token is in gamut within ±1e-4, and the author should reduce C in steps of 0.002 until it is. Clipping shifts the hue.
3. **WCAG contrast** (https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html).
   - Y = 0.2126R + 0.7152G + 0.0722B on linear channels.
   - From sRGB, decode each channel first: c ≤ 0.04045 ? c/12.92 : ((c + 0.055)/1.055)^2.4.
   - The ratio is (Y₁ + 0.05)/(Y₂ + 0.05), lighter over darker, not rounded.
   - A translucent pattern is mixed in encoded sRGB (`in srgb`). Mixing in linear light underestimates the contrast about threefold.
4. **CVD simulation, on linear RGB.** DaltonLens recommends Viénot 1999 for protan and deutan and Brettel 1997 for tritan. It finds Machado 2009 weaker for dichromacy (https://daltonlens.org/opensource-cvd-simulation/). The matrices below come from https://raw.githubusercontent.com/DaltonLens/libDaltonLens/master/libDaltonLens.c and are row-major:
   - **Viénot protan:** [0.11238 0.88762 0; 0.11238 0.88762 0; 0.00401 −0.00401 1]
   - **Viénot deutan:** [0.29275 0.70725 0; 0.29275 0.70725 0; −0.02234 0.02234 1]
   - **Brettel tritan:**
     - Take n = (0.03901, −0.02788, −0.01113).
     - If n·rgb ≥ 0, use T1 = [1.01277 0.13548 −0.14826; −0.01243 0.86812 0.14431; 0.07589 0.80500 0.11911].
     - Otherwise use T2 = [0.93678 0.18979 −0.12657; 0.06154 0.81526 0.12320; −0.37562 1.12767 0.24796].
     - Clip the result to [0, 1].
   - **Machado, severity 1.0** (https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html), for comparison:
     - protan: [0.152286 1.052583 −0.204868; 0.114503 0.786281 0.099216; −0.003882 −0.048116 1.051998]
     - deutan: [0.367322 0.860646 −0.227968; 0.280085 0.672501 0.047413; −0.011820 0.042940 0.968881]
     - tritan: [1.255528 −0.076749 −0.178779; −0.078411 0.930809 0.147602; 0.004733 0.691367 0.303900]
5. **Distance.** ΔE OK is the Euclidean distance in OKLab, roughly ΔE2000 / 100, with a JND of 0.02. No consensus threshold for "distinguishable" was found. Petroff's *Accessible Color Sequences* requires at least 18 CAM02-UCS units between 8 colours, as the minimum over normal vision and the Machado simulations, plus a lightness gap (https://arxiv.org/html/2107.02270v3).
   - **Proposed thresholds:**
     - ≥ 0.08 (Okabe-Ito's own floor) where colour alone must tell two marks apart: leave against the accents and against mandatory leave.
     - ≥ 0.10 between accents with the same line style.
     - A floor of 0.02 for every other pair. The pairs that fall below it, such as orange–purple at 0.006, are listed as exceptions.

## 4. Print

- **Backgrounds may not print.** The print root sets `print-color-adjust: exact`, but browsers may ignore it, and users can switch background graphics off (https://developer.mozilla.org/en-US/docs/Web/CSS/print-color-adjust). restlos's marks already work without backgrounds (`docs/dev/en/reference/print.md`, "Paper").
- **The paper tokens stay the same in every scheme.** Paper, ink, line and muted text are black, white and greys. Only the colour roles change with the scheme.
- **High contrast** prints its light values, which are already at least 4.5:1 on white. The one exception is the opaque pattern at oklch(35%): give it a 0.25 mm stroke, like the grid lines, so it doesn't print as a solid grey. Fine lines print light (https://downloads.canon.com/iRADV_Manuals/C7000_C9000/iRADV_C9000_C7000Srs_emanual/contents/pr-ir_026c/func.html).
- **Color vision deficiency** prints its light values, with one change: the digits on leave. A dark halo prints as a blot. A full leave day therefore gets white digits without a halo (5.19:1). On a split day the digits are ink with a paper halo, as in Standard.
  - Pale fills may vanish on a laser printer. Their dots and hatch carry the day type.
- **Black-and-white output** turns hues of equal lightness into one grey: vermilion and green are both at L 62 %. Line styles and letters carry the difference, as restlos already ensures.
