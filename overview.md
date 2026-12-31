# 🧠 Jak działa Brain OS

> Ta strona opisuje **system jako produkt**: co robi, z jakich części się składa i gdzie leży granica prywatności. Nie zawiera konfiguracji konkretnej instalacji — od tego jest [Konfiguracja klienta](/sites) i [Instrukcja wdrożeniowa](/client-onboarding).

---

## 🎯 Cel systemu

Brain OS to **osobisty system operacyjny**: jedna instalacja = jedna osoba, która zbiera dane o sobie, dla siebie. System:

- **przechwytuje** myśli, głos, aktywność (okna, klawisze, odwiedzane strony, lokalizację), rozmowy z modelami AI i notatki;
- **porządkuje** je w jeden rejestr zadań i projektów (GTD) oraz w pamięć wektorową do przeszukiwania;
- **oddaje** dane z powrotem w postaci dashboardów, dziennika dnia i kontekstu dla agentów AI, którzy pracują w Twoim imieniu.

Wszystko działa w **prywatnej sieci Tailscale właściciela**. Żadna usługa nie jest wystawiona do internetu; jeśli potrzebne są domeny publiczne, stoją za Cloudflare i tylko dla wyliczonych ścieżek.

## 🧱 Architektura: host + instancje

```mermaid
graph TB
    U["💻 Urządzenia właściciela<br/>laptop, telefon, przeglądarka"]
    TN["🔒 Tailnet (Tailscale / Headscale)"]

    subgraph HOST["Host (Debian 13 / Ubuntu 26.04)"]
        INCUS["Incus"]
        subgraph I1["apps"]
            CADDY["Caddy + aplikacje webowe i API"]
        end
        subgraph I2["ingest"]
            OTLP["kolektor OTel, endpointy przyjmujące dane"]
        end
        subgraph I3["db"]
            PG[("PostgreSQL + pgvector")]
        end
        subgraph I4["events"]
            CH[("ClickHouse — strumień zdarzeń")]
        end
        subgraph I5["edge (opcjonalnie)"]
            EDGE["Caddy dla domen publicznych"]
        end
    end

    U --> TN --> HOST
    U -->|OTLP, HTTP| OTLP
    CADDY --> PG
    CADDY --> CH
    OTLP -->|INSERT| PG
    OTLP -->|INSERT| CH
    NET["☁️ Cloudflare"] -->|tylko wybrane domeny| EDGE
```

Zasada: **na hoście jest tylko system** (Incus, Tailscale, sshd, firewall). Wszystko inne — aplikacje, bazy, kolektory — działa w kontenerach Incusa o stałych adresach. Dzięki temu instancję można postawić od nowa bez ruszania danych, a dane są w wolumenach, nie w obrazach.

Szczegóły ról, sieci, dostępu i backupu: **[Instancje Incus](/instances)**.

## 🔒 Model prywatności

| Zasada | Znaczenie w praktyce |
|---|---|
| **Jeden tailnet = jedna osoba** | Granicą zaufania jest sieć właściciela, nie logowanie. Nie ma kont, haseł do aplikacji ani „wspólnych” paneli. |
| **Brak usług w internecie** | Dashboardy, API i bazy są dostępne wyłącznie z tailnetu. Publiczne są tylko te endpointy, które muszą przyjmować dane z zewnątrz (np. webhook, GPS). |
| **Tailscale tylko na hoście** | Instancje nie mają własnego adresu w tailnecie; jedyne wejście to host. |
| **Rozdzielone role** | Instancja przyjmująca dane ma konto **tylko do zapisu**; instancja z dashboardami tylko do odczytu. Wyciek jednego poświadczenia nie daje dostępu do całości. |
| **Sekrety na hoście** | Klucze API i hasła leżą w `/etc/brain/secrets/` (root, `0600`), nigdy w repozytorium. |
| **Dane wracają do właściciela** | Backup to zrzuty baz i wolumeny — bez obrazów i bez chmury pośrednika. |

## 🧩 Moduły

| Moduł | Co robi | Gdzie działa |
|---|---|---|
| **Ingest** (OTLP/HTTP) | przyjmuje dane z agentów na urządzeniach: telemetria, głos, lokalizacja, historia przeglądania | `ingest` |
| **GTD Engine** | transkrypcja i routing myśli do zadań (np. ClickUp), kalendarza i notatek | `apps` |
| **LLM Archive** | archiwum rozmów z modelami AI + wyszukiwanie semantyczne (pgvector) | `db` + `apps` |
| **Dashboardy** | okna i czas pracy, pamięć AI, dziennik dnia, mapy | `apps` |
| **Pamięć zdarzeń** | surowy strumień zdarzeń (ClickHouse) do analiz i widoków | `events` |
| **Worker embeddingów** (opcja) | liczenie wektorów (`bge-m3`, 1024 wym.) do wyszukiwania semantycznego w LLM Archive | stacja robocza / GPU klienta w Tailnecie lub instancja `llm` |
| **Zdrowie systemu** (opcja) | metryki, logi, Grafana — bez dostępu do danych osobistych | `pulse` |

## 🔄 Synchronizacja z urządzeniami (Syncthing)

Brain OS nie ma chmury pośrednika. Notatki, dokumentacja i rozmowy z modelami AI
jadą **bezpośrednio** między Twoimi urządzeniami a Twoim serwerem przez Syncthing
(P2P, szyfrowane end-to-end). Serwer jest jednym z peerów, nie „czyimś dyskiem”.

```mermaid
graph LR
    L["💻 laptop"] <-->|Syncthing<br/>P2P, szyfrowane| S["🗄️ instancja apps<br/>~/brain/doc (wolumen apps-doc)"]
    P["📱 telefon"] <-->|Syncthing| S
    S --> GTDE["gtd-engine<br/>czyta /brain/doc"]
    S --> ARCH["llm-archive<br/>eksport rozmów do /brain/doc/llm-archive"]
    S --> DOCS["/docs<br/>dokumentacja"]
```

Do folderu `doc` trafiają trzy rzeczy:

| Co | Gdzie w `doc/` | Skąd się bierze |
|---|---|---|
| **Rozmowy z LLM** | `doc/llm-archive/` | `llm-archive` eksportuje każdą rozmowę (ChatGPT, Claude, Goose…) do Markdowna i trzyma w bazie wektory do wyszukiwania |
| **Notatki dnia** | `doc/days/` | dziennik (`gtd-engine`) zapisuje podsumowanie dnia; Ty dopisujesz swoje |
| **Dokumentacja projektowa** | `doc/projects/`, `doc/infra/` | plan projektu, decyzje, dziennik prac, notatki operacyjne — kontekst, na którym pracują agenci AI |

To ten sam katalog czyta silnik zadań (`DOC_ROOT`), więc notatka z laptopa jest
od razu widoczna w dzienniku i w `/docs`; nie ma importu ani „wgrywania”.

### 🗂️ Zadania (ClickUp) a Projekty i Baza Wiedzy (`doc/projects` / `projects.yaml`)

Częstym pytaniem jest: **czym różni się struktura w ClickUp od projektów w Brain OS? Czy to jest to samo?**

**Nie, to dwa uzupełniające się światy:**

| Aspekt | ClickUp (`clickup_lists.json`) | Projekty Brain OS (`projects.yaml` + `doc/projects/`) |
|---|---|---|
| **Czym jest?** | Zewnętrzna kolejka zadań operacyjnych | Wewnętrzna baza wiedzy i mapa repozytoriów inżynierskich |
| **Odpowiada na pytanie** | *„Co i na kiedy jest do zrobienia?”* | *„W jakim kontekście, w którym repozytorium i wg jakich decyzji to robimy?”* |
| **Gdzie żyją dane?** | W chmurze ClickUp (listy, terminy, osoby, statusy) | Na Twoim dysku (pliki `.md` w Obsidianie, kod w `~/pro/<repo>`) |
| **Narzędzia CLI** | `brain tasks` — lista bieżących zadań do wykonania | `brain projects [filtr]` — mapa obszarów; `brain session <slug>` — start sesji kodowania |

#### Jak to działa razem przy wprowadzaniu myśli (dyktafon / inbox)?

Gdy dyktujesz notatkę przez telefon lub wpisujesz myśl przez `brain inbox`:

```mermaid
graph TD
    IN["📱 Głos / brain inbox<br/>'W sklepie zmieniamy autoryzację, jutro muszę zadzwonić do Jana'"] --> ROUTER["🤖 Router GTD (gtd-engine)"]
    ROUTER -->|1. project_slug = 'sklep'| MD["📚 Markdown: doc/projects/sklep/README.md<br/>Notatka o zmianie architektury trafia do bazy wiedzy Obsidian"]
    ROUTER -->|2. clickup_list = 'sklep'| CU["📋 ClickUp: Firma › Sklep › Tasks<br/>Powstaje zadanie 'Zadzwonić do Jana' z terminem na jutro"]
```

#### Relacja nie musi być 1 do 1:
1. **Wiele projektów w jednej liście ClickUp:** Dwa różne obszary wiedzy w Markdownie (np. `spotkania` i `vibe-coding`) mogą kierować swoje operacyjne zadania do jednej wspólnej listy ClickUp (`community`).
2. **Projekty bez ClickUp:** Projekt badawczy lub edukacyjny może żyć w `doc/projects/<slug>` bez generowania zadań w ClickUp.
3. **Listy ClickUp niebędące projektami:** Listy operacyjne takie jak `inbox`, `zakupy` czy `księgowość` istnieją w ClickUp, ale nie potrzebują dedykowanych repozytoriów git ani kart projektów.

### Gdzie leżą dane instalacji (i pliki `doc`)

Brain OS rozdziela hosta fizycznego od środowiska aplikacji. Wszystkie aplikacje i bazy żyją w odizolowanych instancjach Incusa, a pliki użytkownika leżą na trwałym wolumenie Incusa (`apps-doc`), który przeżywa restarty i aktualizacje obrazów.

Katalog danych **`~/brain`** znajduje się wewnątrz instancji **`apps`** (wchodzisz przez `ssh apps` lub `ssh <klient>-apps`, a z poziomu hosta przez `incus exec apps -- su - daniel`):

| Poziom / Miejsce | Ścieżka do `doc` | Rola |
|---|---|---|
| **Laptop właściciela** | dowolny katalog notatek (np. `~/brain/doc`) | Katalog roboczy na stacji roboczej. Syncthing synchronizuje go na serwer. |
| **Laptop / telefon klienta** | Lokalne notatki (np. Obsidian) | Folder notatek klienta, sparowany przez Syncthing z jego instancją `apps`. |
| **Instancja `apps` (serwer)** | `~/brain/doc` (`/home/<user>/brain/doc`) | Trwały wolumen Incusa (`apps-doc`). Tu działa serwerowy demon Syncthing, odbierając pliki z laptopów. |
| **Kontenery Docker (`gtd-engine`, `setup`)** | `/brain/doc` | Punkt montowania wolumenu wewnątrz kontenerów Dockera (stała ścieżka, niezależna od nazwy użytkownika). |

Pozostałe katalogi w `~/brain` na instancji `apps`:

| Katalog | Co zawiera | Czyta |
|---|---|---|
| `~/brain/doc` | dokumentacja, notatki dnia, rozmowy z LLM | Syncthing, `gtd-engine`, `llm-archive`, `/docs` |
| `~/brain/gtd` | stan silnika (SQLite) + konfiguracja instalacji: `profile.json`, `clickup_lists.json`, `journal_projects.json`, `time_categories.json` | `gtd-engine` |
| `~/brain/projects.yaml` | rejestr projektów: slug, aliasy, repozytoria, ID list | `gtd-engine` |
| `~/brain/llm-archive-md` | eksport rozmów do Markdowna | `llm-archive` |

Konfigurację edytujesz w panelu (`/setup` → mapowanie list ClickUp, profil
instalacji) albo w tych plikach. Aktualizacja obrazów nie rusza `~/brain`, a pliki
konfiguracyjne mają prawa grupowe, więc poprawka nie wymaga `sudo`.

**Pairing urządzeń:** GUI Syncthing jest tylko w tailnecie (`http://<host>:8384` lub przez przekierowanie w `/setup`).
Nowe urządzenie trzeba zatwierdzić — szczegóły w [instrukcji wdrożeniowej](/client-onboarding).
Podglądem stanu jest `/setup` (sekcja Syncthing), więc nie musisz zgadywać, czy
notatki się zsynchronizowały.

## 📦 Co dostaje klient

1. **Host** z systemem, Incusem i tailnetem — instaluje się przez `infra/debian/bootstrap.sh`.
2. **Pakiet instancji basic**: `apps`, `ingest`, `db`, `events` (+ `edge`, jeśli ma publiczne domeny) — ok. 5 GB RAM.
3. **CLI `brain`** — jedna binarka do wdrażania instancji, generowania dostępów SSH i sekretów (aktualizacje i sesje wsparcia — w przygotowaniu).
4. **Konfiguracja w `sites/<klient>/`** — jedyne miejsce, które różni instalacje między ludźmi.

Dalej: **[Architektura instancji](/instances)** · **[Konfiguracja klienta](/sites)** · **[Wdrożenie krok po kroku](/client-onboarding)**
