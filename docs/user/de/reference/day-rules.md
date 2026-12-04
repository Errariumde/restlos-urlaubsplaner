<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Feiertage und Tagesregeln

Feiertage und Tagesregeln ändern das Soll eines Tages. Die Feiertage kommen aus den Feiertagsdaten, die in restlos eingebaut sind, für den Arbeitsort des Plans. Die Tagesregeln gehören zum Plan. Manche Arten von Kalenderquellen wirken auf einen Tag wie sie. Für jeden Tag nennt das [Tagesdetail](day-detail#reasons), was sein Soll bestimmt hat.

## Feiertage {#holidays}

restlos hat Feiertagsdaten nur für Deutschland. Sie enthalten die gesetzlichen Feiertage jedes Bundeslands und stimmen ab dem Jahr 2000. Schulferien enthalten sie nicht. Eine Kalenderquelle kann sie zeigen ([Kalenderquellen](calendar-sources#ics)). Der 24. und der 31. Dezember sind keine gesetzlichen Feiertage. Ein Plan bildet sie als Tagesregeln ab ([Tagesregeln](#rules)).

Das Bundesland des Plans bestimmt, welche Feiertage gelten. Es wird im Schritt zum Arbeitsort im Dialog [Neuer Plan](new-plan#place) und in den [Planeinstellungen](plan-settings#place) gewählt, oder es kommt aus einem Regelwerk, das eines hat, oder für den nächsten Zeitraum aus dem Plan auf dem Bildschirm.

Manche Feiertage gelten nur in einem Teil eines Bundeslands. Sie sind örtliche Feiertage, jeder mit einem Kästchen an diesen Stellen, und sie gelten nur, wenn das Kästchen angekreuzt ist. Die Daten enthalten keine Listen von Gemeinden, weil sich diese Listen ändern. Ein örtlicher Feiertag gilt nach dem Arbeitsort, nicht nach dem Wohnort.

| Bundesland | Örtlicher Feiertag |
| --- | --- |
| Bayern | Augsburger Friedensfest, 8. August, nur in der Stadt Augsburg |
| Bayern | Mariä Himmelfahrt, 15. August, nur in Gemeinden mit überwiegend katholischer Bevölkerung |
| Sachsen, Thüringen | Fronleichnam, nur in bestimmten Gemeinden |

Im Saarland gilt Mariä Himmelfahrt im ganzen Land, ohne Kästchen.

Ein Feiertag senkt das Soll auf 0. Im Kalender hat ein Feiertag den Hintergrund {ui:legend.holiday}, eine Feiertagsfarbe mit Punkten. Ein Feiertag mit einem ganzen Tag Soll erscheint als Arbeitstag.

## Tagesregeln {#rules}

Eine Tagesregel hat eine von drei Wirkungen auf die Tage, auf die sie zutrifft:

- **Höchstens ein Wert:** Sie senkt das Soll auf höchstens diesen Wert. Ein Tag, der schon weniger braucht, bleibt, wie er ist.
- **Genau ein Wert:** Sie setzt das Soll auf diesen Wert, nach allen senkenden Ebenen, auch nach den Feiertagen. Nur eine Änderung von Hand an dem einzelnen Datum kommt danach. Geben mehrere solche Regeln einem Tag verschiedene Werte, gilt der niedrigere, und der Tag hat ein Problem.
- **Pflichturlaub:** Dieser Anteil des Tages wird automatisch genommen und belastet das Kontingent, wo er sich mit der Arbeitszeit überschneidet. Pflichturlaub ändert sich nur mit seiner Regel oder Kalenderquelle. Die Aktionen des Kalenders und der Urlaubsbalken ändern nur eigenen Urlaub.

Für einen Wert unter einem ganzen Tag sagt die Regel, an welchem Ende des Tages ihre Wirkung liegt: beim Soll, wo die freie Zeit liegt, mit der Arbeit am anderen Ende, und beim Pflichturlaub, wo der Urlaub liegt. Ohne diese Angabe liegt die Wirkung am Ende des Tages, wie am 24. Dezember, wenn die Arbeit mittags endet. Pflichturlaub, der ganz auf Zeit ohne Arbeit liegt, an einem Tag mit Soll, kostet nichts, und der Tag hat ein Problem.

Eine Regel trifft auf ein festes Datum in jedem Jahr zu, auf einen Tag relativ zum westlichen oder orthodoxen Ostern, auf einen Wochentag vor oder nach einem Datum, auf den n-ten Wochentag eines Monats, auf ein einzelnes Datum oder auf einen Zeitraum aufeinanderfolgender Tage, wahlweise nur an manchen Wochentagen. Sie lässt sich auf einen Bereich von Jahren begrenzen.

Woher die Tagesregeln eines Plans kommen:

- **{ui:new.workingTime.eves}:** Dieses Kästchen im Schritt zur Arbeitszeit im Dialog [Neuer Plan](new-plan#working-time), in den Schritten von {ui:new.ways.empty}, gibt dem Plan zwei Tagesregeln. Am 24. und 31. Dezember beträgt das Soll dann höchstens einen halben Tag, mit der freien Hälfte am Ende des Tages.
- **Ein Regelwerk:** Ein Plan aus einem Regelwerk übernimmt dessen Tagesregeln ([Aus einem Regelwerk](new-plan#rule-set)).
- **Der nächste Zeitraum:** Der Plan für den nächsten Zeitraum übernimmt die Tagesregeln des Plans auf dem Bildschirm ([Nächster Zeitraum](new-plan#next-period)).
- **Von Hand:** Eine Tagesregel lässt sich in die Liste `rules` einer Plandatei oder eines Regelwerks schreiben.

Kein anderer Dialog legt eine Tagesregel an oder ändert sie: Die [Planeinstellungen](plan-settings) ändern keine Tagesregeln, und ein Regelwerk auf dem Bildschirm tut das auch nicht ([Ein Regelwerk bearbeiten](rule-sets#edit)). Nach dem Öffnen einer Datei listet die Prüfung wahrscheinliche Fehler in ihren Tagesregeln und in den Einträgen ihrer Kalenderquellen mit einer Datumsregel oder einem Zeitraum als Warnungen, etwa eine Regel, die auf keinen Tag zutrifft ([Eine Datei öffnen](files#open)).

Im Kalender hat ein Arbeitstag, den eine Tagesregel ganz frei macht, den Hintergrund {ui:legend.free}. Ein Tag mit einem Soll über 0 und unter einem ganzen Tag hat den Hintergrund {ui:legend.halfRequired}. Pflichturlaub hat Streifen. Das Tagesdetail nennt jede Tagesregel des Tages mit ihrem Namen, sonst mit ihrer ID, und mit ihrem Wert ([Gründe](day-detail#reasons)).

Drei Arten von Kalenderquellen wirken wie Tagesregeln:

- eine Kalenderquelle mit arbeitsfreien Tagen wie ein Feiertag senkt das Soll auf höchstens ihren Anteil, wie es ein Feiertag tut;
- eine bezahlte Betriebsruhe senkt das Soll auf 0;
- Pflichturlaub aus einer Kalenderquelle zählt wie Pflichturlaub aus einer Tagesregel.

Die anderen Arten von Kalenderquellen ändern das Soll nicht ([Kalenderquellen](calendar-sources#ics)). Warum das niedrigste Soll gilt, erklärt [Wie restlos Urlaub zählt](counting).

## Veraltete Feiertagsdaten {#outdated}

Die Feiertagsdaten können veralten. Gesetze ändern Feiertage, und auch die Gemeinden eines örtlichen Feiertags ändern sich. Für Mariä Himmelfahrt in Bayern nutzt das Bayerische Landesamt für Statistik seit 2025 den Zensus 2022, der laut bayern.de acht Gemeinden geändert hat. restlos holt keine Feiertagsdaten, weil es zur Laufzeit keinen Netzzugriff hat. Die Seite {ui:about.title} der Hilfe zeigt, wann die Quellen der Feiertagsdaten zuletzt geprüft wurden.

Tagesregeln und Kalenderquellen, etwa aus iCal-Dateien, können einen Feiertag ergänzen, der in den Daten fehlt. Nur eine Tagesregel mit einem genauen Wert kann einen Feiertag der Daten aufheben, und eine Änderung von Hand an dem einzelnen Datum kommt zuletzt. Das folgt der Reihenfolge der Ebenen des [Solls](day-detail#required):

- **Ein Feiertag, der in den Daten fehlt:** Eine Kalenderquelle mit arbeitsfreien Tagen wie ein Feiertag oder eine Tagesregel, die das Soll senkt, senkt es auf ihren Anteil oder Wert, und mit 0 wie ein Feiertag. Der niedrigste Wert aller senkenden Ebenen gilt. Der Kalender zeigt die Tage, die eine solche Kalenderquelle ganz oder zum Teil frei macht, als Feiertage.
- **Ein Feiertag in den Daten, der nicht gilt:** Keine senkende Ebene kann das Soll anheben, das ein Feiertag auf 0 senkt, und auch keine Kalenderquelle. Eine Tagesregel, die das Soll auf genau einen Wert setzt, kommt nach allen senkenden Ebenen und setzt das Soll des Tages. Kein Dialog der App legt eine solche Regel an. Sie wird von Hand in die Plandatei oder das Regelwerk geschrieben.
- **Zuletzt:** Eine Änderung von Hand an dem einzelnen Datum kommt nach den Tagesregeln. {ui:detail.override} im [Tagesdetail](day-detail#by-hand) setzt sie für einen Tag eines Plans, auch auf einen ganzen Tag an einem Feiertag. Die Plandatei hält sie in der Liste `overrides`.
