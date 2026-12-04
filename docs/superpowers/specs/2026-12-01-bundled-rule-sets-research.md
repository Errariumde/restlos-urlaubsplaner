<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Issue 0016: research on the five example-file points (2026-12-01)

## 1. Metall-Elektro BW, MTV 2024 § 27 — verdict: corrected (strong reading, no authority found)

Facts (MTV opened, "Abschluss: 12.11.2024, Gültig ab: 12.11.2024"; still the version IG Metall BW lists):
- Heading: "§ 27 Freistellung an Heiligabend und Silvester".
- Abs. 1: "An Werktagen, die unmittelbar vor dem ersten Weihnachtsfeiertag und vor Neujahr liegen, endet die Arbeitszeit spätestens um 12.00 Uhr. Das Monatsentgelt wird fortgezahlt."
- Abs. 3: "... dass die bezahlten Ausfallzeiten am 24. und 31. Dezember jeweils bis zu maximal 3,5 Stunden unbezahlt vor- oder nachgearbeitet werden."
- § 35.4 surcharge: "am 24. und 31. Dezember ab 12.00 Uhr, soweit diese Tage nicht auf einen Sonntag fallen 50 %."
- No Protokollnotiz to § 27 and no definition of "Werktag". § 14 spreads the week "auf bis zu 5 Werktage von Montag bis Freitag"; Saturday only by works agreement (§ 15).
- No IG Metall/Südwestmetall statement for 2023 and no ruling on the Sunday case found. IG Metall Ratgeber (17 Dec 2025) only says the days are working days "wenn diese Tage nicht gerade auf ein Wochenende fallen".

Inference: the heading, Abs. 3 and § 35.4 all name 24 and 31 December themselves, and § 35.4 expects that they can be a Sunday without moving anything to the Saturday. A Saturday 23/30 Dec is not "unmittelbar vor" 25 Dec/1 Jan because the Sunday lies in between. So when 24/31 Dec is a Sunday, **no day** gets the 12:00 end. Recommendation: remove `saturday-before-christmas` and `saturday-before-new-year`; in the description say: "Ist Heiligabend oder Silvester ein Sonntag, gibt es nach dem Wortlaut keinen früheren Arbeitsschluss am Samstag davor (§ 27 und § 35.4 nennen den 24. und 31. Dezember selbst); prüfe es für deinen Betrieb." Keep `sat` in the 24/31 rules (a Saturday 24 Dec is a Werktag right before 25 Dec).

Sources:
- MTV Metall- und Elektroindustrie BW, 12.11.2024, https://baden-wuerttemberg.igmetall.de/dam/jcr:7e118b3d-5cfb-46fe-be92-eda1e0bfa96e/MTV.adbdd5dbf80cfb8e07f293961543b83a.pdf [opened]
- IG Metall BW, Tarifverträge M+E, https://baden-wuerttemberg.igmetall.de/tarif-und-branchen/tarifvertraege/metall-und-elektroindustrie [opened]
- IG Metall Ratgeber "2025/2026: Muss ich Heiligabend und Silvester arbeiten?", 17 Dec 2025, https://www.igmetall.de/service/ratgeber/muss-ich-heiligabend-und-silvester-arbeiten [opened]
- BAG 22.09.2005, 6 AZR 641/04 (Silvester early end, case where the day itself is a working day), https://datenbank.nwb.de/Dokument/Anzeigen/208118/ [search result only]
- Südwestmetall "Tarifliche Regelungen BW 2025" PDF and MTV Bayern 2018 PDF: 404.

## 2. Versicherungen MTV — verdict: wording confirmed; source outdated; recommendation right only with a caveat

Facts: the file's URL MTV_20260501.pdf now returns **404**. AGV's download page lists "Manteltarifvertrag (MTV), Stand: 3. November 2026": "in der seit 3. November 2026 geltenden Fassung". Its text (opened):
- § 11 Ziff. 1: "Die regelmäßige wöchentliche Arbeitszeit verteilt sich gleichmäßig auf die Tage Montag bis Freitag." ... "Abweichend von Abs. 1 kann aus betrieblichen Gründen im Rahmen der regelmäßigen Arbeitszeit auch Samstagsarbeit durch freiwillige Betriebsvereinbarung vorgesehen werden. ... Der Zuschlag entfällt, wenn die/der Angestellte an einem anderen Arbeitstag derselben Woche freigestellt wird."
- § 12: "1. Die Samstage vor Ostern und Pfingsten sind für Angestellte, die nach § 11 Ziff. 1 Abs. 3 kraft betrieblicher Vereinbarung am Samstag arbeiten, dienstfrei. Die Hagelversicherungsgesellschaften können für den Pfingstsamstag einen Sonderdienst einrichten; ... 2. Der 24. und 31.12. sind arbeitsfrei."
- § 13 Ziff. 1: "... Anspruch auf Erholungsurlaub von 30 Arbeitstagen. ... Die Samstage sowie der 24. und 31.12. sind keine Arbeitstage im Sinne der Urlaubsbestimmungen."

Inference: Saturdays and 24/31 Dec are not leave days: confirmed. Keeping Saturday at 0 is right for someone who works Saturdays on top of a Mon–Fri week. For someone whose works agreement swaps a weekday for the Saturday (e.g. Tue–Sat, § 11 allows release "an einem anderen Arbeitstag derselben Woche"), Sat 0 with Mon 1 would charge leave on their free Monday; the clause does not say how to count then. Add one sentence: "Hast du dafür einen anderen Wochentag frei, gilt diese Empfehlung nicht ohne Weiteres; frag deinen Arbeitgeber, wie Urlaub gezählt wird." Update name/version/URL to the 3 Nov 2026 version (sections unchanged as quoted).

Sources:
- AGV Versicherungen, Tarifverträge page, https://www.agv-vers.de/tarifvertraege [opened, lists Stand 3 Nov 2026]
- MTV private Versicherungsgewerbe, from 3 Nov 2026, https://www.agv-vers.de/fileadmin/doc/tarifvertraege_downloads/tarifvertraege/MTV_20261103.pdf [opened]
- Old URL MTV_20260501.pdf [404, twice]

## 3. Karneval Rheinland name — recommendation

Replace "Vorschlag 2026" with "Vorschlag, Stand 2026" / "suggestion, as of 2026", e.g. "Karneval im Rheinland (betriebliche Praxis, Vorschlag, Stand 2026)". "Vorschlag" must stay (the values are suggestions, unlike the agreements); "Stand 2026" matches "Beispiel GmbH (… Stand 2026)" and reads as a checked date, not a version year. Plain "Vorschlag 2026" reads as if there were a yearly edition.

## 4. Augsburg, Mariä Himmelfahrt — verdict: confirmed

Facts:
- Landesamt page "Mariä Himmelfahrt": the office determines the communities "auf Basis der letzten Volkszählung" (Art. 1 Abs. 3 FTG); "Mit dem 15. August 2025 gilt erstmals die Regelung basierend auf den Ergebnissen des Zensus 2022." Its list is a search form; it links a map PDF.
- Statistisches Jahrbuch Bayern 2025, chapter Kirchliche Verhältnisse, figure "Bayerische Gemeinden, in denen „Mariä Himmelfahrt" 2025 ein Feiertag ist" (Zensus 2022 basis): AUGSBURG (kreisfreie Stadt) is shaded "ja". I rendered the map and checked the colour against the legend.
- Landesamt map 2023 (Zensus 2011 basis, "ja 1704 / nein 352"): Augsburg also "ja".
- Stadt Augsburg, Amt für Statistik, "Christliche Konfessionen in Augsburg", ePaper 1 Aug 2025: "überwiegend" means the direct comparison of Roman Catholic and Evangelical Lutheran members; at the end of 2024, 31.0 % Catholic and 11.4 % Protestant. It calls the Hohe Friedensfest (8 Aug) a local statutory holiday since 1950 (Art. 1 Abs. 2 FTG). It does not state 15 Aug for Augsburg in words.

So the Muster AG plans (`assumption: true`, `augsburg: true`) are right. beispiel-gmbh's "(nicht Augsburg)" is correct (it has `augsburg: false`, and Augsburg would add 8 Aug), but it can read as "unlike Augsburg, Mariä Himmelfahrt is a holiday". Clearer: "(nicht die Stadt Augsburg mit ihrem zusätzlichen Friedensfest)".

Sources:
- BayLfStat, "Mariä Himmelfahrt", https://www.statistik.bayern.de/statistik/gebiet_bevoelkerung/zensus/himmelfahrt/index.php, undated [opened]
- Statistisches Jahrbuch Bayern 2025, Kirchliche Verhältnisse, https://www.statistik.bayern.de/mam/produkte/jahrbuch/upload/z20001_202506_kirchliche_verhaeltnisse_religionsgemeinschaften.pdf, 2025 [opened, map p. 151]
- BayLfStat map 2023, https://www.statistik.bayern.de/mam/presse/2023/214_2023_44_a_mariae_himmelfahrt_2023.pdf, Fürth 2023 [opened]
- Map 2025, https://www.statistik.bayern.de/mam/statistik/gebiet_bevoelkerung/zensus/a_44_mariae_himmelfahrt_2025.pdf [linked from the Landesamt page, not opened]
- Stadt Augsburg, KM 2025/08, https://www.augsburg.de/fileadmin/user_upload/buergerservice_rathaus/rathaus/statisiken_und_geodaten/statistiken/kurzmitteilungen/KM_2025_08_Christliche_Konfessionen_in_Augsburg.pdf, 1 Aug 2025 [opened]

## 5. IHK Köln — verdict: the page opens now; it can be cited

"Rosenmontag – Feiertag im Rheinland?", IHK Köln, Nr. 5204174, https://www.ihk.de/koeln/hauptnavigation/recht-steuern/rosenmontag-5204174 [opened]. No date or "Stand"; only "© 2026 Industrie- und Handelskammer zu Köln" (use "checked 2026-12-01" as the version). Supporting sentences:
- "Entgegen der Ansicht vieler Jecken im Rheinland sind weder Weiberfastnacht noch Rosenmontag gesetzliche Feiertage."
- "Häufig treffen Arbeitsverträge, Betriebsvereinbarungen oder Tarifverträge eine Regelung zu dieser Frage."
- On betriebliche Übung: free days given without reservation "über mehrere Jahre - in der Regel genügen drei -" can create a claim; to avoid this it "muss dabei ausdrücklich gesagt werden, dass dies freiwillig und ohne Verpflichtung oder Bindung" happens.
(Quotes as given by the fetch tool. Re-check the exact wording when citing.)

## Currency of the main sources (quick check)

- Metall BW MTV 12.11.2024: still current [opened, IG Metall BW list].
- Versicherungen: **newer**, version of 3 Nov 2026; old URL 404 (see 2).
- TV-H: the file names the 2009 base text. **ÄndTV Nr. 23 zum TV-H** (15 Mar 2024) exists, https://innen.hessen.de/sites/innen.hessen.de/files/2025-01/aendtv_nr-23_zum_tv-h.pdf [search result only]. Already flagged as "not checked" in the file.
- TVöD ÄTV 22 / TV-L ÄTV 14: no newer amendment seen [search result only].
- BRTV 10.11.2022: still listed as current in the NRW generally-binding list of April 2026 [search result only]. A BAnz notice of 2 Dec 2025 touches construction agreements, content unclear [search result only].
- Private banks MTV (2024): no new MTV seen. Round 2026 (salaries, AI) is under way since 8 Oct 2026 [search result only].
- Cooperative banks MTV 18.03.2025: the URL still serves the PDF [opened, version line not readable].
- Karneval and Beispiel GmbH: n/a (IG Metall guide, LAG Köln, CMS, BetrVG not rechecked).
