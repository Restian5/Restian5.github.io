# Dwa Zamki

Bitwa 1v1 i 2v2 w przeglądarce, mocno w stronę tower defense.
Jedna długa kręta trasa między dwoma zamkami, dwadzieścia pól pod wieże.
Kupujesz jednostki — same ruszają drogą na drugą stronę i zderzają się
z wojskiem przeciwnika gdzieś po drodze. Wygrywa ten, kto rozwali zamek.

Gra na żywo: https://restian5.github.io/zamki/

Zasady, grafika i kod własne.

## Tryby

- **1v1** — host zakłada grę, drugi gracz wpisuje kod
- **2v2** — czterech graczy; gracze 1 i 3 po lewej, 2 i 4 po prawej, wspólny zamek
- **Sam przeciw komputerowi**

## Sterowanie

| Akcja | Klawisz |
|---|---|
| Kupno jednostki | 1–5 |
| Wybór wieży | Q W E R, potem klik w pole |
| Ulepszenie wieży | klik w swoją wieżę |
| Sprzedaż wieży | Shift lub prawy przycisk na wieży |
| Drzewka ulepszeń | T |

## Mapa

Trasa wije się przez całą planszę czterema zakolami. Wzdłuż niej leży
**dwadzieścia pól pod wieże, po dziesięć na stronę**, rozstawionych po obu
bokach drogi tak, by żadne nie leżało na samym szlaku. Jednostki nie atakują
wież — muszą przejść pod ostrzałem, więc liczy się, gdzie postawisz i co ulepszysz.

## Jednostki

Wszystkie dostępne od pierwszej sekundy, bez odblokowywania.

| Jednostka | Koszt | Rola |
|---|---|---|
| Piechur | 45 | tani wypełniacz |
| Łucznik | 70 | strzela z dystansu, mocniejszy przeciw taranom |
| Włócznik | 85 | bije jeźdźców i tarany z premią |
| Jeździec | 130 | szybki, rozjeżdża łuczników |
| Taran | 240 | wolny, gruby, niszczy zamek, ostrzał wież robi mu połowę obrażeń |

## Wieże

Też wszystkie od startu.

| Wieża | Koszt | Cecha |
|---|---|---|
| Łucznia | 90 | tania, szybkostrzelna |
| Balista | 170 | wolna, mocne pojedyncze trafienie |
| Ogień | 210 | obrażenia obszarowe |
| Mróz | 150 | spowalnia o 45% |

Trzy poziomy ulepszeń, czwarty do odblokowania w drzewku wież.

## Drzewka ulepszeń (klawisz T)

Trzy niezależne drzewka — **Wojsko, Wieże, Zamek** — każde po **siedem poziomów**.
Na każdym poziomie wybierasz **jedno z trzech** ulepszeń, reszta przepada bezpowrotnie,
więc jedna partia nigdy nie wygląda jak druga.

Koszty poziomów: 180, 320, 480, 680, 920, 1200, 1600.

- **Wojsko** — obrażenia, życie i prędkość jednostek, premie dla konkretnych typów,
  tańszy werbunek, regeneracja w marszu, szarża, burzyciele, odporność na spowolnienie.
- **Wieże** — obrażenia, zasięg i szybkostrzelność, wzmocnienia pojedynczych typów,
  mocniejszy mróz, przebijanie pancerza taranu, salwy, odłamki, czwarty poziom wież.
- **Zamek** — dochód, życie zamku, odbudowa, premia do złota za zabicia,
  wieżyczki zamkowe ostrzeliwujące wrogów.

Każdy gracz rozwija własne drzewka, więc w 2v2 możecie podzielić się rolami.

## Ekonomia

Start 170 złota, bazowy dochód 6/s — celowo wolno. Dochód podbija się wyłącznie
w drzewku zamku. Za zabicie jednostki przeciwnika drużyna dostaje około 22% jej kosztu,
a gałąź „Łupy" to podnosi. Zamek ma 4000 życia na start i rośnie z ulepszeniami.
Partia przeciw komputerowi trwa w okolicach 7 minut.

## Uwagi techniczne

- Host liczy symulację i rozsyła stan 20 razy na sekundę; pozostali wysyłają tylko
  rozkazy zakupu. Wybory z drzewek lecą w stanie, a statystyki każdy przelicza u siebie.
- Trasa to wygładzona krzywa Catmulla-Roma; jednostki chodzą po niej liczonym dystansem,
  a pozycja na ekranie wynika z miejsca na trasie i odsunięcia w bok.
- Wymagany HTTPS.
