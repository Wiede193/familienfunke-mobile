# Externe Anforderungen und Vorabnahme – 05.12.2026
Interne Gap-Ergänzung zum Lebenszyklus; keine Konformitätsaussage. Release NO_GO bleibt unverändert. Quellen: öffentliche Dokumentation, kein vollständiger lizenzierter ISO-Text. Keine Produktivdatenänderung, keine Store-Einreichung.

| Priorität / Bereich | Ist-Befund | Nächster Nachweis / Akzeptanz |
|---|---|---|
| P0 / lokale Auth-Sicherheit | supabase.js persistiert Sessions in AsyncStorage | OS-geschützte Speicherung mit geprüfter Migration, Token-Größen und Reinstallationsverhalten; Logout/Sessionwechsel, Neustart, abgelaufene und widerrufene Sitzung auf iOS/Android testen. Kein stiller Rückfall auf Klartext. |
| P0 / Rechte und Umgebungen | Staging- und Produktionsstand divergieren absichtlich; EAS preview/production vorhanden | Preview-Build eindeutig an getrenntes Staging binden; drei synthetische Konten, echte HTTP-/Storage-Tests inkl. fremder IDs und Blockierung; keine produktiven Geheimnisse, keine personenbezogenen Testdaten in Logs. |
| P0 / Löschung und Auskunft | Antragsweg und Staging-Piloten, kein vollständiger Löschvollzug; gemeinsame Datensätze und Storage offen | In-App Löschinitiierung eindeutig; externe, öffentlich erreichbare Löschanfrageseite für Google; nach bestätigter Identität und genehmigter Aufbewahrungsmatrix vollständigen Lösch-/Auskunftsprozess mit synthetischen Daten, tatsächlichen Dateien, Audit und Fristen prüfen. Keine direkte Auth-Löschung ohne Abhängigkeitsprüfung. |
| P0 / nutzergenerierte Inhalte | Melden, Blockieren und Filter vorhanden; Moderation/erste Kinderschutzmeldung nicht vollständig abgenommen | Nutzungsregeln akzeptieren; Meldung und Blockierung für alle relevanten Oberflächen; erreichbarer Kontakt, dokumentierte zeitnahe Bearbeitung und Kinderschutzeskalation, Durchsetzung serverseitig. Betreiber bestätigt Zielgruppe und Moderationsbetrieb. |
| P1 / native Berechtigungen | Fotoauswahl/Kamera; keine Live-GPS-Funktion; Mikrofon im ImagePicker bereits deaktiviert | Änderung in app.json blockiert Android RECORD_AUDIO sowie fine/coarse/background location explizit; Quellcode-Regression ergänzt. Manifest eines installierbaren Builds kontrollieren; Kamera und Auswahl weiterhin funktionsfähig, manuelle Ortssuche und TV-Wiedergabe ohne Standort-/Mikrofonabfrage, auch bei Ablehnung optionaler Rechte. Native Abnahme offen. |
| P1 / Datenschutz und Store-Metadaten | Datenschutz-/Supportpfade im Projekt, keine bestätigte Store-Freigabe | Tatsächliche Datenflüsse inkl. WebView-/Karten-/Videoanbieter, SDKs, Speicher-/Löschfristen inventarisieren; Privacy Manifest anhand real genutzter APIs, Apple App Privacy und Google Data Safety abgleichen; Altersfreigabe/Zielgruppenangabe, Support-/Datenschutz-URLs, Review-Konto prüfen. |
| P1 / technische Validierung | Historische CI- und SQL-Erfolge, keine vollständige native Abnahme | Identischer Commit und Backend-Baseline; installierbare Builds statt ausschließlich Expo Go, langsames Netz/Offline, Fehlerpfade, VoiceOver/TalkBack, Karte und TV, echte Wiederherstellung aus Backup. |
| P1 / Verteilung | Preview und Production EAS-Profile | Signierung, Bundle IDs, aktuelle SDK-/Target-API-Anforderungen in Store-Konsolen, Produktionsbuild und TestFlight/Play-Testtrack. Neue persönliche Play-Konten nach 13.11.2023: mindestens 12 durchgehend angemeldete Tester für 14 Tage, dann Produktionszugang beantragen. Kontoart noch nicht verifiziert. |
| P1 / formaler Normnachweis | interner 12207-Prozess, 20 offene manuelle Gates | Vollständige ISO/IEC/IEEE 12207:2026 beschaffen, anwendbare Forderungen und Tailoring prüfen, unabhängigen Prüfumfang vereinbaren. OWASP MASVS als ergänzenden technischen Prüfrahmen nutzen; keine automatische Zertifizierung. |

## Öffentliche Primärquellen
- ISO 12207:2026: https://www.iso.org/standard/90219.html
- OWASP MASVS: https://mas.owasp.org/MASVS/ ; Grenzen automatisierter Bewertung: https://mas.owasp.org/MASVS/04-Assessment_and_Certification/
- Apple Review Guidelines (1.2, 2.1, 5.1): https://developer.apple.com/app-store/review/guidelines/
- Google User Data: https://support.google.com/googleplay/android-developer/answer/10144311
- Google Play closed testing: https://support.google.com/googleplay/android-developer/answer/14151465
- Expo Berechtigungen: https://docs.expo.dev/guides/permissions/
- Expo Privacy Manifest: https://docs.expo.dev/guides/apple-privacy/

Die Konfigurationsänderung ist nur ein prüfbarer Kandidat. Keine aktuelle CI-, Manifest-, Geräte- oder HTTP-Abnahme in diesem Durchlauf. Kein Risiko geschlossen und kein Release-Gate auf PASS gesetzt. Vor Merge CI-Ergebnis und Abweichungen prüfen.
