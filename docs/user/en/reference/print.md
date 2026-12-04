<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Print

The dialog {ui:print.title} prints one sheet of the plan on screen through the browser's print. {ui:toolbar.print} in the menu {ui:toolbar.file}, or in {ui:toolbar.more} on the compact toolbar, opens it. The browser's print needs no other program. Its "Save as PDF" makes a PDF of the sheet.

The dialog holds, in this order: the choice of the [sheet](#sheets), the [settings of the chosen sheet](#options), a hint on the browser's print, the [Typst part](#typst) and the actions {ui:dialog.close} and {ui:print.submit}. The hint says that "Save as PDF" in the browser's print dialog makes a PDF, and that its headers and footers are best turned off. In English, it adds that the A4 sheets need "scale to fit" on Letter paper.

On opening, the dialog's title takes the focus. A change of a choice never moves the focus. {ui:dialog.close} and Escape close the dialog. The focus goes back to {ui:toolbar.file} or {ui:toolbar.more}.

The choices stay while their plan is on screen: the headings as typed, one for the leave overview and one for both wall sheets, the name, the periods taken off the sheet, the signature lines, the wall sheets' switches, and whether the Typst part is open and its output. They start afresh when another plan shows. A heading not typed follows the language of the app. The choices are not stored, the name neither.

## Sheets {#sheets}

{ui:print.sheet} is a choice of three sheets, each with a one-line description. The settings after it change with the sheet.

- **{ui:sheet.name.overview}:** A4 portrait. A table of the plan's charged leave, one row per period of one kind.
- **{ui:sheet.name.band}:** A4 landscape. The plan's days in one column per month.
- **{ui:sheet.name.tiles}:** A4 portrait. The plan's days in one tile per month.

The dialog opens on the sheet last printed, or downloaded with Typst, from the dialog for the plan on screen. Without one, it opens on the sheet of the view: the month tiles in the month tiles view, the year band in the month columns view. A sheet chosen but not printed lasts until the dialog closes. A print or a download makes the sheet the preset only once it ran; one that fails leaves the preset as it was.

The sheets print in their light colours, whatever the mode and forced colours. No mark needs a background colour: text, borders and fills print with the browser's background graphics off.

### The leave overview

The sheet has a head, a table, and below the table the sum, the allowance block and a footnote. Its marks are text and lines, never colour alone.

- **Head:** the heading; the name, when one is typed; the plan's period as the toolbar shows it; and today's date.
- **Periods:** a period is a run of the plan period's days with charged leave of one kind, own leave or mandatory leave. The run bridges days whose required work is 0. Any other day of the period ends it. A period that would run over the period's edge is cut there.
- **First and last day:** the run's first and last day with charged leave of its kind. The bridged days around them are not part of the period.
- **Kinds:** leave from another plan is in no period. A day with charged leave of both kinds is in one period of each kind.
- **Order:** by last day, then by first day, then own leave before mandatory leave.
- **Columns:** the first and the last day, the days, the kind, the partial days and the allowance left. The days are written down to 1/32.
- **Partial days:** a day of a period whose charged leave of the period's kind is less than its required work. Each run of that leave without a gap on such a day has a note. Leave of the other kind between two parts of that leave makes two runs. A note has the run's date, its share and its place in the day: the morning, the afternoon, from the start of the day, until the end of the day, or the middle of the day.
- **Left:** the allowance less the cost of every day of the plan period up to the period's last day, own and mandatory leave together. It may be negative. It counts the periods not printed too. The last period has the plan's remaining allowance.
- **Left from period to period:** it never grows. From one period to the next one apart from it in time, it goes down by the next period's days. Where an own leave period and a mandatory leave period share a day, each one's value already counts the other one's days up to its own last day.

The table prints the periods ticked in {ui:print.overview.rows}. Each run of periods not ticked, before the first printed period or between two printed periods, makes one line. Such a line is grey and in italics, with {ui:sheet.overview.gap}, the sum of the run's days and the left value of its last period. No such line follows the last printed period. The table's head repeats on every page, and a line never splits.

Below the table, kept together:

- **Sum:** the days of the printed periods, per kind when both kinds are printed.
- **Allowance block:** the allowance, the planned days and the days left. Over the allowance, it says by how much.
- **Footnote:** only days with required work count, 1 day is a full day of required work, and the left column counts the periods not listed too.

With {ui:print.overview.signatures}, four lines follow: the name, the substitute, date and signature, and date and the manager's signature. Each is a line with its label below it. The name line holds the typed name, else it is blank. The sheet never calls the leave requested or approved. A plan without periods prints the head, an empty table and the allowance block.

### The wall sheets

The year band and the month tiles show the plan's days as the calendar views do, every day of every month of the period.

- **Head:** the heading. A heading that doesn't fit one line wraps. An empty heading, or one of only spaces, is left out, and the rest of the head stays. With {ui:print.allowance}, the head has the allowance line: the allowance, the planned days and the days left, or how far the plan is over its allowance.
- **Legend:** below the head, in as many lines as it needs. It has each mark that occurs in the period, with its letter and its name. With {ui:print.sources}, it has each shown calendar source with a day in the period, with its line, its number from 1 and its name, in the order of the sources list.
- **A long legend:** the months move down. Year band rows that no longer fit go on the next paper page, below the repeated month heads. On the month tiles, a row of tiles that no longer fits begins the next paper page.
- **Year band:** A4 landscape, 13 months a page, and the rest on the next page. One column per month, headed by the month's name, and by the year when the period spans more than one calendar year. One row per day of the month. With {ui:toolbar.align}, the rows are the weekdays' positions, headed by the weekday.
- **A cell of the year band:** the weekday, or with {ui:toolbar.align} the day of the month; the day's letters; a public holiday's name, cut to the cell's width. With {ui:toolbar.weeks}, the cell of each week's first day and of the period's first day has the week's number.
- **Month tiles:** A4 portrait, 15 months a page in 3 columns of 5, and the rest on the next page. With {ui:toolbar.weeks}, a column at the start of each tile holds the week numbers.
- **A cell of the month tiles:** the day of the month and the day's letters. The cell has no holiday names.

### Marks

| Day | Letter | Drawn |
| --- | --- | --- |
| a whole day of own leave | {ui:sheet.mark.leave} | a frame of one line |
| a whole day of mandatory leave | {ui:sheet.mark.mandatory} | a frame of a double line |
| a share of either kind | the amount before the letter of the whole day | the share's parts, filled where they lie in the day, and the frame of its kind; the double line when the day has both kinds |
| leave from another plan | {ui:sheet.mark.otherPlan} | the letter |
| a public holiday | {ui:sheet.mark.holiday} | the letter |
| no required work and no public holiday | {ui:sheet.mark.off} | the letter, and the cell's text thinner and grey |

- **A share with a slash on the month tiles:** an amount written with a slash, such as 1/32, is wider than the cell with its letter. Its letter stands beside the day of the month, and the amount takes the second line in smaller text.
- **Calendar sources:** a source draws a line in its line style and its colour, in up to three lanes as on screen. A fourth source isn't drawn. The first day of each run shows the source's number.
- **Black and white:** the letters keep the leave and the day types, and the line style and the number keep the sources. Week numbers are a column or a text, and the alignment is the order of the rows.

## Settings of the sheet {#options}

For {ui:sheet.name.overview}:

- **{ui:print.overview.heading}:** preset to the sheet's name and the period's calendar years, such as "Leave overview 2027". Its hint gives an example for a sheet that is handed in.
- **{ui:print.name}:** empty at first.
- **{ui:print.overview.rows}:** {ui:print.overview.all} and {ui:print.overview.none}, then one checkbox per period, all ticked at first. A checkbox's label names the period's first and last day, its days, its kind and its partial days, as the sheet's notes do. Below them, a line counts the ticked periods and all periods. A plan without periods has a line that says so in their place.
- **Ticks:** a period is ticked unless it was taken off, so a period that an edit brings is ticked. {ui:print.overview.all} and {ui:print.overview.none} keep the focus, and the line above the actions says the count.
- **Before the periods:** before the first periods come, and after a failure before them, the group has no periods, no buttons and no count. It is busy while they are being computed, and after a failure an alert says why.
- **{ui:print.overview.signatures}:** off at first. Its hint names the lines.

For {ui:sheet.name.band} and {ui:sheet.name.tiles}:

- **{ui:print.heading}:** one heading for both sheets, preset to "Leave" and the period's calendar years, such as "Leave 2027".
- **{ui:toolbar.weeks}, and for the year band {ui:toolbar.align}:** preset from the app's settings. Changing them here leaves the app's settings alone.
- **{ui:print.sources}:** on at first. The sheet has the calendar sources that the calendar shows.
- **{ui:print.allowance}:** off at first.

The years are the period's calendar year, such as "2027"; two years, such as "2027/28"; or the first and the last of more years, such as "2027–2029".

## Printing

{ui:print.submit} prints the chosen sheet with its settings through the browser's print. The dialog stays open, the focus stays on {ui:print.submit}, and nothing is announced.

- **Waiting:** while the leave overview is chosen, its periods for the ticks that show are being computed and at least one period is ticked, {ui:print.submit} is unavailable for a moment. It keeps the focus, a press prints nothing, and nothing prints when the periods come. The wall sheets never wait.
- **Once per press:** the second click of a double click and the repeats of a held Enter or Space print nothing. A key that went down while {ui:print.submit} was unavailable prints nothing until it is released, also on its repeats after the periods come.
- **No period ticked:** with the leave overview chosen and periods in the plan but none ticked, {ui:print.submit} prints nothing, also while the periods are being computed. The alert {ui:print.noRows} stands at the start of {ui:print.overview.rows}, which takes the focus and scrolls into view. The alert goes when a period is ticked or another sheet is chosen.
- **A failure:** an alert stands above the actions. While the leave overview is chosen, it says that the periods couldn't be computed, and a press tries again and prints nothing. When restlos has stopped working because of an error, the alert has the main screen's text for that, whichever sheet is chosen, also when this happens while the dialog is open. Then {ui:print.submit} and {ui:typ.download} print and download nothing and show the alert again.

{shortcut:print} with the dialog open prints the dialog's sheet as it stands. While the periods are being computed, the leave overview then has the periods computed before, or before the first ones only its head. Without the dialog, {shortcut:print} and the browser's print menu print the sheet of the view ([Keyboard shortcuts](keyboard-shortcuts#file)): its heading "Leave" and the years, calendar weeks and alignment from the app's settings, the calendar sources, and no allowance line. Without a plan on the main screen, the browser prints the page as it shows.

## As a PDF with Typst {#typst}

{ui:typ.heading} is a part of the dialog after the print hint, closed at first. It downloads the chosen sheet with its settings as a Typst file, with the sheet's built-in template or an [own template](typst-templates) of the plan. Typst, outside the app, makes the PDF. Opening and closing the part keeps the focus on it.

Its parts, in this order:

1. **The intro:** what Typst is, and that {ui:print.submit} gives a PDF without it.
2. **{ui:typ.template}:** only while the plan has own templates. The first option is the chosen sheet's built-in template, then each own template by its name, in the plan's order. A template that restlos can't write is unavailable, with its reason after its name: its first two lines aren't a template's, or its data version isn't the app's. While an own template is chosen, two paragraphs follow. One names the template's sheet, chosen in {ui:print.sheet}. The other is a warning for every own template: Typst runs the template, which can read files in its folder and put them into the PDF; it asks for trusted templates only and a new, empty folder.
3. **{ui:typ.templates}:** shows the [templates page](#templates).
4. **{ui:typ.what}:** {ui:typ.one}, the preset, or {ui:typ.zip}. Each has its description below it. With an own template with images, the single file's description names the package "based", which Typst then fetches once. The project's description names the images only for a template that has them.
5. **{ui:typ.next}:** the steps of the chosen output. For the single file: typst.app, the command `typst compile` with the file's name, and the Typst program, then a sentence that on typst.app the leave goes to another service. For the project: unpacking it, the command `typst watch plan.typ` and its README.
6. **What the file holds:** a sentence, per sheet. For a wall sheet, it names the allowance and the calendar sources only when their switches are on.
7. **{ui:typ.download}:** downloads the file.
8. **A line:** it names the downloaded file.

The choice in {ui:typ.template}:

- **Sheets:** choosing an own template chooses its sheet in {ui:print.sheet}. Choosing another sheet sets {ui:typ.template} back to the built-in one, and it stays so when the template's sheet is chosen again.
- **Kept:** the choice is kept with the other choices, while the template's sheet is the sheet the dialog opens on.
- **A template that goes:** a template that leaves the plan, by its removal or an undo, sets {ui:typ.template} back to the built-in one. So does a template that restlos can no longer write. This also holds while the dialog is open, and it stays so when the template comes back.

{ui:typ.download} follows the rules of {ui:print.submit}. It is unavailable while {ui:print.submit} is. With no period ticked, the alert comes and the periods take the focus. The second click of a double click and the repeats of a held key download nothing. A download makes the sheet the preset, as a print does.

- **An own template:** {ui:typ.download} first fetches the template's text and images. Meanwhile it is unavailable for a moment, and a press does nothing.
- **No longer in the plan:** when the template left the plan or its text didn't come, nothing is downloaded. An alert under {ui:typ.download} says so until the next press or a change of a choice.
- **Changed:** when restlos can no longer write the template, or its sheet isn't the sheet chosen at the press, the alert says that it changed. An error gives the main screen's sentence for it. Neither downloads anything, and the next press can download again.
- **Closed:** an answer after the dialog closed does nothing.
- **After the download:** the dialog stays open, the focus stays on {ui:typ.download}, and the line names the file. A change of a choice, a print and the next press empty the line. Opening or closing the Typst part keeps it.

### What the download holds

Both files hold the template, the helper library `restlos.typ` and the [data of the sheet](typst-data), with the same numbers and marks as the printed sheet.

- **{ui:typ.one}:** one `.typ` file that Typst compiles alone. An own template's images are in its data, with the import of the package "based".
- **{ui:typ.zip}:** a `.zip` with `plan.typ`, the template as a file whose name starts with `template-`, `restlos.typ`, the data as `data.json`, the images under `images/` and a README. The README is `LIESMICH.txt` in German and `README.txt` in English. Its last part names the way back into restlos: {ui:typ.load} on the templates page, then {ui:typ.template}.
- **Names:** with a built-in template, the sheet's name and the period's calendar years, such as `Year band_2027.typ`. With an own template, the template's name and the years. The heading is not in the name.
- **Built-in templates:** they have no images. {ui:typ.zip} with a built-in template holds that template as `template-overview.typ`, `template-band.typ` or `template-tiles.typ`.

## Own templates {#templates}

{ui:typ.templates} in the Typst part shows the templates page in place of the dialog's choices, so the page is reachable only while the Typst part is open. It holds the plan's own Typst templates. Its heading takes the focus. The dialog's title, the alerts above the actions and the choices stay, and nothing of the choices changes while the page shows. The line above the actions that counts the periods empties. A [how-to](typst-templates) describes how to write and load an own template.

- **Leaving:** {ui:dialog.back} and Escape show the choices again, with the focus on {ui:typ.templates} and the Typst part open. Escape in a confirmation acts as its {ui:dialog.cancel}.
- **A close the browser forces:** Chrome, Edge, other Chromium browsers and Firefox close a dialog on an Escape without a user action since the last one. This counts as one Escape. On the templates page, the choices show again, or a confirmation acts as {ui:dialog.cancel}. On the choices, the dialog closes.
- **Each opening:** the dialog starts on its choices. The templates page then has an empty line, no refusal, no confirmation and its buttons available.
- **No images:** the page shows names, sizes and counts only.

The page holds, in this order:

1. **The heading.**
2. **A line** that states each result: a template loaded, with where it is then chosen; replaced; removed; images added, with their keys; a file downloaded by an export or the starter template. Showing the page empties it.
3. **A refusal,** an alert with the focus on it, until the next result or refusal, or until the page shows again.
4. **{ui:typ.load}** and **{ui:typ.starter}.** {ui:typ.load} opens the browser's file picker for a `.typ` file. {ui:typ.starter} downloads the starter template.
5. **A help line:** what to load, such as the changed `template-starter.typ` of the starter template, and that the template is then chosen in {ui:typ.template}.
6. **The templates,** in the plan's order. Without templates, a paragraph names the starter template. Above the templates, a warning says for all of them what the warning under {ui:typ.template} says for one.

### The starter template

{ui:typ.starter} downloads a Typst project, as {ui:typ.zip} does. It holds a template with comments, in the language of the app, and the data of the example plan's leave overview. The file is `Startvorlage.zip` in German and `Starter-template.zip` in English. The second click of a double click and the repeats of a held key download nothing.

### A template's row

- **The name,** a heading.
- **The facts:** the sheet's name when the template names one, the Typst version it needs, its data version and the number of images. With images, a second line has their keys and their size together in KB.
- **Why it can't be exported:** its first two lines aren't a template's, or its data version is newer or older than the app's. Such a row has no export button.
- **A notice** when the template reads files itself, with the calls it uses.
- **Buttons:** {ui:typ.addImages}, {ui:typ.exportProject} and {ui:typ.remove}.

### Loading a template

{ui:typ.load} reads the chosen file. A file over 512 KB is refused by its size. The file's first two lines must be those of a template. The template's data version may not be newer than the app's; the Typst version isn't compared.

- **Same name:** a template whose name equals that of a template in the plan asks to replace it, with {ui:typ.replace} and {ui:dialog.cancel}. The focus is on {ui:dialog.cancel}. The template's images stay. {ui:typ.replace} replaces the template, and the focus goes to its name. {ui:dialog.cancel} leaves the plan as it was, and the focus goes to {ui:typ.load}. This also works with 20 templates in the plan.
- **Any other:** with 20 templates in the plan it is refused, else it is added.
- **Stored:** the template is stored in the plan and saved with its plan file.

While a file is being read, from the pick until the answer, {ui:typ.load}, {ui:typ.starter} and every {ui:typ.addImages} are unavailable, and a second pick does nothing.

### Images

{ui:typ.addImages} opens the browser's file picker for PNG, JPEG and SVG images, several at once. Each image gets a key made from its file name.

- **Limits:** an image may have 1 MB, and the template's images together 2 MB. A pick that would go over 2 MB is refused before any image is read. The stored images count too, unless a picked image's key equals a stored one's ignoring case.
- **Checks:** the extension gives the type. The first image with a problem refuses the whole pick.
- **Replacing:** a picked image with a key that the template has replaces that image.

### Exporting and removing

- **{ui:typ.exportProject}:** downloads a Typst project with the template. It holds the template's sheet with the dialog's current settings of that sheet, whichever sheet is chosen; for a leave overview template, the ticked periods. The export doesn't make the sheet the preset. It follows the rules of {ui:print.submit}. The second click of a double click and the repeats of a held key do nothing. A leave overview template with periods in the plan and none ticked is refused. While the leave overview's periods are being computed, the button is unavailable for a moment. A wall sheet's template never waits.
- **The template's text:** the export fetches the template's text and images first. Meanwhile the button is unavailable for a moment. When the project can't be written, the refusal has the main screen's sentence for an error. Nothing is downloaded, and the button is available again. After a failure of the periods, a leave overview template's press tries again, and the dialog's alert shows the next failure, whichever sheet is chosen.
- **{ui:typ.remove}:** asks first, with {ui:typ.remove} and {ui:dialog.cancel} and the focus on {ui:dialog.cancel}. {ui:dialog.cancel} brings back the buttons, with the focus on {ui:typ.remove}. The confirmation's {ui:typ.remove} removes the template. The focus then goes to the next template's name, else the previous one's, else {ui:typ.load}.

### Refusals

The refusal's reasons:

- a template file over 512 KB;
- a file whose name doesn't end in `.typ`, or whose first two lines aren't a template's;
- the file `plan.typ` of a Typst project; the refusal names the file beside it whose name starts with `template-`;
- a template of a newer data version;
- a name in line 2 with more than 200 characters, or with a character other than letters, digits, spaces, `.`, `_` and `-`;
- a 21st template;
- a file that can't be read;
- an image whose extension isn't `.png`, `.jpg`, `.jpeg` or `.svg`, or whose content isn't of its type;
- an SVG with parts that restlos doesn't allow;
- an image over 1 MB;
- images that would take the template's images together over 2 MB;
- picked images whose keys are the same ignoring case;
- an image whose key differs from one of the template's only in case;
- a change that the plan file's check refuses;
- a template that changed before its export was downloaded;
- a change after which the plan would be too large to open again;
- the export of a leave overview template with periods in the plan and none ticked;
- a template that is no longer in the plan, or whose text didn't come.

When the plan's computation failed, or the plan is busy with a save, the refusal has the main screen's sentence for an error instead. When restlos has stopped working because of an error, every button of the page shows the dialog's alert again and does nothing else.

### Undo and order

- **Edits:** each change of a template is one step of the plan, named with the template's name. {shortcut:undo} and {shortcut:redo} undo and redo the plan's steps while the page shows, and the line states the step.
- **Order:** the actions run one after another, each on the plan as the one before left it. A refused action changes nothing.
- **Closing:** once the actions are done, the main screen's hint line shows the last change the page stated in this opening. An undo or a redo on the page ends this.
