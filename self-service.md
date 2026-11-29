# 🧰 Samodzielne utrzymanie i zmiany w kodzie

Twoja instalacja jest Twoja. Konfigurujesz ją, diagnozujesz i naprawiasz sam albo ze
swoim agentem AI (Claude Code, Codex, Cursor…). Wsparcie dostarcza obrazy, skrypty
i dokumentację, a nie ręczną obsługę.

## Kod i dokumentacja na Twoim komputerze

Jedno polecenie pobiera kod wszystkich usług, które działają na Twoim serwerze, razem
z tą dokumentacją:

```bash
git clone https://github.com/gustawdaniel/brain-workspace ~/brain-src
~/brain-src/sync.sh          # klonuje albo aktualizuje wszystkie repozytoria
```

Agenta uruchamiaj w `~/brain-src`. Plik `AGENTS.md` mówi mu, które repo odpowiada za
który element systemu i jak wysłać zmianę.

## Diagnostyka, zanim zgłosisz problem

| Polecenie | Co sprawdza |
|---|---|
| `brain doctor` | Tailscale, usługi, sekrety (bez wartości), Google Calendar |
| `brain status` | czy silnik GTD odpowiada i czy jest połączenie z bazą |
| `brain secrets status` | które klucze są ustawione i kiedy je dodano |
| `http://<twoj-host>/setup` | panel: stan usług, ClickUp, profil, kod połączenia Companion |

Typowe konfiguracje robisz sam:

- klucze API: [Instrukcja wdrożeniowa → Krok 2](/client-onboarding#🔑-krok-2-wprowadzenie-własnych-kluczy-api-brain-secrets)
- Google Calendar: [własny klucz krok po kroku](/google-calendar)
- listy ClickUp i profil: `/setup/clickup`, `/setup/profile`

## Zmiana w kodzie: Pull Request

Repozytoria publiczne są **lustrami** monorepo operatora. Nie budujesz obrazów sam:
Twój PR trafia do monorepo, CI buduje nowy obraz, a Twój serwer pobiera go przy
aktualizacji.

```bash
cd ~/brain-src/brain-gtd-engine
gh repo fork --remote             # raz: Twój fork jako origin, oryginał jako upstream
git switch -c fix/kalendarz-strefa
# … zmiana + test …
git commit -s -m "fix(calendar): use calendar time zone for dictated events"
git push -u origin HEAD
gh pr create --repo gustawdaniel/brain-gtd-engine --fill
```

Zasady:

- **Jeden PR = jedna sprawa.** Poprawka błędu osobno, nowa funkcja osobno.
- **Test, który odtwarza błąd**, jeśli repo ma testy. Bez niego trudno przyjąć poprawkę.
- **`git commit -s`** (DCO): podpisujesz, że masz prawo oddać kod na licencji AGPL-3.0.
- **Zero danych instalacji w kodzie**: imiona, ID list ClickUp, tokeny i adresy Twojego
  serwera należą do plików instalacji i `brain secrets`, nigdy do repozytorium.
- Nie edytuj `.release-manifest.json`, bo generuje go wydanie.

Po przyjęciu PR zmiana pojawia się w kolejnym wydaniu, a PR zostaje zamknięty
z linkiem do commita w monorepo. Autorstwo zostaje Twoje.

## Które repo do czego

| Repozytorium | Co tam jest |
|---|---|
| `brain-gtd-engine` | silnik GTD: przyjęcie notatki, transkrypcja, router, ClickUp, kalendarz, dziennik, telemetria GPS |
| `brain-setup` | panel `/setup` |
| `brain-homepage` | pulpit startowy |
| `brain-cli` | polecenie `brain` (doctor, status, secrets…) |
| `brain-docs` | ta dokumentacja |
| `brain-companion` | aplikacja na telefon i komputer |
| `llm-archive` | archiwum rozmów z AI |
| `window-tracker`, `key-logger`, `network-tracker` | kolektory telemetrii pracy |

Zmiany w szablonach instancji i provisioningu (to, co stawia serwer) zgłaszasz jako
**issue** w `brain-workspace`: opis problemu i propozycja, bez kodu infrastruktury.
