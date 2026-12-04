<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Planeinstellungen

Der Dialog {ui:plan.settings.title} ändert die Bedingungen des Plans auf dem Bildschirm: seinen Namen, seinen Arbeitsort, seine Arbeitszeit, seine kleinste Urlaubseinheit, seinen Zeitraum und sein Kontingent. {ui:toolbar.planSettings} im Menü {ui:toolbar.plan} oder in der kompakten Werkzeugleiste unter {ui:toolbar.more} öffnet ihn. Die Felder für Arbeitsort, Arbeitszeit und Zeitraum sind die des Dialogs [Neuer Plan](new-plan), mit den Abweichungen unten. Solange der Dialog offen ist, warten die [Tastenkürzel](keyboard-shortcuts) des Hauptbildschirms.

Jeder Aufruf beginnt mit dem Plan. Kein Wert ist als Wert aus einem Regelwerk markiert, denn die Bedingungen eines Plans sind seine eigenen. {ui:toolbar.updateRules} übernimmt Werte eines Regelwerks in den Plan ([Regeln aus einem Regelwerk aktualisieren](rule-sets#update)). Dauern seine Daten länger als 300 ms, zeigt der Dialog {ui:new.loading}. Kann er nicht starten, sagt das eine Meldung, und {ui:dialog.cancel} ist neben der Schaltfläche für die Hilfe die einzige Schaltfläche.

## Name {#name}

- **{ui:plan.settings.nameLabel}:** steht in der Werkzeugleiste und in der Datei. Ohne Namen steht in der Werkzeugleiste {ui:plan.untitled}. Das Feld darf leer sein.
- **Anfang:** der Name des Plans in der Sprache der App, sonst leer.
- **Ein neuer Name:** Er ist auf Deutsch und Englisch gleich. Hat der Name des Plans in beiden Sprachen verschiedene Texte, ersetzt ein neuer Name beide. Ein leerer Name entfernt den Namen des Plans.

## Arbeitsort {#place}

- **Land:** als Text gezeigt, nicht als Feld. Der Plan behält sein Land.
- **{ui:new.place.state}:** eine Liste der Bundesländer. Sie beginnt mit dem Bundesland des Plans.
- **Örtliche Feiertage:** die örtlichen Feiertage des gewählten Bundeslands, jeder mit einem Kästchen. Sie beginnen so, wie der Plan sie hat. Der Plan erhält die, die im gewählten Bundesland gelten und angekreuzt sind.

Ohne Bundesland erscheint ein Fehler unter {ui:new.place.state}.

## Arbeitszeit {#working-time}

- **{ui:new.workingTime.week}:** eine Zeile je Wochentag mit {ui:new.workingTime.free}, {ui:new.workingTime.half} und {ui:new.workingTime.full}. Die Zeilen beginnen mit der Arbeitswoche des Plans am ersten Tag des Zeitraums. Hat ein Wochentag dort einen anderen Wert, erhält er diesen Wert als vierte Wahl.
- **{ui:new.workingTime.minUnit}:** {ui:new.workingTime.halfDays} oder {ui:new.workingTime.wholeDays}. Hat ein Plan eine andere Einheit, erhält er sie als dritte Wahl, benannt als Bruchteil eines Tages, etwa ¼ Tag. Das Feld beginnt mit der Einheit des Plans.

Das Kästchen für den 24. und 31. Dezember fehlt, denn dieser Dialog ändert die Tagesregeln des Plans nicht.

Ändert sich die Arbeitswoche des Plans innerhalb des Zeitraums, nennt eine Zeile über der Woche das Datum. Die Woche des Plans ändert sich nur, wenn ein Wochentag von seinem Wert zu Beginn abweicht. Ein geänderter Wochentag lässt die Woche dieses Dialogs für den ganzen Zeitraum gelten, ab seinem ersten Tag.

Wie sich eine Teilzeitwoche einrichten lässt, zeigt [Teilzeit einrichten](part-time).

## Zeitraum und Kontingent {#period}

- **{ui:new.period.legend}:** die Wahl aus dem Dialog [Neuer Plan](new-plan#period), ohne den Hinweis zum Jahr ab Oktober. Für Januar bis Dezember eines Jahres ist anfangs {ui:new.period.calendarYear} gewählt. Für Januar bis zum nächsten Januar ist {ui:new.period.yearAndJanuary} gewählt. Jeder andere Zeitraum beginnt als {ui:new.period.custom}, mit dem ersten und letzten Monat des Plans. Seine Prüfungen sind die aus dem Dialog [Neuer Plan](new-plan#period). Ein Fehler erscheint unter dem letzten Monat oder dem Jahr.
- **{ui:new.allowance.label}:** das Kontingent des Plans in Tagen, mit höchstens zwei Nachkommastellen. Sein Hinweis und seine Prüfungen sind die aus dem Dialog [Neuer Plan](new-plan#period).

## Übernehmen {#apply}

{ui:plan.settings.apply} prüft die Angaben in der Reihenfolge des Formulars. Der erste Fehler erscheint unter seinem Feld, und das Feld erhält den Fokus. Ein Fehler verschwindet, sobald sich sein Feld ändert. Enter in einem Textfeld wirkt wie {ui:plan.settings.apply}.

Der Plan kann eine Änderung trotzdem ablehnen. Der Grund erscheint unter dem Feld, das er betrifft:

- **Zeitraum:** ein Zeitraum, den der Plan nicht haben kann, oder einer, für den die Kalenderquellen zu viele Tage hätten.
- **Kontingent:** eine Zahl außerhalb von 0 bis 400.
- **{ui:new.workingTime.minUnit}:** eine Einheit, die für den Plan nicht geht.
- **Arbeitsort:** ein Bundesland und örtliche Feiertage, die nicht zusammenpassen.
- **Name:** ein zu langer Name.

Jede andere Ablehnung erscheint als Meldung über dem Formular.

### Vor der Änderung

Ein Kasten über den Schaltflächen sagt, was {ui:plan.settings.apply} mit dem Urlaub des Plans täte. Er folgt jeder Änderung von Zeitraum, Einheit, Arbeitswoche, Bundesland oder örtlichen Feiertagen. Ein geänderter Zeitraum zählt nur ohne Fehler. Die Prüfung ändert nichts am Plan. Ohne eine solche Änderung ist der Kasten leer. Er hat bis zu drei Zeilen:

- **Urlaub außerhalb des Zeitraums:** die Tage mit Urlaub im jetzigen Zeitraum, die außerhalb des geänderten liegen. Der Urlaub bleibt im Plan und steht unter den Problemen, wo er sich entfernen lässt.
- **Urlaub außerhalb der Einheit:** die Tage, deren Urlaub nicht in die neue Einheit passt. Bis zu drei Daten werden genannt, dann die Zahl der übrigen. Bei genau vier Tagen werden alle vier genannt. Der Urlaub bleibt, bis er geändert wird.
- **Urlaub an freien Tagen:** die Tage, deren Urlaub dann auf freien Tagen liegt und kein Kontingent mehr kostet. Es zählen nur Tage, die dieses Problem im jetzigen Plan nicht haben. Sie stehen unter den Problemen.

### Nach der Änderung

{ui:plan.settings.apply} schickt nur, was sich geändert hat. Hat sich nichts geändert, schließt es den Dialog, und kein Schritt kommt zum Rückgängigmachen dazu. Sonst sind alle Änderungen zusammen ein Schritt im Verlauf des Plans zum Rückgängigmachen. Der Dialog schließt sich, und die Hinweiszeile meldet die geänderten Planeinstellungen mit den übrigen Tagen. Rückgängig und Wiederholen stellen alle Felder auf einmal wieder her. Der Plan gilt dann als geändert. Das gilt auch für das Beispiel, dessen Schaltfläche zum Speichern dann {ui:toolbar.saveExample} heißt.

Solange {ui:plan.settings.apply} auf den Plan wartet, sind beide Schaltflächen gesperrt. Läuft ein Speichern, ist {ui:plan.settings.apply} gesperrt. Sobald das Speichern endet, ist es wieder bereit.

{ui:dialog.cancel} und Escape schließen den Dialog und ändern nichts. Schließt sich der Dialog, erhält {ui:toolbar.plan} oder {ui:toolbar.more} wieder den Fokus, die Schaltfläche, die ihn geöffnet hat.

## Ein Regelwerk {#rule-set}

Mit einem Regelwerk auf dem Bildschirm öffnet {ui:toolbar.ruleSetSettings} im Menü {ui:toolbar.ruleSet} oder in der kompakten Werkzeugleiste unter {ui:toolbar.more} diesen Dialog als {ui:plan.settings.ruleSetTitle} ([Ein Regelwerk bearbeiten](rule-sets#edit)). Er hat den Namen, den Arbeitsort und die Arbeitszeit, ohne Zeitraum, Kontingent und Warnungen.

- **Bundesland:** Die erste Wahl ist {ui:new.place.noStateChoice}. Ihr Hinweis sagt, dass dann nur die bundesweiten Feiertage gelten und ein neuer Plan aus dem Regelwerk nach dem Bundesland fragt. Ohne Bundesland erscheinen keine örtlichen Feiertage.
- **Arbeitswoche:** Sie beginnt mit der Woche, die am 1. Januar des Vorschaujahrs gilt. Ein Regelwerk mit Arbeitswochen mit Datum zeigt eine Zeile, die sie zählt. Ein geänderter Wochentag lässt die geänderte Woche für alle Tage gelten.
- **Übernehmen:** ein Schritt zum Rückgängigmachen. Die Hinweiszeile sagt, dass die Regelwerkseinstellungen geändert sind, ohne übrige Tage.
