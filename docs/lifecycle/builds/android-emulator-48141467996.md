# Android-Emulatorprüfung vom 08.12.2026

Nachprüfung am 09.12.2026. [GitHub-Lauf 48141467996](https://github.com/Wiede193/familienfunke-mobile/actions/runs/48141467996), Versuch 1. PR-Head: `5a49c709d02a49f0fbb5aae0adf07f510d19fa60`. Checkout laut beiden Prüfprotokollen: `939a6a44fb3470b0286c1d5e92084f62446c6a14`. Android-Emulator x86_64, synthetische Offline-Daten.

| Modus | APK SHA-256 | Ergebnis |
|---|---|---|
| Offline | `1cd0b5ea57c7fba16b6dee1d71125fce50d90bfac3d293914ba3acc7aa8fff99` | `ux-first-visit` erfolgreich. SHA-256 der APK aus Artefakt 16208476167 stimmt mit Protokoll aus Artefakt 16208166600 überein. |
| Große Schrift | `988616ac5ca7438d523b12f13c151f196ffd457bf49aa1f32ad27a91730aadef` | `ux-first-visit` erfolgreich. SHA-256 aus Artefakt 16207706042 protokolliert. Die APK dieses Modus wurde im Lauf nicht exportiert. |

Alle drei heruntergeladenen ZIP-Prüfsummen stimmen mit GitHub überein. Die in beiden Protokollen dokumentierte Prüfsumme der Testdaten stimmt mit der Fixture-Datei im Prüfzweig überein. Archiv-SHA-256 der Offline-APK: `763f11ec7dcde51e97d256e745562497183614aea029a38c8619bc829eec2960`.

[Der Android-CI-Lauf für PR 91](https://github.com/Wiede193/familienfunke-mobile/actions/runs/48140695103) war in beiden Modi erfolgreich. Der dort ausgeführte allgemeine Einstiegsablauf enthält keine gezielte Prüfung der neuen Kalenderfehlermeldungen mit einem Screenreader.

Offen bleiben echter EAS-Testbuild und Staging-Anbindung, physische Geräte und Screenreader-Abnahme. Öffentliche Freigabe: NO_GO.
