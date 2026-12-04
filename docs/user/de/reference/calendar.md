<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Der Kalender

Der Hauptbildschirm zeigt den Planzeitraum als Kalender. Urlaub wird an seinen Tagen mit der Maus, per Berührung oder mit der Tastatur geplant. Die Kontingentanzeige neben oder über dem Kalender zeigt, was der Urlaub kostet und welche Tage ein Problem haben.

## Ansichten {#views}

Der Kalender hat zwei Ansichten: {ui:toolbar.view.tiles} und {ui:toolbar.view.columns}. Der Ansichtsschalter der Werkzeugleiste wählt die Ansicht, ebenso {shortcut:view}. {ui:toolbar.view.tiles} ist die Voreinstellung.

- Beide Ansichten beginnen jede Woche mit dem Wochenbeginn des Landes des Plans, für Deutschland mit Montag.
- Beide teilen die Auswahl, die Tasten und die Gesten, und beide öffnen dasselbe [Tagesdetail](day-detail).
- Ein Wechsel der Ansicht behält den markierten Tag und scrollt ihn ins Bild. Ein offenes Tagesdetail schließt sich vorher.

**{ui:toolbar.view.tiles}:** eine Kachel je Monat, wie ein Kalenderblatt. Eine Kachel hat eine Titelzeile mit dem Monat und dem Jahr, eine Zeile mit den Abkürzungen der Wochentage und eine Zeile je Woche. Tage außerhalb des Monats sind leere Zellen.

**{ui:toolbar.view.columns}:** eine Spalte je Monat und eine Zeile je Tag des Monats, 1 bis 31.

- Ein Monat mit weniger Tagen lässt seine letzten Zeilen leer.
- Die Kopfzeile nennt jeden Monat, und auch das Jahr, wenn der Zeitraum mehr als ein Kalenderjahr umfasst. Eine Zeile nach der letzten wiederholt die Monatsnamen.
- Die Spalte {ui:calendar.dayColumn} bleibt stehen, während die Monate seitlich scrollen.
- Jede Zelle zeigt ihre Tageszahl und die Abkürzung ihres Wochentags.

**{ui:toolbar.align}:** Dieses Kästchen richtet die Monatsspalten nach dem Wochentag aus. Es ist anfangs aus, und die Werkzeugleiste zeigt es nur, solange die Monatsspalten zu sehen sind. {shortcut:align} schaltet es dort ein und aus. Ausgerichtet rückt jeder Monat nach unten, bis sein erster Tag in der Zeile seines Wochentags liegt. Jeder Wochentag liegt dann in jedem Monat in denselben Zeilen. Die Tagesspalte heißt dann {ui:calendar.weekdayColumn} und zeigt die Abkürzungen der Wochentage.

**{ui:toolbar.weeks}:** Dieses Kästchen zeigt und verbirgt die Kalenderwochen in beiden Ansichten, ebenso {shortcut:weeks}. Es ist anfangs an. Eine Kalenderwoche folgt ISO 8601: Sie hat die Nummer ihres Donnerstags.

- In den Monatskacheln stehen die Wochennummern in einer schmalen Spalte mit der Überschrift {ui:calendar.weekShort} am Anfang jeder Kachel.
- In den Monatsspalten trägt die Zelle des ersten Tages jeder Woche eine Marke mit der Nummer der Woche. Der erste Tag des Zeitraums trägt die Marke der Woche, die in ihn hineinläuft.

Dieses Gerät merkt sich die Ansicht und beide Kästchen. Die Plandatei enthält sie nicht.

### Breiten

Wie viele Monate auf einmal zu sehen sind, hängt von der Breite des Kalenderbereichs ab. Bei der Standard-Schriftgröße des Browsers ist 1rem gleich 16 px. Eine größere Schriftgröße verschiebt jede Breite zu einem breiteren Fenster.

| Kalenderbereich | {ui:toolbar.view.tiles} | {ui:toolbar.view.columns} |
| --- | --- | --- |
| 68,75rem (1100 px) und breiter | 4 Monate je Reihe | alle Spalten, die passen, mindestens 13; weitere scrollen seitlich |
| 50rem bis 68,75rem | 3 Monate je Reihe | die Spalten scrollen seitlich |
| 32,5rem bis 50rem | 2 Monate je Reihe | 6 Spalten sichtbar |
| schmaler als 32,5rem (520 px) | 1 Monat je Reihe | 3 Spalten sichtbar |

Der Kalenderbereich ist der Hauptbildschirm abzüglich der Seitenleiste des Kontingents und ihres eigenen Innenabstands. Ein Hauptbildschirm von 68,75rem (1100 px) zeigt daher die Ansichten der Zeile 32,5rem bis 50rem. Ein Hauptbildschirm, der schmaler als 32,5rem ist, hat die kompakte Werkzeugleiste. Dort zeigt der Ansichtsschalter nur seine Symbole, und {ui:toolbar.weeks} und {ui:toolbar.align} liegen im Menü {ui:toolbar.more}.

## Tageszellen

Eine Tageszelle zeigt einen Tag. Ihr Tooltip, zugleich ihr Name für Screenreader, sagt in Worten, was die Zelle zeichnet. Das [Tagesdetail](day-detail) zeigt alles Weitere über den Tag.

**Hintergrund:** das Soll des Tages.

- Ein Arbeitstag hat die Farbe für Arbeitstage.
- Ein Wochenende hat die Farbe für Wochenenden mit einer Schraffur, ein Feiertag die Farbe für Feiertage mit Punkten.
- Ein Tag, der aus einem anderen Grund frei ist, etwa wegen einer bezahlten Schließung, hat die Farbe für Wochenenden mit einer Kreuzschraffur.
- Ein Tag, an dem ein Teil der Arbeit frei ist, ist entlang seiner Diagonale geteilt. Der Arbeitsblock liegt am Anfang des Tages, außer die freie Zeit liegt dort.
- Ein Tag, den ein Feiertagskalender ganz oder teilweise frei macht, erscheint als Feiertag. Ein Feiertag mit einem ganzen Tag Soll erscheint als Arbeitstag.

Sind die Tagesarten schwer zu unterscheiden, zeichnet sie das Farbschema {ui:settings.scheme.contrast} aus den Einstellungen mit kräftigen Mustern ([Farben](colors)).

**Füllung:** Eigener Urlaub ist blau, Pflichturlaub hat Streifen. Eine Art füllt die Zelle, wenn sie der einzige Urlaub des Tages ist und keine Arbeit übrig bleibt. Sonst liegt jeder Anteil auf der Diagonale dort, wo er im Tag liegt, mit einer Fläche seines Anteils an der Zelle. Eigener Urlaub erscheint nur dort, wo kein Pflichturlaub liegt.

**Rahmen:** Ein gestrichelter Rahmen markiert Urlaub aus einem anderen Plan. Er kostet in diesem Plan nichts.

**Spuren:** ein schmaler Balken für jede sichtbare [Kalenderquelle](calendar-sources) mit einem Termin an dem Tag.

- In den Monatskacheln liegen die Spuren unten in der Zelle. In den Monatsspalten stehen sie aufrecht am Ende der Zelle.
- Jede Quelle hat ihre eigene Farbe und Linienart. Aufeinanderfolgende Tage einer Quelle verbinden sich zu einem Balken.
- Eine Zelle hat bis zu drei Spuren. Eine Quelle, die keine freie Spur findet, zeigt stattdessen ein „+“ in der oberen Ecke.
- Sehen sich Farben von Quellen ähnlich, hilft das Farbschema {ui:settings.scheme.cvd}.

**Markierungen:** Ein Ring markiert den heutigen Tag, ein Umriss den markierten Tag, und weitere Ringe markieren die ausgewählten Tage und den Tag unter dem Zeiger. Beim Ziehen zeigen die Zellen die Tage, die sich ändern würden.

Jede Zelle zeigt ihre Tageszahl. Ein Tag mit einem Problem hat seine Tageszahl auf einem gefüllten Kästchen ([Probleme](#problems)). Ein Tag mit einer Notiz oder einem von Hand geänderten Soll hat ein kleines Dreieck in seiner oberen Ecke am Anfang; das [Tagesdetail](day-detail) zeigt die Notiz und die Änderung. Die Legende der Kontingentanzeige nennt die Markierungen, die der Kalender zeichnet, außer dem „+“ der Spuren ([Kontingent](#allowance-bar)). Woher Feiertage und Tagesregeln kommen, steht in [Feiertage und Tagesregeln](day-rules).

## Urlaub eintragen {#marking}

Jede Aktion des Kalenders ändert nur eigenen Urlaub, und nur an Tagen im Planzeitraum. Pflichturlaub ändert sich nur mit seiner Tagesregel oder Kalenderquelle.

**Maus:**

- **Klick:** Ein Tag mit eigenem Urlaub verliert ihn. Jeder andere Tag bekommt einen ganzen Tag, wo die Regeln unten das erlauben.
- **Shift-Klick:** setzt ganze Tage von einem Anker bis zum angeklickten Tag. Der Anker ist der der Tastaturauswahl, sonst der zuletzt angeklickte oder angetippte Tag, sonst der markierte Tag.
- **Ziehen:** von einem Tag zu einem anderen zieht einen Bereich. Beginnt das Ziehen auf einem Tag mit eigenem Urlaub, entfernt es Urlaub, sonst setzt es ganze Tage. Das Loslassen wendet den Bereich an. {shortcut:endSelection} beendet das Ziehen ohne Änderung.
- **Nahe am Rand:** Ziehen nahe am Rand des sichtbaren Kalenders scrollt ihn, umso schneller, je näher es am Rand ist.
- **Wochennummer:** Ein Klick setzt ganze Tage auf die sieben Tage der Woche, auch die des Nachbarmonats. Ändert das keinen Tag, entfernt er stattdessen den eigenen Urlaub der Woche.

Während des Ziehens zeigt die Hinweiszeile, was der Bereich bewirken würde: die Arbeitstage, die sich ändern, die Kosten, die freie Zeit am Stück mit dem ersten geänderten Tag und das übrige Kontingent.

**Berührung:** Ein Tippen wirkt wie ein Klick, auf einen Tag oder eine Wochennummer. Ein Finger, der sich mehr als 10 px bewegt, scrollt die Seite und plant nichts. Bereiche brauchen auf einem Touchscreen den [Auswahlmodus](#selection).

**Tastatur:** Der Kalender ist ein Tab-Stopp. Die Bewegungstasten bewegen den Fokus von Tag zu Tag ([Kalender](keyboard-shortcuts#calendar)). Am markierten Tag, oder auf der [Auswahl](#selection), wenn es eine gibt:

- {shortcut:toggle} setzt ganze Tage auf die Auswahl. Ohne Auswahl wirkt sie wie ein Klick auf den markierten Tag.
- {shortcut:half} setzt halbe Tage.
- {shortcut:remove} entfernt eigenen Urlaub.

Weitere Tasten: [Kalender](keyboard-shortcuts#calendar).

{shortcut:detail}, ein Rechtsklick und ein langes Drücken öffnen das [Tagesdetail](day-detail) des Tages.

**Ganze Tage:** Ein Tag ändert sich nur, wenn er Soll hat und ein Teil der Arbeit noch frei von Pflichturlaub und Urlaub aus anderen Plänen ist.

- Ohne anderen Urlaub auf der Arbeit bekommt der Tag einen ganzen Tag, und ein halber Tag wird zu einem ganzen.
- Ein Tag mit einem halben Tag Soll bekommt ebenfalls einen ganzen Tag, und er kostet einen halben Tag.
- Neben Pflichturlaub oder Urlaub aus einem anderen Plan deckt eigener Urlaub die ganze Arbeit ab, die diese frei lassen, von einem Rand des Tages aus. Bleibt Arbeit auf beiden Seiten solchen Urlaubs frei, bleibt der Tag unverändert.
- Ein Tag mit eigenem Urlaub, dessen Arbeit Urlaub jeder Art ganz abdeckt, gilt als gesetzt und bleibt, wie er ist.

**Halbe Tage:** Es gelten dieselben Bedingungen, mit diesen Unterschieden.

- Ohne anderen Urlaub auf der Arbeit liegt der halbe Tag am Ende des Tages. Hat die Endhälfte keine Arbeit, liegt er am Anfang.
- Neben Pflichturlaub oder Urlaub aus einem anderen Plan deckt eigener Urlaub höchstens einen halben Tag der Arbeit ab, die diese frei lassen, von derselben Kante aus.
- Ein Tag, der als gesetzt gilt, bekommt trotzdem den halben Tag. An einem 24. Dezember, dessen Arbeit mittags endet, macht {shortcut:half} aus einem ganzen Tag den Vormittag.
- {shortcut:half} trägt nie einen halben Tag ein, der keine Arbeit frei macht.

**Entfernen** nimmt allen eigenen Urlaub von den Tagen, gleich welchen Anteils.

Die Aktionen des Kalenders und der Auswahlleiste setzen ganze und halbe Tage. Der [Urlaubsbalken](day-detail#leave-bar) des Tagesdetails setzt Urlaub in Teilen der kleinsten Urlaubseinheit des Plans. Ein Plan hat keine halben Tage, wenn ein halber Tag kein Vielfaches seiner kleinsten Urlaubseinheit ist, etwa bei 1 Tag. Dort ändert {shortcut:half} nichts, und die Hinweiszeile sagt das. Warum ein Tag kostet, was er kostet, erklärt [Wie restlos Urlaub zählt](counting).

**Ergebnisse:** Ein Tag, der sich nicht ändern würde, bleibt unberührt, deshalb zählt die Hinweiszeile nur echte Änderungen. Nach jeder Änderung meldet die Hinweiszeile das Ergebnis, dann das übrige Kontingent oder wie weit der Plan über dem Kontingent liegt. Jeder Klick, jeder Bereich und jede Aktionstaste ist eine Änderung und ein Schritt zum Rückgängigmachen. Was nichts ändert, fügt keinen Schritt hinzu. {shortcut:undo} macht die letzte Änderung rückgängig, und {shortcut:redo} wiederholt sie. Während eine Änderung angewendet wird, übergeht der Kalender neue Drücke und die Aktionstasten. Die Bewegungstasten wirken weiter.

## Auswahl {#selection}

Eine Auswahl enthält die Tage, die die nächste Aktion ändert.

**Tastatur:** {shortcut:extend} vergrößert die Auswahl von ihrem Anker aus. Eine Bewegungstaste allein beendet sie, ebenso {shortcut:endSelection} und ein Druck mit der Maus. {shortcut:toggle}, {shortcut:half} und {shortcut:remove} wirken auf die Auswahl und beenden sie. Nur {shortcut:half} ändert in einem Plan ohne halbe Tage nichts und behält sie. Eine Woche wird geplant, indem sie ausgewählt und eine dieser Tasten gedrückt wird.

**Auswahlmodus:** Die Umschaltfläche {ui:toolbar.select} in der Werkzeugleiste schaltet ihn ein und aus. Die Schaltfläche erscheint auf einem Touchscreen, auf einem Hauptbildschirm, der schmaler als 50rem (800 px) ist, und solange der Modus an ist. Im Auswahlmodus gilt:

- Ziehen wählt die Tage von seinem Anfang bis zum Tag unter dem Finger oder dem Zeiger aus.
- Ein Tippen wählt seinen Tag aus. Ein zweites Tippen macht seinen Tag zum letzten Tag des Bereichs. Ein drittes Tippen beginnt eine neue Auswahl.
- Ein Tippen auf eine Wochennummer wählt die Tage der Woche mit Soll im Planzeitraum aus, vom ersten bis zum letzten.
- Ein langes Drücken öffnet weiterhin das Tagesdetail des Tages.
- Nur die Tageszellen nehmen den Finger an. Die Überschriften, die Tagesspalte und die Lücken scrollen weiter die Seite.
- Die Hinweiszeile zeigt, was ganze Tage auf der Auswahl bewirken würden.

**Auswahlleiste:** Im Auswahlmodus haftet sie am unteren Rand des Fensters, und die Hinweiszeile wandert in sie hinein. Ohne Vorschau und ohne Ergebnis sagt die Hinweiszeile {ui:selection.prompt}. An ihrem Ende verlässt {ui:selection.exit} den Modus und verwirft die Auswahl.

Die Aktionen der Auswahlleiste:

- {ui:selection.full}, {ui:selection.half} und {ui:selection.remove} ändern die ausgewählten Tage nach den Regeln von [Urlaub eintragen](#marking). Sie beenden die Auswahl, und der Modus bleibt an.
- {ui:selection.clear} beendet die Auswahl ohne Änderung.
- Ohne Auswahl sind die Aktionen nicht verfügbar. In einem Plan ohne halbe Tage hat die Auswahlleiste kein {ui:selection.half}.

Nichts ändert sich, bevor eine Aktion die Auswahl anwendet. {shortcut:endSelection} hebt die Auswahl auf und verlässt ohne Auswahl den Modus. Solange ein Tagesdetail offen ist, wirkt {shortcut:endSelection} stattdessen auf das Tagesdetail.

## Kontingent {#allowance-bar}

Die Kontingentanzeige {ui:allowance.label} zeigt das Kontingent des Plans und was der Urlaub im Kalender kostet. Auf einem Hauptbildschirm ab 50rem (800 px) Breite ist sie eine Seitenleiste neben dem Kalender. Auf einem schmaleren ist sie eine kompakte Leiste oben.

Die Anzeige zeigt von oben nach unten:

1. die Zahlen {ui:allowance.allowance}, {ui:allowance.planned} und {ui:allowance.remaining};
2. den Balken;
3. die [Probleme](#problems), solange es welche gibt;
4. {ui:allowance.stretches}, die freie Zeit am Stück;
5. {ui:allowance.years};
6. {ui:legend.heading}.

**Zahlen:** Eine Zahl mit einem Teil eines Tages zeigt ihn als Bruch, etwa 2½. Eine negative übrige Zahl hat ein Minuszeichen und die Farbe für Überziehung. Die Anzeige hat kein Feld für Tage, die aus dem Vorjahr übertragen sind.

**Der Balken:** Seine Füllung in der Farbe für ganztägigen Urlaub zeigt, was geplant ist, bis zum Kontingent. Ein Strich markiert das Ende des Kontingents. Die ganze Breite des Balkens steht für das Kontingent, oder für das Geplante, wenn das mehr ist. Screenreader hören ihn als Messanzeige {ui:allowance.bar}, mit dem Geplanten vom Kontingent.

- **Überziehung:** Solange mehr geplant ist als das Kontingent, hat der Teil darüber Streifen in der Farbe für Überziehung. Eine Zeile unter dem Balken sagt, um wie viel.
- **Nichts wird gesperrt:** Urlaub lässt sich über das Kontingent hinaus planen, und die Zahlen und der Balken folgen ihm.

**{ui:allowance.stretches}:** Jede Zeile nennt den ersten und den letzten Tag einer freien Zeit am Stück, ihre Kosten und ihre freien Tage. Beginnt oder endet sie mittags, steht das dabei. Ohne eine sagt der Abschnitt {ui:allowance.noStretches}.

**{ui:allowance.years}:** die geplanten Tage in jedem Kalenderjahr, das der Planzeitraum berührt. Das dient nur zur Information: Je Kalenderjahr gilt keine Grenze.

**{ui:legend.heading}:** Sie nennt nur, was der Kalender an den Tagen des Planzeitraums zeichnet, jeweils mit einem kleinen Muster:

- {ui:legend.leave}, {ui:legend.mandatory} und {ui:legend.otherPlan};
- {ui:legend.weekend}, {ui:legend.holiday}, {ui:legend.halfRequired} für ein Soll über 0 und unter einem ganzen Tag, und {ui:legend.free} für einen Tag, der aus einem anderen Grund frei ist;
- {ui:legend.problem} und {ui:legend.byHand}, das Dreieck in der Ecke;
- dann jede sichtbare Kalenderquelle mit einem Termin im Planzeitraum, mit einer Linie in der Farbe und Linienart ihrer Spuren.

Die Legende endet mit {ui:legend.editSources}, oder mit {ui:legend.addSource}, solange der Plan keine Kalenderquelle hat. Das öffnet [Kalenderquellen](calendar-sources).

**Kompakte Leiste:** Sie zeigt die übrigen Tage, die Zahl der Probleme, solange es welche gibt, die Schaltfläche {ui:allowance.details} und den Balken. {ui:allowance.details} klappt den Rest der Anzeige auf. Auf einem Hauptbildschirm, der schmaler als 32,5rem (520 px) ist, öffnen sich die Details als Leiste am unteren Rand des Fensters. Sonst öffnen sie sich in der kompakten Leiste, höchstens halb so hoch wie das Fenster.

Die Seitenleiste, oder die kompakte Leiste mit der Hinweiszeile darunter, bleibt im Bild, während die Seite scrollt.

## Probleme {#problems}

Ein Problem ist etwas an einem Tag, das nicht stimmen kann. restlos markiert es und sperrt nichts. Ein Problem ist:

- eigener Urlaub an einem Tag außerhalb des Planzeitraums;
- eigener Urlaub an einem Tag ohne Soll;
- eigener Urlaub, der an einem Tag mit Soll keinen Teil der Arbeit überdeckt, etwa Urlaub am freien Nachmittag eines Tages, dessen Arbeit mittags endet;
- Pflichturlaub aus einer Tagesregel oder einer Kalenderquelle an einem Tag mit Soll, wenn ein Stück davon keinen Teil der Arbeit überdeckt. Pflichturlaub auf Arbeit, die Urlaub aus einem anderen Plan abdeckt, ist kein Problem;
- eigener Urlaub auf Arbeitszeit, die auch Urlaub aus einem anderen Plan abdeckt;
- mehrere Tagesregeln, die das Soll des Tages auf genau einen Wert setzen, und zwar auf verschiedene Werte;
- nötige Freizeit, die der Tag nicht abdeckt.

Außer bei Urlaub außerhalb des Planzeitraums haben nur Tage im Planzeitraum Probleme. Jede Art von Problem hat einen Satz. Bei Pflichturlaub fügen das Tagesdetail und die Kontingentanzeige die Namen seiner Tagesregeln und Kalenderquellen hinzu.

**Im Kalender:** Ein Tag mit einem Problem hat seine Tageszahl auf einem gefüllten Kästchen in der Farbe für Überziehung. Sein Tooltip endet mit den Sätzen des Tages.

**In der Kontingentanzeige:** Die Liste der Probleme hat ihre Zahl in der Überschrift und eine Zeile je Problem, nach Tagen geordnet. Eine Zeile nennt den Tag und den Satz. Die Zeile eines Tages im Planzeitraum ist eine Schaltfläche:

1. Sie schließt die Details der kompakten Leiste. Die Seitenleiste bleibt.
2. Sie scrollt den Tag ins Bild und gibt ihm den Fokus.
3. Sie öffnet das [Tagesdetail](day-detail) des Tages.

Ein Tag außerhalb des Planzeitraums ist nicht im Kalender. Seine Zeile endet mit der Schaltfläche {ui:allowance.removeLeave}, die den eigenen Urlaub dieses Tages als eine Änderung und einen Schritt zum Rückgängigmachen entfernt. Die Hinweiszeile meldet das Ergebnis, und die Details bleiben offen.

**{ui:needException.dismiss}:** Die Zeile zu nötiger Freizeit hat diese Schaltfläche in einer zweiten Zeile. Sie nimmt den Tag aus der nötigen Freizeit des Problems heraus, als eine Änderung und einen Schritt zum Rückgängigmachen, und das Problem verschwindet. Die Hinweiszeile meldet das Ergebnis, und der Fokus geht zur nächsten Zeile. Der Dialog [Notizen und von Hand geänderte Tage](notes-and-changes#exceptions) listet diese Ausnahmen und gibt einen Tag zurück.

**In der kompakten Leiste:** Die Zahl der Probleme folgt den übrigen Tagen, in der Farbe für Überziehung. Die Liste steht in den Details.

**Im Tagesdetail:** Die Liste {ui:detail.problems} enthält die Sätze des Tages. Nötige Freizeit hat dort auch die Schaltfläche {ui:needException.dismiss}.
