# Notfallübungen und Datenschutzbearbeitung
Stand 06.12.2026 · M15/M16/M17/M18/M20. Entwurf, keine reale Störung, kein Behördenkontakt, keine Löschfreigabe.
 
## Betreiberablauf für Betroffenenrechte
1. Eingang über App oder sonstigen gesicherten Kontakt dokumentieren. Frühestes tatsächliches Eingangsdatum maßgeblich; Duplikat nicht als neue Frist behandeln. Die App-Warteschlange allein deckt andere Kanäle nicht ab.
2. Identität und Antragsumfang verhältnismäßig prüfen, bei begründeten Zweifeln zusätzliche erforderliche Informationen anfordern. Keine überflüssigen Ausweiskopien; Aufbewahrung und Rechte Dritter prüfen.
3. Interne Vorwarnung nach 14 vollen Tagen, Eskalation nach 21 Tagen seit gespeichertem Eingang. Dies sind selbstgewählte Frühwarnwerte, keine gesetzlichen Fristen. Betreiber prüft täglich auch nicht sichtbare Anträge und andere Kanäle. Art. 12 Abs. 3 DSGVO: grundsätzlich unverzüglich, spätestens innerhalb eines Monats; bei erforderlicher Verlängerung unter den gesetzlichen Voraussetzungen rechtzeitig informieren und begründen. Nicht erst mit Beginn der Bearbeitung rechnen.
4. Bearbeitung im geschützten Vorgang: Umfang, Datenklassen, Drittbetroffenheit, Ausnahmen, erforderliche Anbieteranfragen, Entscheidung, Reviewer und sichere Zustellung dokumentieren. Staging-Teilpaket ist keine abschließende Auskunft. Vollständigen Export oder Löschvollzug erst nach Abnahme durchführen.
5. Ergebnis und verbleibende rechtmäßige Speicherung mitteilen; Abschlussdatum, Nachweis und Aufbewahrungsentscheidung geschützt festhalten. Keine automatische Schließung durch Fristwarnung.

## Datenschutzvorfall
Art. 33 DSGVO: Bei meldepflichtiger Datenschutzverletzung unverzüglich, möglichst binnen 72 Stunden nach Bekanntwerden an zuständige Aufsicht melden; Ausnahme bei voraussichtlich fehlendem Risiko für Rechte und Freiheiten. Auch nicht meldepflichtige Verletzungen dokumentieren. Art. 34: gesonderte Prüfung, ob Betroffene wegen hohen Risikos zu benachrichtigen sind; gesetzliche Ausnahmen berücksichtigen. Keine automatische Meldung oder abschließende Rechtsentscheidung. Quelle: https://eur-lex.europa.eu/eli/reg/2016/679/oj/deu
Erstinformation: Zeitpunkt/Quelle, bestätigte Fakten vs. Verdacht, betroffene Datenklassen und Umfang soweit bekannt, Begrenzungsmaßnahme, zuständige Person/Vertretung, Risikobeurteilung, Entscheidung und Frist, nächster Review. Belege nur geschützt und datensparsam, keine Familienfotos/Chattexte/IDs im öffentlichen Repo. Keine unkontrollierten Löschungen, Neustarts, Wiederholungen oder geheimen Schlüssel in Logs.

## Planspiel: sechs Szenarien und erwartete Reaktion
Die folgenden Antworten sind eine redaktionelle Durcharbeitung durch den Entwicklungsassistenten, nicht die tatsächliche Durchführung durch den Betreiber. Kein System, Anbieter oder externer Empfänger wurde verändert oder kontaktiert.
| Übung | Angenommene Lage | Erwartete Entscheidung | Noch praktisch nachzuweisen |
|---|---|---|---|
| D01 P1 | Fremder Bildabruf nach Blockierung gemeldet | Betroffenen Zugriff eindämmen, Zeitpunkt/Umfang und Links untersuchen; Datenschutz-/Kinderschutzbewertung und nötige Meldung sofort prüfen; Beweise geschützt sichern | Live-Kontotrennung, Token-/Cache-/Storage-Test, Verantwortlicher und tatsächliche Eskalation |
| D02 P1 | DB ausgefallen, jüngste Sicherung beschädigt | Schreibzugriffe begrenzen, letzte geprüfte Sicherung und Schlüssel identifizieren; isolierten Restore, RLS-/Auth-/Dateiabgleich vor Umschaltung; kein Überschreiben des Originals | echter Supabase-Restore, gemessenes RPO/RTO, kompatibler App-Rückweg |
| D03 P2 | Stundenmessung fehlt, dann API-Fehler, dann neue gute Messung | Alter/Fehler statt grüner Entwarnung; benannten Empfänger alarmieren; Entwarnung erst nach überprüfter Erholung | externe Alarmzustellung, Empfang und Reaktionszeiten, Entwarnung, kein Produktionsausfall simulieren |
| D04 P1 | Moderationsanbieter nicht erreichbar | Moderationsabhängige Veröffentlichung/Nachricht nicht ungeprüft zulassen, Nutzerstatus ehrlich, kein blindes Wiederholen; aktuelle Basar-Direktveröffentlichung separat bewerten | echte HTTP-Fehlerpfade, Kinderschutz-Eskalation und Betreiberfreigabe |
| D05 | Löschantrag betrifft gemeinsamen Chat und vorhandenes Backup | Fremddaten und Ausnahmen prüfen, kontrollierten Plan und Identität bestätigen; Restore-Reconciliation festlegen; keine direkte Auth-Kaskade oder manuelle Storage-SQL-Löschung | vollständiger Lösch-/Export-/Datei- und Session-Test; bestätigte Aufbewahrung |
| D06 | Anbieter kündigt Dienst oder Vertragsänderung an | Verträge/Fristen prüfen, Zugriff und Datenrechte sichern, alternative Umgebung abnehmen, geordnete Migration oder Stilllegung, erst danach Zugänge/Abrechnung beenden | benannte Rollen, Lieferantenregister, Exit-Test, Kommunikationsplan |

## Protokollvorlage für echte Betreiberübung
Übungs-ID / Datum / ausdrücklich synthetischer oder autorisierter Umfang / verantwortliche Rolle und Teilnehmer / Ausgangslage / beobachtete Zeitpunkte / tatsächlich ausgeführte Handlungen / Soll-Ist-Abweichung / gemessene Zeiten / Nachweis / offener Punkt mit Zuständigkeit / erneuter Prüftermin / Entscheidung. Keine PII in Git. Jede Übung abbrechen, wenn reale Daten oder unerwartete produktive Ziele betroffen wären.
 
Die synthetische Restore-Probe 47633945773 und die 26 Admin-Messwerttests sind technische Teilbelege. Kein Nachweis einer Betreiberübung, Alarmzustellung, Rechts-/Store-Freigabe oder vollständigen Datenlöschung.
