# Adyen handelsproef

Open [index.html](index.html) rechtstreeks in je browser. De pagina werkt lokaal, zonder account of broker. Er worden geen orders geplaatst of signalen naar andere systemen verstuurd. De vaste positie blijft buiten het model.

## Een beursdag naspelen

Open **Beursdag naspelen** en kies een dag. De standaardinstap is de opening van die dag. Bij **Eigen rekenprijs** neemt het model aan dat je de aandelen voor de opening al had. Met de schuif ga je vanaf 09.00 uur per vijf minuten vooruit. De laatste stap is de aparte slotveiling. De knop **New York** springt naar het begin van de Amerikaanse sessie en is uitgeschakeld op Amerikaanse beursfeestdagen.

De drie varianten gebruiken dezelfde aankoop. Zolang een variant geen verkoop heeft, zie je het open resultaat na geschatte kosten. Na verkoop zie je de gesimuleerde opbrengst na kosten, het tijdvak en de terugkoopgrens voor de volgende dag. De meerdaagse historische proef verwerkt de terugkoop.

## Zelf controleren

1. Kies 100 aandelen, een doel van 1% en 1% terugval. De rekenprijs bovenaan is het laatste slot. Je kunt je eigen aankoopprijs invullen. De historische proef gebruikt deze alleen bij **Limiet op rekenprijs**.
2. Vergelijk bij **Historische proef** de laatste vijf minuten, het venster vanaf de opening in New York en de slotveiling. Bekijk het totaal inclusief de nog open positie. Open de transacties om de afzonderlijke rondes te controleren. De driejaarsproef gebruikt alleen dagdata.
3. Pas de kosten aan je broker aan. De bedragen zijn indicatief. Het model neemt volledige uitvoering bij een koersaanraking aan en rekent met onafgeronde doelen. In werkelijkheid kunnen orderstappen, bied-laatverschillen en beschikbare aantallen de uitkomst veranderen.
4. Met Node 22 of hoger voert `node --test test.cjs` de lokale tests uit. De berekening staat in [model.js](model.js), de weergave in [app.js](app.js) en [style.css](style.css).

## Koersen

GitHub Pages en de lokale versie gebruiken dezelfde [koersmomentopname](quotes.js) uit de repository. De pagina toont de peildatum. Er zijn drie jaar dagkoersen en maximaal 60 recente volledige sessies van vijf minuten. Voer na het slot vanaf 18.00 uur in deze map `node update.mjs` uit om de lokale momentopname te vervangen. Hiervoor zijn internet, curl en toegang tot de openbare koersbron nodig. Controleer de nieuwe peildatum en draai de tests voor je quotes.js commit en pusht. Pas na de volgende publicatie staan de nieuwe gegevens op de site. Na een fout blijft het vorige bestand beschikbaar. Het vijfminutenvenster schuift mee. Bewaar een kopie van quotes.js om dezelfde test te kunnen herhalen.

[Yahoo Finance ADYEN.AS](https://finance.yahoo.com/quote/ADYEN.AS/history/) levert dag- en vijfminutenkoersen. Alleen volledige dagen met 102 intervallen tellen mee voor de intradayproef. Ontbrekende of verkorte dagen worden daarin overgeslagen. De klok volgt Europe/Amsterdam en America/New_York. De lijst Amerikaanse sluitingsdagen in [update.mjs](update.mjs) bestrijkt 8 september 2026 t/m 31 december 2027. Controleer [NYSE](https://www.nyse.com/trade/hours-calendars) en [Euronext](https://www.euronext.com/en/trading/trading-hours-holidays) bij wijzigingen. Het model kent geen live koersen, automatische updates of uitvoeringsrechten.
