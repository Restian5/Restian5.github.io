# Tank Brigade

Gra czołgowa na dwóch graczy — 35 etapów, obrona bazy, cztery typy wrogich czołgów,
sześć bonusów. Co-op online przez WebRTC (PeerJS), bez własnego serwera.

Gra na żywo: https://restian5.github.io/tank/

Plansze, grafika i kod są własnego projektu. Gra odwzorowuje mechanikę gatunku,
nie zawiera plansz ani grafiki z żadnej istniejącej gry.

## Tryby

- **Załóż grę** — dostajesz 5-znakowy kod, kolega wpisuje go u siebie
- **Dołącz do kolegi** — wpisujesz kod hosta
- **Dwóch na jednej klawiaturze**
- **Sam**

## Sterowanie

| | Online / sam | Gracz I lokalnie | Gracz II lokalnie |
|---|---|---|---|
| Ruch | WSAD lub strzałki | WSAD | strzałki |
| Strzał | Spacja | Spacja | Enter |

Restart po przegranej: **R** (wciska host).

## Zasady

Bronicie bazy na dole planszy. Gra kończy się, gdy baza zostanie zniszczona
albo obu graczom skończą się życia. Każdy etap to 20 wrogich czołgów,
na planszy jest ich naraz 4 (od etapu 11 — pięć, od 26 — sześć).

## Teren

| Kafel | Zachowanie |
|---|---|
| Cegła | przestrzeliwalna od razu |
| Stal | tylko pociskiem z trzecią gwiazdką |
| Woda | zatrzymuje czołgi, pociski przelatują |
| Krzaki | zasłaniają czołgi, nie blokują |
| Lód | czołg ślizga się po puszczeniu klawisza |

## Wrogowie

| Typ | Cecha | Punkty |
|---|---|---|
| Lekki | podstawowy | 100 |
| Szybki | dwa razy szybszy | 200 |
| Działo | bardzo szybkie pociski | 300 |
| Ciężki | cztery trafienia, zmienia kolor | 400 |

Co czwarty, jedenasty i osiemnasty czołg w etapie miga — zestrzelony zostawia bonus.

## Bonusy

| Bonus | Działanie |
|---|---|
| Hełm | 10 s nietykalności |
| Stop | zamraża wszystkich wrogów na 9 s |
| Łopata | mur wokół bazy zamienia się w stal na 16 s |
| Gwiazdka | ulepszenie czołgu (max 3) |
| Granat | niszczy wszystkie czołgi na planszy |
| Czołg | dodatkowe życie |

Ulepszenia: 1 gwiazdka — szybszy pocisk, 2 — dwa pociski naraz, 3 — przestrzeliwanie stali.

## Uwagi techniczne

- Host liczy symulację i wysyła stan 30 razy na sekundę; gość wysyła samo wejście.
- Zmiany terenu idą jako lista różnic, a pełna siatka kafli co dwie sekundy
  i na starcie etapu — dzięki temu pakiet zostaje mały mimo 676 kafli.
- Wymagany HTTPS. Plik z dysku (`file://`) działa tylko lokalnie i solo.
