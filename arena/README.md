# Arena 2D — kooperacja dla dwóch graczy

Strzelanka 2D w neonowej oprawie. Dwóch graczy razem przeciw falom przeciwników.
Połączenie peer-to-peer (WebRTC przez PeerJS) — bez własnego serwera.

Gra na żywo: https://restian5.github.io/arena/

## Jak gracie

1. Jeden klika **Załóż grę** i dostaje 5-znakowy kod
2. Drugi wchodzi na ten sam link, klika **Dołącz do kolegi** i wpisuje kod
3. Obaj musicie mieć stronę otwartą w tym samym czasie

## Sterowanie

| Akcja | Klawisz |
|---|---|
| Ruch | WSAD lub strzałki |
| Celowanie | mysz |
| Strzał | lewy przycisk myszy lub spacja |
| Unik | Shift — krótka nietykalność, 1,6 s odnowienia |
| Podniesienie kolegi | E — przytrzymaj blisko powalonego |
| Restart po przegranej | R (wciska host) |

Tryb **Dwóch na jednej klawiaturze** do testu bez sieci: gracz 2 chodzi strzałkami,
celuje w kierunku ruchu, strzela Enterem, unik `/`, podnoszenie prawym Shiftem.

## Mechaniki

**Powalenie zamiast śmierci.** Przy zerowym życiu leżysz 22 sekundy i możesz zostać
podniesiony — kolega podchodzi i trzyma E przez 2,6 s, wstajesz z 55 HP.
Koniec gry dopiero gdy obaj leżycie naraz albo komuś skończy się czas.

**Bronie.** Pistolet ma nieskończoną amunicję, reszta wypada z przeciwników:

| Broń | Obrażenia | Cecha |
|---|---|---|
| Pistolet | 26 | zawsze dostępny |
| Shotgun | 19 × 8 | szeroki rozrzut, 28 strzałów |
| SMG | 12 | bardzo szybki ogień, 160 strzałów |
| Railgun | 150 | przebija wrogów na wylot, 14 strzałów |

**Przeciwnicy.** Goniec (czerwony trójkąt), tank (pomarańczowy sześciokąt, dużo HP),
strzelec (fioletowy — trzyma dystans i strzela), rozpadacz (turkusowy — po śmierci
rozpada się na trzy szybkie miniony). Co piąta fala to **boss**: szarżuje i wypuszcza
salwy pocisków we wszystkie strony, a po śmierci zostawia railgun i apteczkę.

**Mnożnik.** Zabójstwa w odstępie do 3,2 s budują serię — co pięć zabić mnożnik rośnie,
maksymalnie ×5. Powalenie kasuje serię.

**Między falami** obaj żywi gracze odzyskują 25 HP.

## Uwagi techniczne

- Host liczy całą symulację i wysyła stan 30 razy na sekundę; gość wysyła tylko swoje wejście.
- Efekty (wybuchy, trzęsienie ekranu, liczby obrażeń) nie są przesyłane jako stan — host
  wysyła zdarzenia, a gość odtwarza cząsteczki u siebie. Dzięki temu pakiet zostaje mały.
- Pośrednikiem przy nawiązaniu połączenia jest publiczny broker PeerJS. Sam ruch gry
  idzie bezpośrednio między wami.
- Wymagany HTTPS — GitHub Pages to zapewnia. Plik otwarty z dysku (`file://`) działa
  tylko w trybie lokalnym.
