TMDB Stremio Metadata Addon

Community-Stremio-Addon für Film- und Serienmetadaten von TMDB in deutscher Sprache. Es stellt Kataloge und Metadaten bereit, keine Videostreams.

Funktionen
- Beliebte Filme und Serien
- Top-bewertete Filme und Serien
- Suchfunktion für Film- und Serienkataloge
- Deutsche Beschreibungen, Poster und Hintergrundbilder
- Genres, Erscheinungsjahr, Besetzung und Regie
- TMDB-Detailseiten-Verlinkung

Lokaler Start
1. Node.js 20 oder neuer installieren.
2. npm install
3. .env.example in .env kopieren und TMDB_READ_ACCESS_TOKEN eintragen.
4. npm start
5. In Stremio http://localhost:7000/manifest.json installieren.

Render-Deployment
- Runtime: Node.js
- Build: npm install
- Start: npm start
- Erforderliche geheime Variable: TMDB_READ_ACCESS_TOKEN

Lege den Token ausschließlich als geheime Environment Variable im Render-Dashboard fest. Niemals einen echten Token in GitHub committen.

Nach dem Deployment ist das Manifest unter https://DEINE-ADDON-URL/manifest.json erreichbar. Die SDK stellt außerdem eine Addon-Landingpage mit Installationsschaltfläche bereit.

Dieses Community-Addon ist nicht offiziell mit TMDB oder Stremio verbunden. TMDB-Metadaten und Bildpfade unterliegen den Bedingungen von TMDB.
