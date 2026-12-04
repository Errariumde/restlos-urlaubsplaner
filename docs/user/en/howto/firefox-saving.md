<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Overwrite the old file in Firefox

Firefox gives restlos no access to write into a file you opened. So {ui:toolbar.save} downloads a new file into the downloads folder, under the name with the new revision, such as `Plan.rev3.urlaub.json`. Once a setting of Firefox is on, Firefox asks where to save each download. You can then choose the old file and overwrite it. The steps follow Firefox 153 ESR and Firefox 161.

## Turn the setting on

1. In Firefox, open the application menu with the button `Open application menu`. Choose `Settings`.
2. In the sidebar, choose the category `Downloads`.
3. Under `Save files to`, tick the checkbox `Ask where to save files before downloading`.

## Save over the old file

1. Press {ui:toolbar.save} in restlos, or {shortcut:save}.
2. In Firefox's save dialog, go to the folder of the file you opened.
3. Choose that file and confirm that it is replaced.

The file then holds the plan with the new revision, under its old name. The revision inside the file counts, not the file's name. Without the setting, each {ui:toolbar.save} adds a new file to the downloads folder.

restlos counts a download as saved at once. When you cancel Firefox's save dialog, Firefox saves no file, but restlos still shows the plan as downloaded. Then press {ui:toolbar.save} again.
