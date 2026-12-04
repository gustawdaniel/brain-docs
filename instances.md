# 🧱 Instancje Incus — układ docelowy

> Ten dokument opisuje **architekturę systemu wspólną dla wszystkich instalacji**. Różnice między instalacjami (adresy, CPU, RAM, włączone role) są wyłącznie w konfiguracji klienta — patrz [Konfiguracja klienta](/sites).

---

## 🎯 Zasady

1. **Na hoście tylko system** (Debian 13 albo Ubuntu 26.04 LTS), Incus, Tailscale, sshd i firewall. Wszystko inne działa w instancjach — instaluje to `infra/debian/bootstrap.sh`.
2. **Tailscale tylko na hoście.** Host jest jednym węzłem tailnetu i jednym wejściem do systemu.
3. **Instancje rozmawiają po moście Incusa** (`incusbr0`, stałe IPv4), nigdy przez Tailscale. Zmiana ACL w tailnecie nie może położyć aplikacji.
4. **Publiczne wejście, odbiór danych i dashboardy to osobne instancje.** Instancja publiczna nie ma trasy do usług prywatnych; instancja odbierająca dane ma konta tylko do zapisu.
5. **Dane w wolumenach Incusa, oprogramowanie z obrazów.** Instancję można postawić od nowa bez ruszania danych. Każda aplikacja w `apps` to osobny stos `compose.yaml` w `~/<app>` użytkownika instancji, uruchamiany z obrazu `ghcr.io/gustawdaniel/brain-*`. **Nie ma wersji „systemd z kodem na dysku”** — ani u klienta, ani u operatora: ten sam `provision.sh` stawia jedno i drugie.
6. **Każda instancja to osobny projekt Incusa**, więc dostęp serwisowy daje się do jednej instancji, nie do całego serwera.
7. **Backup = dane i konfiguracja**, nigdy obrazy.

## 🏷️ Nazwy

| Nazwa | Co oznacza | Przykład |
|---|---|---|
| nazwa w tailnecie | host, czyli wejście do całego systemu; to wpisuje się w przeglądarce | `brain` (u klientów), nazwa własna u operatora |
| nazwa maszyny | nazwa hosta w panelu dostawcy (Pulumi / Oracle / Hetzner…) | `brain-os-<klient>` |
| nazwy instancji | kontenery Incusa; wewnętrzne, takie same u wszystkich | `apps`, `ingest`, `db`, `events`, … |

Aplikacje i agenci mają domyślnie adres `http://brain`, więc po stronie urządzeń **nie ma nic do konfiguracji**.

## 📦 Instancje

| Instancja | Rola | Co w niej działa | Dane (wolumen) | RAM (szac.) | Kto się z nią łączy |
|---|---|---|---|---|---|
| **`edge`** *(opcja)* | publiczne wejście | Caddy **tylko** dla domen publicznych, statyczny mermaid-studio | certyfikaty | 0,1 GB | internet przez Cloudflare |
| **`apps`** | prywatne aplikacje i dashboardy | Caddy prywatny, GTD Engine, worker agenta, homepage, launcher, llm-archive web i API do odczytu, dashboardy, docs | `~/brain/` — `doc` (wolumen Incusa `apps-doc`), `gtd` (stan silnika), `projects.yaml`, `llm-archive-md`; konfiguracja: `.env` w `~/<app>` | 1,5 GB | przeglądarka i telefon przez tailnet |
| **`ingest`** | odbiór danych z urządzeń | kolektor OTel, endpointy przyjmujące dane (lokalizacja, głos, telemetria), API do zapisu | bufory kolektora | 0,5 GB | agenci na laptopach, telefony, rozszerzenie przeglądarki |
| **`db`** | relacyjne dane | PostgreSQL + pgvector (pamięć wiedzy) | baza | 1,5 GB | `apps` (odczyt/zapis), `ingest` (tylko INSERT) |
| **`events`** | strumień zdarzeń | ClickHouse (okna, klawiatura, historia www, DNS) | tabele zdarzeń | 2 GB | `ingest` (zapis), `apps` (odczyt) |
| **`pulse`** *(opcja)* | zdrowie systemu | VictoriaMetrics, VictoriaLogs, Grafana (retencja 10 lat), bramka zapisu | metryki, logi, baza Grafany | 1–1,5 GB | vector na urządzeniach (tylko zapis, przez host `:8428`), przeglądarka przez `apps` (`/grafana`, `/logs`) — [opis](/pulse) |
| **`llm`** *(opcja)* | embeddingi | Ollama z modelem embeddingowym | modele (bez backupu) | 1,5 GB | llm-archive w `apps` |
| **`beeper`** *(opcja)* | kontakty | Beeper headless, MongoDB | Mongo, sesja | 1,5 GB | `apps` (`/contacts`) |
| **`fitdrift`** *(opcja)* | żywienie i waga | fitdrift | SQLite | 0,2 GB | `edge` |

**Pakiet basic** to `edge` (jeśli są publiczne domeny), `apps`, `ingest`, `db`, `events` — ok. 5 GB RAM. Pełny zestaw z `pulse`, `llm`, `beeper` i `fitdrift` to ok. 9 GB.

**Kolejność startu po restarcie hosta** (`boot.autostart.priority`, wyższa wstaje wcześniej; ustawiana w `infra/instances/<nazwa>/instance.yaml`): `db` (20, potem 10 s przerwy) i `events` (20, 5 s) przed `ingest` i `apps` (10). Bez tego aplikacje w `apps` łączyły się z Postgresem, zanim przyjmował połączenia. `llm-archive` ponawia połączenie co 10 s, a `gtd-engine` łączy się przy każdym zapytaniu, więc kolejność to dodatkowe zabezpieczenie, nie warunek działania.

Dlaczego Grafana stoi w `pulse`, a nie w `apps`: Grafana jest tylko oknem na metryki, powinna więc stać obok magazynu metryk i **nie widzieć danych o człowieku**. Wizualizacje danych osobistych robią dashboardy w `apps`.

## 🌐 Sieć i wystawienie

```mermaid
graph LR
    CF["☁️ Cloudflare<br/>tylko wybrane domeny"] -->|80/443<br/>tylko IP Cloudflare| EDGE
    TN["🔒 Tailnet<br/>przeglądarka, telefon"] -->|"brain:80/443"| APPS
    AG["💻 Agenci<br/>laptop, telefon, rozszerzenie"] -->|"brain:4317/4318, 8776, 8081"| INGEST
    AG -->|"brain:8428 (vector)"| PULSE
    subgraph HOST["Host (system + Incus + Tailscale)"]
        EDGE["edge<br/>Caddy publiczny"]
        APPS["apps<br/>Caddy prywatny + aplikacje"]
        INGEST["ingest<br/>kolektor OTel"]
        DB[("db<br/>PostgreSQL")]
        EVENTS[("events<br/>ClickHouse")]
        PULSE["pulse<br/>metryki i logi"]
        LLM["llm<br/>Ollama"]
    end
    EDGE --> INGEST
    APPS --> DB
    APPS --> EVENTS
    APPS --> LLM
    APPS -->|"/grafana, /logs"| PULSE
    INGEST -->|INSERT| DB
    INGEST -->|INSERT| EVENTS
```

| Gdzie nasłuchuje host | Dokąd | Uwagi |
|---|---|---|
| publiczny IP `:80`, `:443` | `edge` (proxy Incusa z `proxy_protocol`) | firewall hosta wpuszcza tylko adresy Cloudflare; Caddy widzi prawdziwe IP klienta |
| tailnet `:80`, `:443` | `apps` | certyfikat `*.ts.net` (iPhone wymaga HTTPS) |
| tailnet `:4317`, `:4318` | `ingest` | OTLP z agentów stacji (window tracker, keylogger) |
| tailnet `:8123` | `events` | ClickHouse HTTP — potrzebny tylko kolektorom historii www (`browser_sync.py`) |
| tailnet `:8384` | `apps` | GUI Syncthing — klient sam paruje urządzenia i widzi stan synchronizacji |
| tailnet `:22000` tcp+udp | `apps` | protokół Syncthing (dane) |
| tailnet `:8776` | `ingest` | endpoint przyjmujący dane z telefonów |
| tailnet `:8081` | `ingest` | API zapisu pamięci AI |
| tailnet `:8428` | `pulse` | bramka zapisu metryk i logów z urządzeń (vector); przepuszcza tylko `/api/v1/write` i `/insert/*` |
| tailnet `:22` | sshd hosta | wyłącznie do ProxyJump |
| — | `db`, `events`, `llm`, `beeper`, `fitdrift` | tylko most Incusa |

### Adresy w moście Incusa

Podsieć `10.50.0.0/24`, stałe IPv4, bez DHCP dla instancji trwałych (DHCP tylko dla tymczasowych, zakres `10.50.0.200–254`).

| Instancja | IPv4 |
|---|---|
| host (brama) | `10.50.0.1` |
| `edge` | `10.50.0.10` |
| `apps` | `10.50.0.20` |
| `ingest` | `10.50.0.30` |
| `db` | `10.50.0.40` |
| `events` | `10.50.0.50` |
| `pulse` | `10.50.0.80` |
| `llm` | `10.50.0.70` |
| `beeper` | `10.50.0.101` |
| `fitdrift` | `10.50.0.102` |

## 🔑 Dostęp i izolacja

Instancje nie mają adresu w tailnecie, więc jedyna droga do nich prowadzi przez host. Izolację dają dwie niezależne warstwy.

### SSH przez host (OpenSSH)

Na hoście jest użytkownik `jump` bez powłoki. ProxyJump daje przez niego tylko tunel TCP, a każdy klucz w `~jump/.ssh/authorized_keys` ma ograniczenie, dokąd może się tunelować i do kiedy:

```text
restrict,port-forwarding,permitopen="10.50.0.*:22" ssh-ed25519 AAAA… właściciel
restrict,port-forwarding,permitopen="10.50.0.40:22",expiry-time="202611081800" ssh-ed25519 AAAA… wsparcie
```

Drugi klucz otworzy tunel **tylko** do sshd instancji `db` i tylko do podanej godziny. W pozostałych instancjach tego klucza nie ma w `authorized_keys`, więc sam tunel nic nie da.

```text
# ~/.ssh/config — generuje: brain ssh-config <klient>
Host brain
  User <użytkownik>
Host apps
  HostName 10.50.0.20          # stały IPv4 z site.yaml
  User <użytkownik>
  ProxyJump jump@brain
Host db
  HostName 10.50.0.40
  User <użytkownik>
  ProxyJump jump@brain
# … jeden wpis na instancję
```

```bash
ssh apps                          # powłoka w instancji apps
ssh db 'psql -d brain_knowledge'  # jedna komenda
```

### API Incusa

Operacje poza SSH (logi, snapshoty, restart, `incus exec`, `incus file`) idą przez API Incusa. Każda instancja jest w osobnym projekcie, a certyfikat z ograniczeniem widzi tylko swoje projekty:

```bash
incus config trust add-certificate wsparcie.crt --restricted --projects db
```

### Komendy CLI `brain`

| Komenda | Co robi |
|---|---|
| `brain ssh-config <klient>` | wpisy do `~/.ssh/config` dla wszystkich instancji klienta |
| `brain support grant [--hours 2]` | **planowane (roadmapa 5.8b), jeszcze nie działa:** ograniczony dostęp serwisowy z wpisem w dzienniku sesji |
| `brain support revoke` | **planowane (5.8b):** usuwa klucze i dostęp przed czasem |
| `brain upgrade` | **planowane (roadmapa 5.9), jeszcze nie działa:** automatyczna aktualizacja z migawką i rollbackiem. Dziś aktualizuje operator: `brain render` → `rsync` na host → provisioning |

CLI `brain` to pojedyncza statyczna binarka (Go).

## 💾 Backup

Zgodnie z zasadą „dane i konfiguracja, reszta ze skryptów i kodu”:

| Instancja | Co backupujemy | Czego nie |
|---|---|---|
| `db` | `pg_dump -Fc` + role, test odtworzenia | binaria, obrazy |
| `events` | tabele (`SHOW CREATE` + `FORMAT Native`), test liczby wierszy | tabele systemowe ClickHouse |
| `pulse` | wolumen `pulse-data` (VictoriaMetrics, VictoriaLogs, baza Grafany) przy zatrzymanym compose | obraz, wtyczki Grafany (pobierane przy starcie) |
| `apps` | `doc` (i tak w Syncthingu), `.env` | obrazy, venv |
| `beeper` | zrzut Mongo, sesja Beepera | obraz |

Plik `site.yaml` (konfiguracja klienta) jest wersjonowany w repozytorium, więc konfigurację zawsze da się odtworzyć.
