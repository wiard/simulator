# Aandelensimulator voor de AEX en Nasdaq

Open [index.html](index.html) rechtstreeks in je browser. De pagina werkt lokaal, zonder account of broker. Er worden geen orders geplaatst of signalen naar andere systemen verstuurd. De vaste positie blijft buiten het model.

## Kies een aandeel

De keuzelijst bevat de 30 aandelen van de [AEX per 21 december 2026](https://www.euronext.com/en/about/media/euronext-press-releases/euronext-announces-december-2026-quarterly-review-results-aexr) en Apple, Microsoft, NVIDIA en de aandelenklassen A en C van Alphabet (Google). De pagina laadt uitsluitend de gekozen koersreeks. Je kunt op de website rechtstreeks een aandeel openen met `?aandeel=ASML.AS` of `?aandeel=NVDA`. De standaardkeuze is Adyen.

Bij wisselen blijft het aantal aandelen staan en wordt de rekenprijs het laatste slot van het gekozen fonds. De verkoopprijs wordt leeggemaakt. De simulatie rekent in EUR voor de AEX en USD voor Nasdaq. De vaste kosten gelden in diezelfde valuta. Het model bevat geen valutaomrekening, dividend of belasting. [WDP](https://wdp.eu/en/investors/shareholder-information/share/) heeft een gezamenlijk orderboek met Brussel als referentiemarkt.

## Een beursdag naspelen

Open **Beursdag naspelen** en kies een dag. De standaardinstap is de opening van die dag. Bij **Eigen rekenprijs** neemt het model aan dat je de aandelen voor de opening al had. Met de schuif ga je per vijf minuten vooruit vanaf de lokale opening. De reguliere Euronext-sessie loopt van 09.00 tot 17.30 uur en de Nasdaq-sessie van 09.30 tot 16.00 uur New Yorkse tijd. De laatste stap is de aparte slotveiling. Bij de AEX springt **New York** naar het begin van de Amerikaanse sessie en is uitgeschakeld op Amerikaanse beursfeestdagen.

De drie varianten gebruiken dezelfde aankoop. Zolang een variant geen verkoop heeft, zie je het open resultaat na geschatte kosten. Na verkoop zie je de gesimuleerde opbrengst na kosten, het tijdvak en de terugkoopgrens voor de volgende dag. De meerdaagse historische proef verwerkt de terugkoop.

## Zelf controleren

1. Kies 100 aandelen, een doel van 1% en 1% terugval. De rekenprijs bovenaan is het laatste slot. Je kunt je eigen aankoopprijs invullen. De historische proef gebruikt deze alleen bij **Limiet op rekenprijs**.
2. Vergelijk bij **Historische proef** de laatste vijf minuten, het venster vanaf de opening in New York en de slotveiling. Bekijk het totaal inclusief de nog open positie. Open de transacties om de afzonderlijke rondes te controleren. De driejaarsproef gebruikt alleen dagdata.
3. Pas de kosten aan je broker aan. De bedragen zijn indicatief. Het model neemt volledige uitvoering bij een koersaanraking aan en rekent met onafgeronde doelen. In werkelijkheid kunnen orderstappen, bied-laatverschillen en beschikbare aantallen de uitkomst veranderen.
4. Met Node 22 of hoger voert `node --test test.cjs` de lokale tests uit. De berekening staat in [model.js](model.js), de weergave in [app.js](app.js) en [style.css](style.css).

## Koersen

De site gebruikt historische momentopnamen uit [prices](prices). Elke notering heeft maximaal drie jaar dagkoersen en maximaal 60 recente sessies met vijfminutenkoersen. CVC en Magnum hebben een kortere historie. De peildatum staat boven het aandeel. Er is geen live feed of automatische update.

Met Node 22 of hoger en curl kun je na afloop van beide beurssessies de openbare Yahoo Finance-koersen vernieuwen. Gebruik `node update.mjs` voor alle noteringen of bijvoorbeeld `node update.mjs ADYEN.AS NVDA` voor een selectie. Controleer de nieuwe peildata, voer `node --test test.cjs` uit en controleer de wijzigingen voor publicatie. Pas na een push en succesvolle GitHub Pages-deployment zijn de nieuwe koersen online.

[markets.js](markets.js) bevat de fondsenlijst en de beurstijden. De Amerikaanse feestdagen in [update.mjs](update.mjs) bestrijken 8 september 2026 t/m 31 december 2027. Controleer de [Nasdaq-kalender](https://www.nasdaq.com/market-activity/stock-market-holiday-schedule) en [Euronext](https://www.euronext.com/en/trading/trading-hours-holidays) bij wijzigingen. De tijdzoneberekening houdt rekening met verschillen in zomer- en wintertijd.

Verkorte en onvolledige sessies zonder volledige tijdas staan alleen in de daggegevens. Een leeg koersinterval of een koers meer dan een halve cent buiten het dagbereik telt als ontbrekend. De grafiek toont een gat en het model kan daar geen order uitvoeren. De statistiek vanaf de Amerikaanse opening gebruikt alleen volledige vensters. De historische proef telt de overige bruikbare intervallen wel mee.
