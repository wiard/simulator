# Denkmachine

[Overzicht](index.html) opent bij het eerste bezoek met een bewerkbaar rekenvoorbeeld. De navigatie leidt naar [Aandelen](aandelen/index.html) en [Turbo’s](turbos/index.html). Links naar de oude homepage met een ticker of simulatoronderdeel openen de aandelensimulator. De bijdragen en actiekaarten openen de verdiepingsschermen.

## Voorstellen in de demo

Aandelen en Turbo’s openen met een voorstel of **Wachten**. Onder **Aanpassen** kun je de inleg per aandelenpositie (standaard 10% van het demovermogen) en de risicogrens per turbo (2%) instellen. Bij aandelen geldt geen stop-loss. Het risico omvat de hele aankoop en de aankoopkosten.

De drie pagina’s delen het rekenvoorbeeld in de lokale browseropslag. **Kopen** of **Verkopen** verwerkt alleen een demobesluit. **Nee** houdt de uitkomst apart bij. Een keuze kan tien seconden worden teruggedraaid. Open **Historie** om beslissingen terug te zien. Na de eerste keuze telt de prestatiemeter uitsluitend afgeronde overgenomen aankopen. Tot die tijd toont de meter de fictieve voorbeeldhistorie. Eigen bedragen blijven gescheiden.

De selectie gebruikt de dag- en vijfminutengegevens in `prices/`. De eerste twee derde van de recente sessies dienen om een venster, koersdoel en terugval te kiezen. De overige sessies zijn de toets. Uitkomsten worden bij bezoek bijgewerkt zodra nieuwe koersgegevens beschikbaar zijn. Een turbo vereist een geldige productwaarneming, een open beurs en groen licht. De site verzint geen productgegevens. GitHub Pages bundelt de bestandsnamen van `data/turbos-*.json` via `node scripts/turbobestanden.cjs`. Elke bron bevat een lijst met producten volgens `Voorstel.product`.

Test lokaal met `node --test voorstel.test.cjs voorstel.test.mjs` en met Playwright Core en Chrome via `node --test voorstel-ui.test.mjs`. De browsertest gebruikt een tijdelijke server en eigen testkoersen. Voor beeldvergelijking gebruik je `node scripts/voorstellen.cjs voor /tmp/beelden /pad/naar/origineel` en daarna `node scripts/voorstellen.cjs na /tmp/beelden`.

## Bedragen en proefbesluiten

- Kies linksboven tussen het rekenvoorbeeld en een lege eigen portefeuille. Pas de cumulatieve bedragen per onderdeel aan met **Bedragen bewerken**. De laatste keuze, bedragen, maximaal 100 standen en maximaal 100 proefbesluiten per portefeuille staan in de lokale browseropslag. Zonder opslag blijven wijzigingen alleen op de geopende pagina. Publicatie en het lokale voorbeeld hebben elk hun eigen opslag.
- De geldpot toont het saldo ten opzichte van een instelbaar doel. Startkapitaal en stortingen verhogen het vermogen. Alleen gerealiseerde winst min gerealiseerd verlies plus open resultaat min kosten telt mee als nettoresultaat. Voer brutoresultaten in en tel kosten één keer. Het percentage is nettoresultaat gedeeld door alle inleg, zonder tijdweging. Opnames verminderen alleen het saldo. Negatieve rekeningsaldi zijn uitgesloten. Oude standen krijgen standaard nul opnames. Bij een doel van nul blijft de pot leeg tot je een doel instelt. Vanaf 100% blijft de pot vol en loopt het bedrag door.
- De actiekaarten gebruiken [de gedeelde voorstelregels](assets/voorstel.js). Via **Onderbouwing** kun je een proefbesluit vastleggen. **Historie** en **Prestaties** vergelijken de richting met het slot na twintig beschikbare beursdagen, zonder een order of een wijziging in je saldo. De terugblik is geen onafhankelijke toets. Bij een afwijkend of ontbrekend referentieslot volgt geen oordeel.
- Dit is een lokale simulatie met handmatige totalen. Er is geen koppeling met DEGIRO, crypto-exchanges of wallets. Er is geen automatische handel of actuele cryptodata. Het formulier vraagt nooit om sleutels of inloggegevens.

### Het nieuwe overzicht

- Het standaardvoorbeeld heeft een vaste einddatum van 20 december 2026. De 42 fictieve, na kosten afgeronde beslissingen geven € 2.420 netto. Met € 420 open resultaat komt € 10.000 uit op € 12.840. Het getoonde succespercentage is 28 gedeeld door 39, afgerond 72%. Drie neutrale uitkomsten tellen alleen mee bij het totaal. Een eerder opgeslagen rekenvoorbeeld blijft bewaard.
- Handmatig geregistreerde transacties werken de saldi niet bij. Bij demovoorstellen gebeurt dat wel. De groeigrafiek vergelijkt de opgeslagen saldi en geeft het effect van inleg en opnames apart weer. De maximale terugval gebruikt de cumulatieve nettoresultaten. De balken gebruiken de som van de absolute bijdragen als noemer, zodat verlies en winst elkaar bij de verdeling niet wegstrepen.
- **Cycli** laat je per geselecteerd aandeel een scenario invullen. Krimp bij economie, beurs, sector of bedrijf blokkeert een nieuwe proefkoop voor deze peildatum. Onbekende fasen laten de basisregels intact. De ranglijst verandert niet. De data bevatten geen volledige macro- of dividendhistorie. Alleen de demo toont gedateerde koopvoorbeelden. De beeldmerken van [CVC](https://www.cvc.com/media/olklyu52/vector.png) en [SBM Offshore](https://www.sbmoffshore.com/wp-content/uploads/2024/09/cropped-logo-192x192.png) staan lokaal in assets. Andere kandidaten krijgen hun ticker.
- Een handmatige turbotoets kan in hetzelfde tabblad maximaal 30 minuten tijdens beursuren zichtbaar blijven. De sessie bewaart alleen het aandeel, de productcode, richting, kleur, stopafstand, hefboom en het tijdstip. De spread is een beperkte indicatie van verhandelbaarheid.
- **Crypto** biedt een houdscenario en een aparte Solana-handelsproef op opeenvolgende dagkoersen. Alleen in de demo kun je 16 fictieve koersen laden. De proef start met € 1.000, gebruikt maximaal één aankoop van € 250 tegelijk en rekent 0,25% per transactie. Een signaal wordt op het volgende ingevoerde slot uitgevoerd. De verliescontrole sluit op het waargenomen slot vanaf € 50 verlies inclusief sluitingskosten. De handmatige noodstop bevriest de proef. Deze regels zijn gekozen om de werking te testen. Er is geen achtergrondproces, automatische bijstorting of echte order.
- Draai met lokaal beschikbare Playwright Core en Chrome `node scripts/visual-check.cjs check /tmp/denkmachine-controle` voor de browsercontroles. De test start zelf een tijdelijke lokale server.

Start lokaal de webserver zoals hieronder uitgelegd en open [het overzicht](http://127.0.0.1:8765/). Controleer bijvoorbeeld dat een extra storting het vermogen verhoogt en de nettowinst gelijk laat.

## Kies een aandeel

[assets/universe.js](assets/universe.js) bepaalt de actieve namen en hun volgorde. Adyen, ING, CVC Capital Partners en HAL Trust zijn de vier keuzes voor aandelen en turbo’s. De overige historische noteringen blijven bewaard. Bij wisselen blijft het aantal staan en wordt de rekenprijs het laatste slot. Alle bedragen zijn in euro’s.

HAL.AS volgt [HAL Holding N.V. op Euronext Amsterdam](https://live.euronext.com/en/product/equities/CWN3916K1077-XAMS). De selectie gebruikt de gevraagde naam HAL Trust. Voor de jaren 2025 en 2024 gebruikt de import de oude rapportagesleutel BMG455841020 en de kasstromen op [pagina 98 van het jaarverslag](https://www.halholding.com/xmlpages/tan/files?p_file_id=897#page=98). Ontbrekende vijfminutenkoersen worden overgeslagen.

Onder Crypto staat Solana. De sleutel `SOL-EUR` hoort bij de [VanEck Solana ETN](https://www.vaneck.com/se/en/library/fact-sheets/vsol-fact-sheet.pdf/#page=2) in Parijs, ISIN DE000A3GSUD3, Yahoo Finance-ticker `VSOL.PA`. Ieder bedrag in de grafiek is per ETN. Alleen beschikbare slotprijzen worden bewaard. De kolommen voor opening, hoog en laag blijven leeg. De fictieve proef en eerder opgeslagen bitcoinproeven hebben gescheiden opslag.

## Lange termijn## Lange termijn

Open [de grafieken](http://127.0.0.1:8765/aandelen/#lange-termijn) via de lokale webserver. De vijf grafieken volgen de volgorde in `assets/universe.js`. De cryptopagina gebruikt dezelfde Solana-grafiek. Je periodekeuze wordt per ticker in deze browser bewaard. De grafiek reageert op de muis, aanraking en de pijltjestoetsen.

De grafiek leest de OHLC-dagreeks uit `prices/<ticker>.js`, net als de simulator. Een optioneel archief voegt alleen oudere beursdagen toe. Bij Adyen tellen latere dagsloten uit `data/adyen.json` mee. Het koersrendement per aandeel loopt van het eerste beschikbare slot op of na de kalendergrens tot het laatste slot, in de noteringsvaluta, zonder dividend en kosten. Een week speling aan het begin vangt weekenden en feestdagen op. Bij een te korte reeks blijft het gekozen venster leeg. Max gebruikt de volledige beschikbare historie.

SMA50 en SMA200 gebruiken respectievelijk 50 en 200 dagkoersen, ook van vóór het venster. Drie jaar toont weeksloten en vijf jaar en Max tonen maandsloten, steeds met het werkelijke begin- en eindpunt. De gemiddelden starten zodra er voldoende dagkoersen zijn. De logaritmische schaal is beschikbaar vanaf drie jaar historie bij de lange vensters.

### Eenmalig oudere koersen toevoegen

Gebruik alleen lokale bestanden waarvoor het beoogde gebruik is toegestaan. [Yahoo Finance](https://in.help.yahoo.com/kb/SLN2310.html) beperkt herdistributie. De import maakt geen netwerkverbinding en wordt nooit automatisch uitgevoerd. Bewaar de bronbestanden buiten deze repository. Het invoerformaat is gelijk aan de dagbestanden in `QUOTE_DIR` van `update.mjs`, bijvoorbeeld `ADYEN.AS-1d.json` met `chart.result[0]`, `meta`, `timestamp` en `indicators.quote[0]`.

```sh
node scripts/backfill-ohlc /pad/naar/dagbestanden ADYEN.AS
node --test chart.test.cjs
```

Laat de ticker weg om alle noteringen uit de map in één keer te verwerken. Dan moet voor elke notering een bestand aanwezig zijn. Het script valideert de hele selectie, inclusief het overlappende slot en de aansluiting op de recente reeks. Het schrijft alleen archieven met extra historie naar `data/<ticker>-ohlc.json` en registreert die in `data/ohlc-index.json`. Een archief bevat `symbol`, `currency`, `source` en een oplopende lijst `days` met velden `d, o, h, l, c`. Controleer de bestanden en de publicatierechten voordat je de gegevens toevoegt aan Git. De lokale HTTP-server is nodig om deze JSON te laden.

## Een beursdag naspelen

Open **Beursdag naspelen** en kies een dag. De standaardinstap is de opening van die dag. Bij **Eigen rekenprijs** neemt het model aan dat je de aandelen voor de opening al had. Met de schuif ga je per vijf minuten vooruit vanaf de lokale opening. De reguliere Euronext-sessie loopt van 09.00 tot 17.30 uur en de Nasdaq-sessie van 09.30 tot 16.00 uur New Yorkse tijd. De laatste stap is de aparte slotveiling. Bij de AEX springt **New York** naar het begin van de Amerikaanse sessie en is uitgeschakeld op Amerikaanse beursfeestdagen.

De drie varianten gebruiken dezelfde aankoop. Zolang een variant geen verkoop heeft, zie je het open resultaat na geschatte kosten. Na verkoop zie je de gesimuleerde opbrengst na kosten, het tijdvak en de terugkoopgrens voor de volgende dag. De meerdaagse historische proef verwerkt de terugkoop.

## Zelf controleren

1. Kies 100 aandelen, een doel van 1% en 1% terugval. De rekenprijs bovenaan is het laatste slot. Je kunt je eigen aankoopprijs invullen. De historische proef gebruikt deze alleen bij **Limiet op rekenprijs**.
2. Vergelijk bij **Historische proef** de laatste vijf minuten, het venster vanaf de opening in New York en de slotveiling. Bekijk het totaal inclusief de nog open positie. Open de transacties om de afzonderlijke rondes te controleren. De driejaarsproef gebruikt alleen dagdata.
3. Pas de kosten aan je broker aan. De bedragen zijn indicatief. Het model neemt volledige uitvoering bij een koersaanraking aan en rekent met onafgeronde doelen. In werkelijkheid kunnen orderstappen, bied-laatverschillen en beschikbare aantallen de uitkomst veranderen.
4. Met Node 22 of hoger voert `node --test test.cjs` de lokale tests uit. De berekening staat in [model.js](model.js), de weergave in [app.js](app.js) en [style.css](style.css).

## Koersen

De site gebruikt historische momentopnamen uit [prices](prices). Elk aandeel heeft maximaal drie jaar dagkoersen en maximaal 60 recente sessies met vijfminutenkoersen. CVC heeft een kortere historie. De peildatum staat boven het aandeel. Er is geen live feed. Alleen voor Adyen is een optionele automatische update beschikbaar.

Met Node 22 of hoger en curl kun je na afloop van beide beurssessies de openbare Yahoo Finance-koersen vernieuwen. Gebruik `node update.mjs` voor alle noteringen of bijvoorbeeld `node update.mjs ADYEN.AS INGA.AS` voor een selectie. Controleer de nieuwe peildata, voer `node --test test.cjs` uit en controleer de wijzigingen voor publicatie. Pas na een push en succesvolle GitHub Pages-deployment zijn de nieuwe koersen online.

[markets.js](markets.js) koppelt de aandelenlijst aan de beurstijden. De Amerikaanse feestdagen in [update.mjs](update.mjs) bestrijken 8 september 2026 t/m 31 december 2027. Controleer de [Nasdaq-kalender](https://www.nasdaq.com/market-activity/stock-market-holiday-schedule) en [Euronext](https://www.euronext.com/en/trading/trading-hours-holidays) bij wijzigingen. De tijdzoneberekening houdt rekening met verschillen in zomer- en wintertijd.

Verkorte en onvolledige sessies zonder volledige tijdas staan alleen in de daggegevens. Een leeg koersinterval of een koers meer dan een halve cent buiten het dagbereik telt als ontbrekend. De grafiek toont een gat en het model kan daar geen order uitvoeren. De statistiek vanaf de Amerikaanse opening gebruikt alleen volledige vensters. De historische proef telt de overige bruikbare intervallen wel mee.

## Gratis proef met Adyen

Open in Terminal de map van de simulator. Start de tests met Node 22 of hoger en bekijk [Overzicht](http://127.0.0.1:8765/), [Aandelen](http://127.0.0.1:8765/aandelen/) en [Turbo’s](http://127.0.0.1:8765/turbos/). Stop de lokale server met Ctrl+C.

```sh
cd /Users/wiardvasen/adyen-lab
node --test test.cjs turbos/turbo.test.cjs proef.test.mjs ranking.test.mjs chart.test.cjs resultaat/portfolio.test.cjs
python3 -m http.server 8765 --bind 127.0.0.1
```

- Open bij Adyen **Hoe is dit berekend?** voor de SMA’s, ATR en de twee instapregels. De eerste regel gebruikt het maximum van de twintig voorgaande daghoogtes, na een smalle band op de vorige beursdag. De tweede vergelijkt het slot en de SMA 50 van gisteren en vandaag. De ATR gebruikt het eerste gemiddelde van 14 true ranges en daarna de methode van Wilder.
- Wijzig je aankoopprijs of vul de werkelijke verkoopprijs in. De getoonde prijsgrens verandert mee. Het tijdstip van je eigen verkoop wordt niet vastgelegd. De prijsvergelijking bevestigt geen uitvoering of recht om die dag terug te kopen.
- Open **Strategieën vergelijken** op de aandelenpagina en klap de Adyen-proef open. De vier rijen testen uitsluitend het eerste instapmoment na een signaal. Elke rij begint bij de eerstvolgende opening. Daarna gelden de normale verkoopdoelen, kosten en terugkoopgrenzen. Verschillende eerste instapdagen geven verschillende looptijden. De vaste grens voor de dagelijkse toets blijft 1,5 × ATR.
- Op **Turbo’s** vul je eerst de echte productkenmerken in, inclusief de rente onder **Rente en orderkosten**. Vul bij **Turbo’s toetsen** het ISIN, de gelijktijdige koersen en de tijd van vandaag in Amsterdam in. Een tweede toets met hetzelfde ISIN vervangt de eerdere invoer. Tik op het bolletje voor uitleg of op de productcode om de simulator te vullen. De lijst bestaat alleen in het geheugen van de geopende pagina. De voorbeeldprijzen zijn theoretisch.
- De grenswaarden staan bovenin [turbo.js](turbos/turbo.js). De spread wordt gedeeld door de laatprijs en de financiering door de middenprijs. Rood geldt onder 1,5 ATR of boven 1,5% spread. Groen vereist een passende trend, minstens 3 ATR afstand, maximaal 0,5% spread en maximaal 1% kosten over 30 dagen. Oranje omvat de overige gevallen. Buiten handelsuren, bij oude of ontbrekende invoer of bij ontbrekende recente daggegevens blijft de toets grijs. De lijst sorteert binnen een kleur op aflopende stopafstand. Handmatige gegevens kunnen niet bij de uitgever worden geverifieerd.

### Gratis gegevens en grenzen

[quotes.mjs](quotes.mjs) leest de [vertraagde transacties van Euronext](https://marketdata.euronext.com/data-reporting-service/trades-file) met curl en unzip. Gebruik uitsluitend voor de kosteloze, niet-commerciële proef onder de daar vermelde voorwaarden. Bron en kennisgeving blijven bij de gegevens zichtbaar. Gebruik geen betaalmuur of commerciële distributie zonder eerst de rechten te regelen. Er wordt geen broker of uitgever van turbo’s uitgelezen.

`node quotes.mjs --manual` vernieuwt alleen [data/adyen.json](data/adyen.json) in de lokale map. Bij een fout blijft het oude bestand staan. De laatste vertraagde koers en volledige daggegevens staan samen in één bestand om verschillende versies te vermijden. Alleen transacties van NL0012969182 in het centrale orderboek van XAMS in euro tellen mee. De koers is minstens 15 minuten vertraagd. Het ophaalschema, GitHub Pages en browsercache kunnen extra vertraging geven. Bij meer dan 30 minuten vervalt de actuele prijstoets. De pagina controleert het bestand elke twee minuten zolang het tabblad zichtbaar is. Herlaad bij een nieuw dagslot.

De dagreeks vult de historische momentopname aan met afgeronde handelsdagen. De eerste en laatste transactie zijn benaderingen van opening en slot. Het bestand van de lopende dag overschrijft nooit de historische vijfminutenreeks. Controleer bij langdurige onderbrekingen of alle handelsdagen aanwezig zijn. De updater kan de vorige beursdag inhalen. Bij een langer gat is aanvulling uit een toegestane historische bron nodig. Controleer de [XAMS-kalender](https://www.euronext.com/en/trading/trading-hours-holidays) in signals.js vóór 2028.

### Zelf publiceren op GitHub Pages

De bestaande website blijft op denkmachine.com. De [workflow](.github/workflows/koersen.yml) is standaard inactief. Gebruik hem alleen op de openbare repository met standaard GitHub-runners. Geen betaalde API of VPS nodig.

1. Publiceer de lokale commits zelf met `git push origin main`. De bestaande branchpublicatie kan de nieuwe pagina’s met de meegeleverde momentopname al tonen.
2. Kies bij [Settings → Pages](https://github.com/wiard/simulator/settings/pages) onder **Source** voor **GitHub Actions**. Laat het domein en HTTPS ongewijzigd.
3. Maak bij [Settings → Secrets and variables → Actions → Variables](https://github.com/wiard/simulator/settings/variables/actions) de repositoryvariabele `ADYEN_GRATIS` met waarde `ja` aan.
4. Open [Actions → Denkmachine en GitHub Pages](https://github.com/wiard/simulator/actions/workflows/koersen.yml) en kies **Run workflow** op main. Controleer de groene publicatiestap, de bron en het tijdstip op beide pagina’s. De eerste uitvoering op GitHub moet bevestigen dat Euronext de runner bereikt en dat de workflow mag schrijven.
5. Alleen de geactiveerde workflow schrijft gewijzigde JSON naar een aparte branch `koersdata`. De publicatie combineert die gegevens met main. De workflow wijzigt main niet. Gebruik voor deze naam geen andere branch. Een mislukte download stopt de publicatie en laat de bestaande site staan.

De workflow vraagt tijdens de sessie vanaf 09.20 uur elke 15 minuten gegevens op en controleert het slot om 18.05 uur Amsterdamse tijd, op verkorte dagen rond 14.35 uur. Planning kan uitlopen of worden overgeslagen. In openbare repositories kan GitHub geplande taken na 60 dagen zonder activiteit uitschakelen.

**Uitzetten** kan via Actions → Denkmachine en GitHub Pages → … → Disable workflow. Verwijder ook de variabele om activering te blokkeren. De laatst gepubliceerde site blijft beschikbaar. Voor gewone publicatie vanaf main kies je bij Pages weer Deploy from a branch → main → / (root). Die versie gebruikt de meegeleverde momentopname.

## Selectie

De aandelenpagina sorteert de vier aandelen op score. Ook een aandeel onder de fundamentele grens blijft zichtbaar, maar komt niet in aanmerking voor een voorstel. Een klik op de naam vult de simulator en een klik op de punten opent de berekening en bronlinks.

[ranking.mjs](ranking.mjs) neemt de nieuwste datum die in de vier aandelenreeksen voorkomt. Per beurs gebruiken we het gelijkgewogen koersverloop van de overige geselecteerde aandelen als vergelijkingsgroep. Dit is geen officiële beursindex. De sectoren in [universe.json](data/universe.json) zijn brede groepen. Bij ontbrekende sectorgenoten wordt een bredere referentiegroep gebruikt. Voor de K/W-vergelijking gebruiken we de slotkoers van 252 sessies eerder met de voorgaande jaarwinst. Het is een benadering en geen historisch gepubliceerde K/W.

De fundamentele score gebruikt twee volledige boekjaren met maximaal 490 dagen tussen het einde van het laatste boekjaar en de koersdatum. We gebruiken de verhouding tussen eigen vermogen en activa voor de balans en het bedrijfsresultaat tegenover de gemiddelde activa voor de kapitaalefficiëntie. Bij financiële instellingen gebruiken we nettomarge, rendement en groei van het eigen vermogen. Deze maatstaven vervangen geen controle van de wettelijke kapitaaleisen. Sterke winstgroei kan eenmalig zijn. Het model vergelijkt geen verwachtingen of kwartaalcijfers en is niet gevalideerd als rendementvoorspeller.

De bedragen in [financials.json](data/financials.json) staan in miljoenen van de noteringsvaluta, behalve de winst per aandeel. Bronnen zijn [aandelenpagina.nl](https://aandelenpagina.nl/bronnen), [filings.xbrl.org (XBRL International)](https://filings.xbrl.org/) en [SEC EDGAR](https://www.sec.gov/edgar/search/). Voor enkele ontbrekende waarden staan aanvullende publicaties van de bedrijven in [fundamentals.mjs](fundamentals.mjs). Vrije kasstroom kan per bedrijf verschillen in definitie. Controleer deze aanvullingen bij een nieuw boekjaar.

- Met `node fundamentals.mjs` haal je de openbare jaarcijfers op. Gebruik dit pas als de slotreeksen zijn bijgewerkt en controleer de wijzigingen. Er is geen betaalde API gekoppeld.
- De geactiveerde workflow voert op werkdagen om 18.05 uur Amsterdamse tijd of bij een handmatige start `node update.mjs` uit. Daardoor worden alleen de actieve koersen en de selectie bijgewerkt. De intradaycontrole van Adyen blijft apart. De JSON voor de vijf noteringen en de selectiehistorie staan samen in `dagbestand.json` op de databranch. De standaardpublicatie vanaf main toont de vastgelegde momentopname.
- Controleer de selectie met `node --test universe-ui.test.cjs` met lokaal beschikbare Playwright Core en Chrome.
- De eerste lijst per peildatum blijft bewaard in [selections.json](data/selections.json). We vullen geen fictieve selecties voor eerdere datums in. De informatie onder de ranglijst toont de koersverandering per aandeel over maximaal 250 latere sessies. Dit zijn ongewogen veranderingen in lokale valuta zonder dividend, transactiekosten of belasting.
- Test met `node --test test.cjs turbos/turbo.test.cjs proef.test.mjs ranking.test.mjs chart.test.cjs resultaat/portfolio.test.cjs` en open de aandelenpagina lokaal. Publiceer de bijgewerkte gegevensbestanden samen met de koersreeksen.
