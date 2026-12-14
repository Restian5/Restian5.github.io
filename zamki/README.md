# Dwa Zamki

Bitwa 1v1 i 2v2 w przeglądarce. Mapa podzielona na pół, dwie alejki, zamek na każdym końcu.
Kupujesz jednostki — same maszerują na drugą stronę i biją się z wojskiem przeciwnika.
Na swojej połowie stawiasz wieże. Wygrywa ten, kto pierwszy rozwali zamek.

Gra na żywo: https://restian5.github.io/zamki/

Zasady, grafika i kod własne.

## Tryby

- **1v1** — host zakłada grę, drugi gracz wpisuje kod
- **2v2** — czterech graczy, host czeka aż zbierze się komplet; gracze 1 i 3 grają po lewej, 2 i 4 po prawej
- **Sam przeciw komputerowi**

Każdy gracz ma własne złoto, drużyna ma wspólny zamek.

## Sterowanie

| Akcja | Klawisz |
|---|---|
| Kupno jednostki | 1–5 |
| Jednostka do drugiej alejki | Shift + 1–5 |
| Zmiana aktywnej alejki | Tab |
| Wybór wieży | Q W E R, potem klik w pole |
| Ulepszenie wieży | klik w swoją wieżę |
| Sprzedaż wieży | Shift lub prawy przycisk na wieży |
| Ulepszenie dochodu | I |

## Jednostki

| Jednostka | Koszt | Rola |
|---|---|---|
| Piechur | 45 | tani wypełniacz |
| Łucznik | 70 | strzela z dystansu, mocniejszy przeciw taranom |
| Włócznik | 85 | bije jeźdźców i tarany z premią |
| Jeździec | 130 | szybki, rozjeżdża łuczników |
| Taran | 240 | wolny, gruby, niszczy zamek, ostrzał wież robi mu połowę obrażeń |

## Wieże

Cztery pola na stronę, dwa na alejkę. Jednostki nie atakują wież — muszą przejść pod ostrzałem.

| Wieża | Koszt | Cecha |
|---|---|---|
| Łucznia | 90 | tania, szybkostrzelna |
| Balista | 170 | wolna, mocne pojedyncze trafienie |
| Ogień | 210 | obrażenia obszarowe |
| Mróz | 150 | spowalnia o 45% |

Trzy poziomy ulepszeń — każdy podnosi obrażenia i trochę zasięg.

## Ekonomia

Start 200 złota, bazowy dochód 8/s. Ulepszenie dochodu daje +7/s, maksymalnie osiem razy.
Za zabicie jednostki przeciwnika drużyna dostaje około 35% jej kosztu.

## O balansie

Liczby są pierwszym podejściem, sprawdzonym symulacjami, nie realną grą:

- gracz, który nic nie robi, przegrywa z komputerem w okolicach 90 sekundy,
- sam spam jednostek przegrywa z przeciwnikiem, który stawia wieże,
- sama obrona wygrywa, ale wolno — koło 4 minuty.

Wszystkie wartości siedzą w tablicach `UNITS`, `TOWERS` i stałych na górze `game.js`,
więc stroi się je jedną linijką.

## Uwagi techniczne

- Host liczy symulację i rozsyła stan 20 razy na sekundę; pozostali wysyłają tylko rozkazy
  zakupu, nie strumień wejścia — dzięki temu 2v2 działa na jednym połączeniu do hosta.
- Broker PeerJS służy wyłącznie do skojarzenia graczy, sama gra idzie bezpośrednio.
- Wymagany HTTPS.
