# 3Dconnexion SpaceMouse in BrowsEye

Experimentelle Integration für die technische Evaluierung. Die Tests simulieren den Treiber. Die Abnahme mit Hardware steht aus.

## Lokalen Build vorbereiten

1. Für Windows 3DxWare 10.9.9 oder neuer einschließlich Navigation Library und Navigation Proxy installieren (Mindeststand laut `web/readme_web.txt` im SDK).
2. 3DxWare SDK 4.0.6 r22071 von 3Dconnexion beziehen und **außerhalb des Repositorys** entpacken. Es enthält 3DconnexionJS 0.8.1. Die Herstellerlizenz beachten.
3. Im Projektverzeichnis mit Node.js 24 ausführen. Den Beispielpfad anpassen.

```powershell
npm ci
node scripts/install-spacemouse.mjs "C:\SDKs\3DxWare"
npm test
node scripts/test-spacemouse-sdk.mjs
npm run desktop
```

Der Installer prüft die SHA-256-Prüfsumme und kopiert nur das lokale Laufzeitmodul in den ignorierten Ordner `public/vendor/3dconnexion/`. Das Repository enthält keine SDK-Dateien. Der nächste Build enthält das Modul. Solche Builds nur intern testen. Vor einer Weitergabe die Bedingungen mit 3Dconnexion klären. Für einen Build ohne SDK den Ordner vor dem Bauen aus dem Projekt nehmen und ein frisches Ausgabeverzeichnis verwenden.

## Bedienung

Unter **Perspektive → 3Dconnexion → SpaceMouse verbinden** den lokalen Dienst aufrufen. Bei Bedarf in die 3D-Ansicht klicken. Das Anwendungsprofil heißt **VIPTA BrowsEye**. „3DxWare verbunden“ bestätigt die Treibersitzung. Eine angeschlossene Maus lässt sich daraus nicht ableiten.

Die Steuerung arbeitet im Modus **Objekt erkunden**. Verschiebung und Drehung bewegen die zentrale Kamera vor der Stereoausgabe. Begehung und freier Flug behalten ihre eigenen Bewegungsregeln. **R** passt das Modell wieder ein. Zum Abschalten **SpaceMouse trennen** wählen.

Die Verbindung startet nur auf Klick. Das SDK sucht den lokalen Proxy über HTTPS auf 127.51.68.120:8181 und verwendet einen dynamischen WSS-Port derselben Loopback-Adresse. Bei einer Zeitüberschreitung Treiber und Dienst prüfen und erneut verbinden. Keine Zertifikatsprüfung deaktivieren.

## Abnahme mit Hardware

- Atrium laden, Verbindung aufbauen und die sechs Achsen einzeln prüfen. Bewegungsrichtung, Drehzentrum, Rollwinkel, Geschwindigkeit und Stillstand kontrollieren.
- Mit der normalen Maus weiterdrehen, mit R zurücksetzen und das Modell wechseln. Eine Streaming-Szene mit versetztem Ursprung prüfen.
- Fokus in eine andere Anwendung wechseln, danach auf die Szene klicken. Begehung und Flug prüfen. Gerät abziehen, wieder anschließen und erneut verbinden.
- Auf dem StereoVisor in Vollbild bei nativer Auflösung Zeilenmodus, Half-SBS und Half-TB prüfen. Auf stabilen Tiefeneindruck und korrekte Augenzuordnung achten.
- Modell, Treiberversion, Windows-Version und Auffälligkeiten dokumentieren. Eine individuelle Tastenbelegung und Zertifizierung sind nicht Teil dieses Stands.
