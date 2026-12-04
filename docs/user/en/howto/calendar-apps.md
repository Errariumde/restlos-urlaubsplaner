<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Get your leave into your calendar

The dialog {ui:ics.title} exports your leave as a [calendar file](calendar-file) (`.ics`), which a calendar app imports. An import is no synchronisation. When you change the plan, the calendar keeps the events it imported. A day you delete from the plan stays in the calendar until you remove it by hand. Some apps add events a second time when you import a file again.

## Import into a calendar of its own {#separate-calendar}

This way works in every calendar app.

1. If the plan was never saved, save it first. Its first save gives all its events other IDs.
2. Open {ui:toolbar.exportIcs} in the menu {ui:toolbar.file}, or in {ui:toolbar.more} on the compact toolbar.
3. Press {ui:ics.export}. The file downloads, such as `Leave_2027.ics`.
4. In your calendar app, create a new calendar for the leave from restlos only.
5. Import the file into that calendar.

After each change of the plan:

1. Delete the calendar of restlos in your calendar app: the calendar itself, not only its events.
2. Create it again.
3. Export the plan again and import the new file into the new calendar.

Don't only empty the calendar. Deleted events may still block their IDs. Nextcloud keeps deleted events in a trash bin, and Google reportedly skips the ID of an event deleted before. Whether Nextcloud's trash bin blocks a new import is untested.

## Subscribe through a share link {#subscription}

Instead of importing the file, a calendar app can subscribe to it through a link. It then fetches the file again from time to time. With Nextcloud:

1. Move the downloaded file into a folder that Nextcloud syncs.
2. In Nextcloud, share the file with a public link.
3. In Nextcloud's calendar, subscribe to that link with `/download` added at its end.

After a change, export the plan again and move the new file into that folder in place of the old one. A subscription in Nextcloud's calendar is read-only.

The link is public: anyone who has it can see your leave days, so give it only to your calendar apps.

Nextcloud's own calendar refuses a subscription from a host in the local network, unless its administrator allows it.

## What each app does {#apps}

None of this was tested with files of restlos. It comes from the apps' documentation, specifications and code, as read in October and November 2026. An app that updates events by their ID still shows a changed day twice, old and new: restlos gives a changed day another ID.

- **Thunderbird:** it never updates an existing event on import. According to its code, it refuses an event whose ID the calendar already holds and stops the import there. You add the link of a subscription in Thunderbird by hand.
- **Nextcloud:** its web import refuses events whose ID the calendar already holds and adds only the new ones. Nextcloud Calendar 6.7.0, with Nextcloud 34.0.5 or newer, adds the switch `Overwrite existing events` to the import, off by default. According to its code, it replaces matching events instead of skipping them. A deleted event stays in the trash bin for 30 days by default. A subscription is refreshed once a day by default according to Nextcloud's administration manual, and once a week according to its user manual. On Android, DAVx5 hands Nextcloud's subscriptions to ICSx5.
- **Google Calendar:** according to Google's help, it imports into your primary calendar unless you choose another one. It takes files of 1 MB or smaller. It reportedly updates events by their ID on a new import, but keeps the days the file no longer has.
- **Outlook:** classic Outlook adds the events a second time when you import into an existing calendar. According to Microsoft's specification, classic Outlook and the new Outlook for Windows open the file as a new calendar. According to Microsoft's help, Outlook.com and Outlook on the web import into a calendar you choose and don't refresh imported events. They refresh a subscription about every 3 hours for a personal account and about every 6 hours for a work or school account, but an update can take more than 24 hours.
- **Apple Calendar:** it doesn't update events on import. According to Apple's guide, you can create a new calendar for the events and choose it for the import.

## A calendar shared with colleagues

When colleagues import their leave into one calendar, each needs a plan of their own. A plan file copied in the file manager keeps its ID, also when you hand it to a colleague who saves it. Its events can then have the same IDs as yours. So share your employer's rule set (`.regeln.json`), not your plan file ([Pass an employer's rules on as a rule set](share-rules)). Each colleague creates a plan from it with {ui:new.ways.ruleSet} in the dialog [New plan](new-plan#rule-set).
