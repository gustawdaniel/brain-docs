# 🔧 Rozmowy serwisowe: oczyszczanie i przekazanie

Każda sesja serwisowa na serwerze klienta jest prowadzona z agentem LLM, a jej zapis trafia do
LLM Archive operatora. Klient dostaje kopię tej rozmowy jako **jeden plik HTML**. Zanim plik
wyjdzie, skrypt `share-conversation` usuwa z niego sekrety i wszystko, co dotyczy innych klientów.

## Zasady sesji serwisowej

- Operator i agent zajmują się wyłącznie usługami systemowymi i telemetrią. Prywatnych
  wiadomości, notatek i dokumentów klienta **nie czytamy**.
- Gdy agent nie jest czegoś pewien, pyta, zamiast włączać usługę.
- Po sesji klient dostaje oczyszczony zapis rozmowy. Może sprawdzić każdą komendę, którą
  wykonano na jego maszynie.

## Eksport

```sh
infra/share-conversation/share-conversation.sh <link-albo-uuid> <odbiorca> [plik.html]
```

- `<link-albo-uuid>`: adres rozmowy w LLM Archive (`…/llm-archive/conversations/<uuid>`) albo sam UUID.
- `<odbiorca>`: klucz klienta z `infra/share-conversation/clients.yaml`.
- Plik domyślnie trafia do `~/Downloads/<odbiorca>-sesja-serwisowa-<data>.html`. Z `SHARE_COPY_TO=<host>`
  powstaje też kopia w `~/Downloads` na wskazanym hoście.

### Nazwa pliku i tytuł

Nazwa i tytuł mają brzmieć profesjonalnie: odbiorca, data, sesja serwisowa. Nigdy nie są kopią
pierwszego prompta, choć właśnie takie tytuły ma rozmowa w archiwum.

| | Wzór | Przykład |
|---|---|---|
| Plik | `<odbiorca>-sesja-serwisowa-<data>.html` | `jan-sesja-serwisowa-2026-11-19.html` |
| Tytuł | `Sesja serwisowa Brain OS — <imię> (<data>)` | `Sesja serwisowa Brain OS — Jan (2026-11-19)` |

- `<data>` to dzień rozpoczęcia rozmowy w czasie Europe/Warsaw, a `<imię>` to `name` z `clients.yaml`.
- `SHARE_TOPIC="journal i atuin"` dopisuje temat: `… (2026-11-19) — journal i atuin`
  oraz `…-2026-11-19-journal-i-atuin.html`.
- Druga sesja tego samego dnia dostaje `-2`, `-3`… Ponowny eksport tej samej rozmowy nadpisuje
  jej plik, bo UUID jest zapisany w pliku.

Gotowy HTML nie ładuje skryptów ani zasobów zewnętrznych, więc działa jako załącznik e-mail.
Komendy i ich wyniki są zwinięte pod 🛠️.

## Co jest maskowane

| Co | Jak |
|---|---|
| Sekrety operatora | dokładne wartości z `/etc/brain/secrets` hostów operatora i z lokalnego `zsh`. Źródła są w `secret_sources`, a wartości trzymane są tylko w katalogu tymczasowym, który po eksporcie jest nadpisywany (`shred`) i usuwany |
| Sekrety po wzorcu | klucze PEM, klucze API (`sk-…`, `AIza…`, `AKIA…` itd.), tokeny GitHub, ClickUp, Slack, HF, Tailscale i Stripe, JWT, `Bearer`, DSN-y, hasła w URL, `*_PASSWORD=`, OCID-y, długie ciągi hex, które nie są commitami. Każda złapana wartość jest potem maskowana w całym pliku |
| Inni klienci | ich nazwy, hosty i loginy (`clients.yaml` → `terms`) → `[inny klient]`, nazwa tailnetu → `[tailnet]` |
| Adresy IP | tailnet → `100.x.x.x`, publiczne → `x.x.x.x`. Wyjątek: publiczne IP odbiorcy |

## Autokontrola i przegląd ręczny

Na końcu gotowy plik jest skanowany jeszcze raz: znane sekrety, wzorce, nazwy innych klientów,
`<script>`, `<img>`, `src=`. Każde trafienie przerywa eksport z kodem `2` i plik wtedy nie powstaje.

Raport **„DO PRZEGLĄDU”** wymienia to, czego skrypt sam nie ukrywa. Trzeba to przejrzeć przed wysłaniem:

- prywatne ścieżki (`/Users/…`, `/home/…`),
- nazwy plików z sekretami (`.env`, `authorized_keys`, `id_ed25519`),
- adresy e-mail, w tym komentarze kluczy SSH z `authorized_keys` klienta.

Gdy któreś źródło sekretów jest niedostępne (np. host wyłączony), skrypt pisze
`niedostępne (pomijam; zostają wzorce)` i działa dalej. Sekrety z tego hosta są wtedy łapane
tylko wzorcami. Jeśli rozmowa dotyczyła tego hosta, powtórz eksport, gdy będzie włączony.

## Nowy klient

Dopisz go w `infra/share-conversation/clients.yaml`:

```yaml
clients:
  <klucz>:
    name: <imię>
    terms: ['<login>', '<host>(?:-\w+)?']   # regexy, dopasowanie całych słów, bez wielkości liter
    ips: [<publiczne IP jego serwera>]
```

Dopóki klient nie jest odbiorcą, jego terminy mogą leżeć w grupie `other`. Ukrywane są zawsze.

Zależności: `python3` z `markdown` i `pyyaml`. Jeśli ich nie ma, skrypt sam użyje `uv run --with`.
