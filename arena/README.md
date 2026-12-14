# Arena 2D — kooperacja dla dwóch graczy

Strzelanka 2D, dwóch graczy razem przeciw falom przeciwników.
Połączenie peer-to-peer (WebRTC przez PeerJS) — bez własnego serwera.

## Jak wrzucić na GitHub Pages

1. Wejdź na https://github.com/Restian5/Restian5.github.io
2. **Add file → Create new file**
3. W polu nazwy wpisz: `arena/index.html`
   (ukośnik automatycznie utworzy folder `arena`)
4. Wklej całą zawartość pliku `index.html`
5. **Commit changes**

Po 1–2 minutach gra będzie pod adresem:

    https://restian5.github.io/arena/

Ten sam link wysyłasz koledze.

## Jak gracie

- Ty: **Załóż grę** → dostajesz 5-znakowy kod → wysyłasz go koledze
- Kolega: ten sam link → **Dołącz do kolegi** → wpisuje kod
- Obaj musicie mieć stronę otwartą w tym samym czasie

## Sterowanie

| | |
|---|---|
| Ruch | WSAD lub strzałki |
| Celowanie | mysz |
| Strzał | lewy przycisk myszy lub spacja |
| Restart po przegranej | R (wciska host) |

Tryb **Dwóch na jednej klawiaturze** służy do szybkiego testu bez sieci:
gracz 2 chodzi strzałkami, celuje w kierunku ruchu, strzela Enterem.

## Zasady

- Wspólny wynik, wspólne fale
- Po śmierci odradzasz się po 6 s przy koledze
- Gdy obaj leżycie jednocześnie — koniec gry
- Od 3. fali pojawiają się pomarańczowe „tanki” (więcej HP, wolniejsze, 50 pkt)

## Uwagi techniczne

- Host liczy całą symulację i wysyła stan 30 razy na sekundę; gość wysyła tylko swoje wejście.
- Pośrednik do nawiązania połączenia to publiczny broker PeerJS (`0.peerjs.com`). Sam ruch gry idzie bezpośrednio między wami.
- Musi być HTTPS — GitHub Pages to zapewnia. Otwarcie pliku z dysku (`file://`) działa tylko w trybie lokalnym.
