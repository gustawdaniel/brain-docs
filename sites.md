# 🗂️ Konfiguracja klienta (`sites/`) i CLI `brain`

> **Stan:** wdrażane od 2026-11-07, na razie instancja `db`. Układ instancji: [Instancje Incus](/instances).

Kod aplikacji (`apps/`) i definicje instancji (`infra/instances/`) są wspólne dla wszystkich instalacji i nie wiedzą nic o konkretnych ludziach. Wszystko, co różni poszczególne instalacje, jest w `sites/<klient>/`. Jednolite CLI `brain` (napisane w Go) składa jedno z drugim.

```
sites/<klient>/
  site.yaml            nazwy, adresy, zasoby, lista instancji (bez sekretów)
infra/instances/<instancja>/
  instance.yaml        wspólne: obraz, wolumeny, lista plików
  *.tmpl               szablony plików (cloud-init, SQL…), wypełniane danymi klienta
cmd/brain/             źródła CLI w Go (zastępuje dawny brainctl i skrypt w Pythonie)
build/<klient>/        wynik `brain render` — lokalnie, poza gitem, bez sekretów
cmd/brain/secrets.go         `brain secrets` — sekrety na hoście (host-setup.sh instaluje `brain`)
```

## `site.yaml`

Przykład: `sites/<klient>/site.yaml` (każda instalacja ma własny plik).

| Pole | Znaczenie |
|---|---|
| `site` | nazwa klienta; musi się zgadzać z nazwą katalogu |
| `host.tailnet_name` | nazwa hosta w **tailnecie właściciela instalacji** (jego laptop, telefon): `http://brain/`, `ssh <klient>-apps`. To jego ścieżka dostępu — operator jej nie widzi |
| `host.address` | adres, którym **operator** dociera do hosta na czas wdrożenia i wsparcia (zwykle publiczny IP); niewidoczny dla użytkownika systemu. Bez niego `ssh_config` operatora używa `tailnet_name` |
| `host.ssh_user` | administrator hosta (`ubuntu` na Ubuntu z Oracle, `debian` na Debianie z importu, `root` na Hetznerze) |
| `domain` | opcjonalnie: publiczna domena tej instalacji (np. `example.com`); **pusta = brak modułów zewnętrznych** i żadnych linków poza hostem |
| `modules.<nazwa>` | które moduły są włączone na tej instalacji: `enabled: true`, a dla modułów spoza hosta także `url` |
| `app.api_url` | adres, który wpisuje aplikacja kliencka i który trafia do QR w `/setup` (np. `https://api.example.com`); puste = `http://` + `host.tailnet_name`. Ruch idzie do bramy instalacji, nie bezpośrednio do silnika. Publiczna brama **tylko przyjmuje dane** (notatki głosowe, GPS) i wymaga tokenu; odczyt (feed, dziennik, projekty) jest wyłącznie w tailnecie, gdzie tokenu nie ma — telefon stale w tailnecie może używać adresu tailnetowego zamiast publicznego |
| `app.geo_url` | publiczny adres odbioru telemetrii GPS (OwnTracks / Traccar / GPSLogger). Osobne pole, bo telefon bywa poza tailnetem, a domena odbioru punktów nie musi być tą samą, na której stoi API; puste = `app.api_url`. Bramka przekazuje ruch do silnika w sieci prywatnej i sama nie wystawia silnika na świat. Adresy w `/setup` niosą token **tylko do zapisu GPS** (sekret `gtd.telemetry_token`, w relayu `TELEMETRY_TOKEN`, `INGEST_SCOPE=telemetry`) — nie otwiera on odczytu danych |
| `network.subnet`, `gateway` | most Incusa; domyślnie `10.50.0.0/24` (nie koliduje z siecią Oracle `10.20.0.0/16`) |
| `network.dhcp_range` | DHCP tylko dla instancji tymczasowych; stałe instancje mają stały IP |
| `ssh.prefix` | przedrostek nazw w `~/.ssh/config`: pusty u operatora (`ssh db`), `<klient>-` u klientów (`ssh <klient>-db`) |
| `ssh.user` | konto administratora w instancjach |
| `ssh.keys` | klucze publiczne z dostępem administratora (do instancji i przez `jump`) |
| `instances.<nazwa>` | włączone instancje: `ip`, `cpu`, `memory`, `volumes` (nazwa → rozmiar) |
| `instances.<nazwa>.unmanaged` | `true` = instancja istnieje na hoście, ale nie ma szablonu w `infra/instances/` (przeniesiona ręcznie). `brain render` jej nie generuje; jej `ip` służy tylko trasom w Caddym i wpisom `ssh_config` |

### Moduły: co jest włączone

Instancje są wspólne, ale **każda instalacja decyduje, które moduły pokazuje launcher**. Lista żyje w tym samym `site.yaml` — nie ma osobnego pliku do wypełniania.

```yaml
# u operatora: moduły zewnętrzne na własnej domenie
domain: example.com
modules:
  journal:     { enabled: true }                       # wewnętrzny → ścieżka /journal
  llm-archive: { enabled: true }
  mermaid:     { enabled: true, url: "https://mermaid.example.com" }

# u klienta bez własnej domeny: tylko moduły na hoście
domain: ""
modules:
  journal:     { enabled: true }
  llm-archive: { enabled: true }
```

Efekt: `brain render` zapisuje `build/<klient>/apps/public-config.json`, a homepage i setup budują z niego kafelki i adresy końcowe — nieaktywny moduł nie pojawia się wcale, a instalacja bez `domain` nie zawiera **żadnych** odnośników do domen operatora.

> **Stan:** `domain` i `modules` są wdrażane razem z generowaniem `public-config.json`. Do tego czasu katalog usług w homepage jest zaszyty w kodzie, a widoczne kafle wycina się w `instances.apps.env` (niżej).

### Ustawienia per instalacja (`instances.apps.env`)

Instancja `apps` jest ta sama dla wszystkich, ale zachowanie zależy od klienta. Wszystkie te wartości trafiają do `.env` kontenerów w provisioningie — **nie ma ich w obrazach**:

| Zmienna | Wartość | Znaczenie |
|---|---|---|
| `HOMEPAGE_TILES` | lista id, np. `inbox,setup,journal,archive,maps,podcast,docs` | Kafle widoczne w launcherze. Pusta = wszystkie. Ustawia się ją tak, żeby nie było kafli prowadzących do 404 (np. trackerów, których klient nie ma) |
| `PUBLIC_BESZEL_URL`, `PUBLIC_REMOTE_URL` | adres usługi, np. `http://<węzeł>:8090` | Kafle Beszel i Antigravity Remote prowadzą do usług na innym węźle tailnetu, więc instalacja podaje ich prawdziwy adres. Bez zmiennej kafel wskazuje na umowną nazwę hosta (`beszel`, `remote`) — jeśli jej nie ma w tailnecie, wytnij kafel przez `HOMEPAGE_TILES` |
| `ENABLE_TRACKERS` | `"true"` / brak | Dodaje kontenery trackerów stacji (okna, klawiatura, historia sieci) i trasy `/tracker`, `/keylogger`, `/network`, `/sleep`. Domyślnie **wyłączone** u klienta. Same dashboardy pokazują puste wykresy, dopóki klient nie uruchomi kolektorów na swoich urządzeniach ([client-onboarding.md](client-onboarding.md#-telemetria-stacji-opcjonalna)); wymaga też loginu do `ghcr.io`, bo obrazy są prywatne |
| `CLICKUP_WORKSPACE_ID` | numer workspace, np. `2153842` | Workspace ClickUp tej instalacji. Można też podać sekretem `brain secrets set clickup.workspace_id` — sekret ma pierwszeństwo. **Puste = integracja wyłączona**, reszta systemu działa |
| `GTD_CLICKUP_LISTS_FILE` | ścieżka w kontenerze, domyślnie `/brain/gtd/clickup_lists.json` (host: `~/brain/gtd/clickup_lists.json`) | Rejestr list ClickUp tej instalacji: ID list, ścieżki, opisy i aliasy. ID list są **per workspace**, więc plik leży na dysku instancji, a nie w obrazie. Brakujące ID silnik dociąga z API ClickUp przy starcie (`POST /api/v1/clickup/lists/refresh`), a nowa instalacja startuje z generycznej siatki `config/clickup_lists.default.json` z obrazu. **Prompt routera bierze listy z tego pliku** — nazwy list nie są zaszyte w kodzie |
| `GTD_PROJECTS_CONFIG` | ścieżka do `projects.yaml` (provisioning montuje `~/brain/projects.yaml` jako `/brain/projects.yaml`; bez zmiennej kod szuka `config/projects.yaml`) | Rejestr projektów instalacji: slug, aliasy, repozytoria, `clickup.list_id`. Montowany z dysku instancji; nowa instalacja dostaje pusty plik, a bez rejestru router działa bez kart projektów (loguje ostrzeżenie) |
| `GTD_JOURNAL_PROJECTS_FILE` | ścieżka w kontenerze, domyślnie `/brain/gtd/journal_projects.json` (host: `~/brain/gtd/journal_projects.json`) | Mapowanie repozytoriów, kursów i słów kluczowych na projekty dla dziennika. **Dane instalacji** — obraz ma pustą siatkę, a repozytoria i aliasy z rejestru projektów są brane automatycznie |
| `GTD_TIME_CATEGORIES_FILE` | ścieżka w kontenerze, domyślnie `<GTD_STATE_DIR>/time_categories.json` | Własne reguły strony `/time`: `rules` (okna i strony → projekt) i `aliases` (lista zadań albo repo → projekt). Powiązania znalezione automatycznie leżą obok, w `time_links.json`; wpis z `"by": "manual"` nie jest nadpisywany. Nierozpoznane tytuły okien, nagrań i zadań idą raz na dobę do DeepSeeka. Z tekstu wycinane jest tylko to, co wpisano w `<GTD_STATE_DIR>/blacklist.txt` (jedno hasło w linii); bez tego pliku nic nie jest wycinane. `"context": true` włącza opis przebiegu dnia: do DeepSeeka idą wtedy także pisany tekst, wysłane wiadomości, SMS-y, transkrypcja mowy i miejsca. Domyślnie wyłączone, bo są w tym słowa innych osób. `plan_calendars`: ID dodatkowych kalendarzy Google na stronie `/time/plan`, udostępnionych kontu usługi |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | domyślnie puste | Kanał niedzielnego podsumowania tygodnia (17:00). Puste: nic nie jest wysyłane, a tekst pokazuje `/time/api/week` |
| `GTD_GOALS_FILE` | ścieżka w kontenerze, domyślnie `<DOC_ROOT>/goals.yaml` | Cele miesięczne: `months: {"2027-01": {focus, goals: [{title, projects, match}]}}`. Dziennik ocenia dzień najpierw względem nich, potem względem ClickUp |
| `GTD_PROFILE_FILE` | ścieżka w kontenerze, domyślnie `/brain/gtd/profile.json` (host: `~/brain/gtd/profile.json`) | **Profil instalacji**: imię właściciela, stacje robocze, rola asystenta, właściciel GitHuba i kategorie kalendarza (kolor + słowa kluczowe). To jedyne miejsce z danymi właściciela — obraz zawiera neutralny `config/profile.default.json`. Brak pliku = wartości z obrazu (prompt mówi „dla użytkownika systemu”). Panel: `/setup/profile` |
| `CLICKUP_ASSIGNEE_ID` | ClickUp user ID (opcjonalne) | Konto, na które trafiają zadania GTD. **Puste = bez przypisania** — i tak jest domyślnie, bo instalacja nie zna nikogo w cudzym workspace, a ClickUp odrzuca assignee spoza niego |
| `OLLAMA_BASE_URL` | adres Ollamy albo `""`, np. `http://<host-z-ollama>:11434` | Worker embeddingów dla `llm-archive` (`bge-m3`, 1024 wym.). Puste = archiwum działa, ale nowe rozmowy dostają wektory zastępcze (hash), więc wyszukiwanie semantyczne zwraca przypadkowe wyniki. Stan widać w `/setup` (krok 8) |
| `OLLAMA_FALLBACK_URLS` | lista adresów po przecinku | Kolejne workery, gdy pierwszy nie odpowiada (np. laptop → maszyna z GPU). Puste = ten sam adres co `OLLAMA_BASE_URL` |
| `ENABLE_AUTO_TITLER`, `TITLER_MODEL` | `"true"` / `""` | Automatyczne tytułowanie rozmów w `llm-archive` (wymaga modelu) |

#### Jedna reguła: obraz / instalacja / env

Każde ustawienie ma dokładnie jedno miejsce, zależnie od tego, **czyje** jest:

| Warstwa | Co tam trafia | Przykład |
|---|---|---|
| **Obraz** (`config/*.default.json`, kod) | neutralne wartości domyślne, zero danych właściciela | `config/profile.default.json`, `config/clickup_lists.default.json`, `config/journal_projects.default.json` |
| **Instalacja** (`~/brain/...` na serwerze, w kontenerach `/brain/...`) | wszystko, co jest *Twoje*: nazwy, ID list, repozytoria, projekty, kolory | `profile.json`, `clickup_lists.json`, `journal_projects.json`, `projects.yaml` |
| **Env** (`.env` kontenera) | tylko sekrety i adresy/ścieżki | `DEEPSEEK_API_KEY`, `CLICKUP_WORKSPACE_ID`, `GTD_PROFILE_FILE` |

Praktyczny skutek: aktualizacja obrazu **nie kasuje** Twojej konfiguracji (pliki leżą na dysku instancji), a cudze dane nigdy nie trafiają do obrazu, który dostaje inna instalacja. Nowe ustawienie dodaje się w trzech krokach: pole w modelu (`src/profile.py` albo nowy `config/*.default.json`), odczyt przez `src/installation.py` (`load_layered`), test.

Przykład (instalacja klienta z trackerami, bez Ollamy):

```yaml
  apps:
    env:
      ENABLE_TRACKERS: "true"     # dashboardy okien/klawiatury/historii www
      HOMEPAGE_TILES: "inbox,setup,journal,archive,maps,podcast,docs,tracker,keylogger,network-tracker"
      CLICKUP_WORKSPACE_ID: ""
      OLLAMA_BASE_URL: ""
```

### Listy ClickUp: plik na dysku instancji

Kod nie zawiera żadnych ID list ani nazw projektów — lista docelowa w ClickUp jest
rzeczą konkretnego workspace. Rejestr list żyje w pliku na dysku instancji
(`~/brain/gtd/clickup_lists.json`, w kontenerze `/brain/gtd/clickup_lists.json`), który:

- **przeżywa** `docker compose up -d --force-recreate` (to nie warstwa kontenera),
- **wchodzi do backupu** razem z bazą silnika,
- **nie jedzie do repo** — więc nazwy klientów i ID list nie trafiają do publicznego kodu.

Format (skrót):

```json
{
  "version": 1,
  "default": "inbox",
  "lists": {
    "inbox": {
      "id": "1500770000001516",
      "name": "in",
      "path": "Inbox › in",
      "description": "Wszystko niepewne — do triage'u",
      "aliases": ["in", "default"]
    }
  }
}
```

- `id` + `name` + `path` + `description` są uzupełniane z ClickUp API (opis listy to
  pole `content` z UI ClickUp),
- `aliases` to słowa kluczowe routera — **ręczne**, ClickUp nie ma takiego pojęcia,
- `description` ustawiona lokalnie ma pierwszeństwo: `refresh` wypełnia tylko puste,
- karty projektów (`doc/projects/<slug>/` z `clickup.list_id`) są dokładane do mapy
  automatycznie, więc projekt nie wymaga duplikatu w tym pliku.

Odświeżenie po dodaniu listy w ClickUp:

```bash
curl -s -X POST http://<host>/api/v1/clickup/lists/refresh -H "X-Brain-Token: <token>" | jq
curl -s http://<host>/api/v1/clickup/lists -H "X-Brain-Token: <token>" | jq .missing_ids
```

### Aktualizacja aplikacji na instancji

Gdy w rejestrze pojawią się nowe wersje obrazów, aktualizację całego stosu (`caddy`, `homepage`, `setup`, `gtd-engine`, `llm-archive`, trackery) wykonuje się poleceniem:

```bash
# Na hoście instalacji:
incus exec apps -- su - daniel -c '
  for a in ~/*/; do
    [ -f "$a/compose.yaml" -o -f "$a/docker-compose.yml" ] && (cd "$a" && docker compose pull -q && docker compose up -d)
  done
  cd ~/caddy && docker compose up -d --force-recreate
  docker image prune -f
'
```

`caddy` wymaga `--force-recreate`, aby przeładować zmiany w montowanym pliku `Caddyfile`. Na końcu `docker image prune -f` zwalnia miejsce po starych warstwach obrazów.

## Sekrety: tylko na hoście

Sekrety nigdy nie trafiają do repo ani na laptop operatora. Każdy host trzyma swoje w `~/.config/brain/secrets/` właściciela hosta albo `/etc/brain/secrets/` (jeden plik na klucz, `0600`). Obsługuje je to samo `brain secrets` na hoście i na stacji roboczej (tam przez SSH na hoście), bez `sudo` — do katalogu ma prawo właściciel hosta, inni dostają `sudo` automatycznie ([`cmd/brain/secrets.go`](https://github.com/gustawdaniel/brain/blob/main/cmd/brain/secrets.go)):

```bash
brain secrets set deepseek.api_key       # pyta o wartość (bez echa) albo czyta ze stdin
brain secrets ensure db.apps_password    # generuje losową, jeśli nie ma
brain secrets status                     # lista kluczy z datą zmiany, nigdy wartości
brain secrets get db.apps_password       # dla skryptów provisioningu
brain secrets rm sentry.dsn.gtd          # usuwa klucz
```

`set` i `rm` **od razu stosują zmianę**: uruchamiają provisioning instancji `apps` z `~/brain/apps/provision.sh` na hoście (ok. 15 s), który wpisuje klucze do `.env` usług i restartuje te, których konfiguracja się zmieniła. Dlatego wyrenderowana instalacja (`brain render <klient>` → `build/<klient>/`) musi leżeć na hoście w `~/brain/` (`rsync -a --delete build/<klient>/ <host>:brain/`). `ensure`, `get` i `status` niczego nie restartują — z nich korzystają same skrypty provisioningu.

Dwa rodzaje sekretów, ta sama metoda w każdej instalacji:

| Rodzaj | Przykłady | Skąd się biorą | Kto zna wartość |
|---|---|---|---|
| sekrety systemu | `db.apps_password`, `db.ingest_password`, tokeny między usługami | `brain secrets ensure` w skryptach provisioningu | nikt nie musi; tylko serwer |
| klucze klienta do zewnętrznych usług | `deepseek.api_key`, `groq.api_key`, `clickup.token`, `clickup.workspace_id`, poświadczenia Google | klient wpisuje sam: `brain secrets set …` | klient |

Dlaczego tak, a nie zaszyfrowane w repo (sops): klucze klienta to jego konta i jego rachunki (zasada: klient sam podpina klucze). Trzymane u operatora byłyby czytelne dla każdego agenta działającego na jego laptopie (szyfrowanie w repo chroni przed czytelnikami repo, nie przed kimś z dostępem do klucza na tym samym komputerze). Sekretów systemu nie trzeba znać: po awarii instancja dostaje nowe hasła, a dane wracają ze zrzutu.

Wsparcie widzi tylko `brain secrets status` i wynik testu integracji (`brain doctor`, w przygotowaniu), nigdy wartości.

## Narzędzie CLI `brain`

```bash
make install                  # instalacja binarki w ~/.local/bin/brain
brain render <klient>         # → build/<klient>/
brain ssh-config <klient>     # podgląd wpisów SSH
brain ssh-install <klient>    # → ~/.ssh/brain/<klient>.conf + `Include ~/.ssh/brain/*.conf` na początku ~/.ssh/config
                              #   potem: ssh brain, ssh db (u klientów: ssh <klient>-host, ssh <klient>-db)
```

`render` niczego nie wdraża. Tworzy `build/<klient>/`:

| Plik | Co to jest | Gdzie się uruchamia |
|---|---|---|
| `ssh_config` | (ten sam wynik co `ssh-config`/`ssh-install`) host przez tailnet (albo `host.address`), każda instancja przez `ProxyJump jump@<host>`; `HostKeyAlias` = nazwa wpisu, bo instancje wszystkich klientów mają te same IP (`10.50.0.40` …) i bez aliasu klucze hostów by się gryzły | `cat build/<klient>/ssh_config >> ~/.ssh/config` albo `Include` |
| `ssh_config.client` | wersja **dla właściciela instalacji**: te same aliasy, ale `HostName` = `host.tailnet_name` (jego tailnet), bez publicznego IP operatora — operator nie potrzebuje dostępu do cudzego tailnetu | wręczane klientowi; `cat ssh_config.client >> ~/.ssh/config` na jego urządzeniach |
| `host-setup.sh` | adresacja mostu z `site.yaml`, instalacja `brain` (binarka linux amd64/arm64 z `build/<klient>/bin/`) + użytkownik `jump` z kluczami ograniczonymi do `permitopen="<IP instancji>:22"` | na hoście jako root, po `bootstrap.sh` |
| `<instancja>/launch.sh` | wolumeny, limity, cloud-init, stały IP; tworzy instancję tylko jeśli jej nie ma | na hoście |
| `<instancja>/cloud-init.yaml`, `network-config.yaml` | pierwsze uruchomienie instancji (pakiety, konto administratora, stały IP w środku) | przekazywane przez `launch.sh` |
| `<instancja>/provision.sh`, `provision.sql` itp. | pliki z `instance.yaml → files`; skrypty biorą sekrety z `brain secrets` na hoście | na hoście po `launch.sh` |

Kolejne komendy (`up`, `status`, `support grant/revoke/log`) dochodzą razem z kolejnymi instancjami.

## Instancja `db`

Definicja: [`infra/instances/db/`](https://github.com/gustawdaniel/brain/tree/main/infra/instances/db).

- Debian 13 (`images:debian/13/cloud`), **Postgres 17 + pgvector z pakietów Debiana**.
- Wolumen `db-data` podpięty pod `/var/lib/postgresql` przed pierwszym startem, więc klaster powstaje od razu na nim; instancję można postawić od nowa bez ruszania danych.
- Postgres nasłuchuje na moście Incusa, `pg_hba` wpuszcza tylko podsieć mostu z hasłem (`scram-sha-256`); z tailnetu nie jest osiągalny.
- Hasła ról generuje `provision.sh` przez `brain secrets ensure` i przekazuje do `psql` przez stdin (`\\set`), nie w linii poleceń.
- Role: `brain_apps` (właściciel `brain_knowledge`), `brain_ingest` (tylko `CONNECT` i `USAGE`; uprawnienia do konkretnych tabel dostaje, gdy podłączamy dany odbiór danych). Rozszerzenia: `vector`, `pg_trgm`, `uuid-ossp`.
- Backup: `pg_dump -Fc` + role, test odtworzenia ([Instancje → Backup](/instances#-backup)).
