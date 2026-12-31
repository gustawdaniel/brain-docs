# 🔭 Pulse: metryki i logi floty

`pulse` to opcjonalna instancja ze **zdrowiem systemu i urządzeń**: VictoriaMetrics (metryki),
VictoriaLogs (logi) i Grafana. Dane trzyma **10 lat**. Nie widzi danych o człowieku (okna, klawiatura,
notatki): to robią dashboardy w `apps`.

Historia metryk i logów zaczyna się od wdrożenia instancji: dane z wcześniejszych systemów monitoringu
nie są importowane automatycznie.

## Co zbiera

Na każdym urządzeniu z Linuksem albo macOS działa [vector](https://vector.dev) z konfiguracją z repo
(`infra/observability/fleet/`):

| Co | Jak często | Gdzie zobaczyć |
|---|---|---|
| CPU, pamięć, dyski, sieć, obciążenie | 60 s | Grafana → *Pulse* → **Fleet health** |
| Utrata pakietów i czas odpowiedzi do `1.1.1.1` (internet) i do bramy domyślnej (router) | 60 s, 10 pingów | Grafana → **Fleet health** |
| Logi systemu, od poziomu warning w górę (Linux: journald; macOS: błędy i awarie z unified log) | na bieżąco | `http://brain/logs/` albo Grafana → Explore |

Wykres utraty pakietów do routera i do `1.1.1.1` obok siebie odróżnia problem z Wi-Fi/LAN od problemu
z łączem dostawcy.

## Adresy (tylko tailnet)

| Adres | Co |
|---|---|
| `http://brain/grafana/` | Grafana; podgląd bez logowania, edycja jako `admin` (hasło: `brain secrets get pulse.grafana_admin_password` na hoście) |
| `http://brain/logs/` | interfejs VictoriaLogs (zapytania LogsQL) |
| `http://brain:8428` | **bramka zapisu** dla vectora: przyjmuje tylko `/api/v1/write` (metryki) i `/insert/*` (logi). Odczyt i operacje administracyjne tą drogą nie przechodzą |

## Jak to jest zbudowane

```mermaid
graph LR
    DEV["💻 urządzenia<br/>vector"] -->|"brain:8428<br/>tylko zapis"| GW
    BR["🔒 przeglądarka<br/>w tailnecie"] -->|"brain/grafana, brain/logs"| APPS["apps<br/>Caddy"]
    subgraph PULSE["instancja pulse (Docker Compose)"]
        GW["bramka<br/>Caddy"] --> VM[("VictoriaMetrics<br/>10 lat")]
        GW --> VL[("VictoriaLogs<br/>10 lat")]
        GF["Grafana"] --> VM
        GF --> VL
    end
    APPS --> GF
    APPS --> VL
```

- Wersje obrazów są przypięte w `infra/instances/pulse/compose.yaml.tmpl`.
- Dane w wolumenie Incusa `pulse-data` (`/var/lib/pulse/{vm,vl,grafana}`): instancję można postawić od nowa bez utraty danych.
- Dashboardy są w repo (`infra/observability/dashboards/`) i trafiają do Grafany przez provisioning; zmiana = commit + `provision.sh`.

## Dashboardy

Kilka poziomów szczegółowości, ten sam zbiór danych:

| Dashboard | UID | Do czego |
|---|---|---|
| **Fleet health** | `fleet-health` | czy urządzenia żyją: ping do `1.1.1.1` i bramy, CPU/RAM/dysk z `host_*`, ostatni kontakt |
| **Centrum floty** | `fleet-command` | wszystko o flocie na jednym ekranie: tabela stanu, kto działał i kiedy, CPU, RAM, dyski, sieć, temperatury, logi |
| **Jedno urządzenie z bliska** | `host-deep-dive` | to samo dla jednego urządzenia, z każdym czujnikiem i pełnym strumieniem logów |
| **Fleet slim** | `fleet-slim` | krótki przegląd na `node_*`: CPU, RAM (%, GiB), load na rdzeń, sieć, dysk po punkcie montowania, uptime |
| **Node Exporter Full** (grafana.com **1860**) | `node-exporter-full` | pełne „wszystko o jednym hoście”: tryby CPU, przerwania, per-dysk IO, inody, ciśnienie (PSI), sockstat |

`fleet-slim` i `1860` czytają metryki `node_*`, więc wymagają node_exportera na urządzeniu
(`sudo ./install.sh <węzeł> --node-exporter --extra extras/node-exporter.yaml`).
`fleet-health` działa bez niego, bo korzysta z wbudowanego `host_metrics` vectora.

Urządzenia bez node_exportera po prostu nie pojawiają się w zmiennej *Urządzenie* tych dwóch dashboardów —
nie robią dziur w wykresach. Panele 1860, które zostaną puste, to te wymagające collectorów
nieuruchamianych wszędzie: `systemd`, `textfile` (smartctl), `bcache`, `mdadm`, `dmi`.

- Usuwanie danych w Victorii wymaga klucza `pulse.auth_key` z `brain secrets`.

## Miejsce na dysku

Przyrost zależy od liczby urządzeń i ilości logów; orientacyjnie **50–150 MB na dobę** dla kilkunastu
urządzeń, w większości logi. Zabezpieczenia:

- VictoriaLogs: `-retention.maxDiskSpaceUsageBytes` (domyślnie 20 GiB) — po przekroczeniu znikają **najstarsze dni logów**, nie nowe.
- VictoriaMetrics: `-storage.minFreeDiskSpaceBytes=2GiB` — przy pełnym wolumenie przestaje przyjmować zapis zamiast uszkodzić dane.

Rozmiar wolumenu ustawia się w `sites/<klient>/site.yaml` (`instances.pulse.volumes.data`).

## Pamięć

Instancja ma **2 GiB**, a Grafana limit **1 GB** (`mem_limit` w `compose.yaml.tmpl`, `instances.pulse.memory`
w `site.yaml`). To nie jest zapas „na wszelki wypadek”: przy 400 MB Grafana nie mieści się w cgroup,
wyrzuca strony i czyta własne pliki z dysku ~90 MB/s, po czym przestaje odpowiadać — `/api/health` kończy
się timeoutem, a w logach widać `context deadline exceeded` na odczycie `grafana.db` (baza ma 1,7 MB,
więc to nie dane, a sam proces i wtyczki źródeł danych). Objaw widać też na hoście: zapchany dysk
i wysokie `io.pressure`. Zmniejszanie limitu bez sprawdzenia `/api/health` i `docker stats`
skończy się tym samym.

## Czyszczenie dysków

Alert dyskowy (95% warning, 98% critical) przychodzi z przyciskiem **🧹 Jak czyścić**, który prowadzi
tutaj. Kolejność zawsze ta sama: **najpierw znajdź, co zajmuje miejsce, potem usuwaj** — nie odwrotnie.

```bash
# co zajmuje najwięcej (dowolny host)
sudo du -xh --max-depth=1 / 2>/dev/null | sort -h | tail -10
ncdu -x /            # wygodniej, jeśli jest zainstalowane
```

| Typ hosta | Co zwykle puchnie | Co zrobić |
| :--- | :--- | :--- |
| host instalacji (Incus) | wolumen pulse (`/var/lib/pulse`: `vm/`, `vl/`, `grafana/`), obrazy Dockera w `apps`/`pulse` | `incus exec pulse -- docker system prune -af`; retencja: VL ma `-retention.maxDiskSpaceUsageBytes` (domyślnie 20 GiB); powiększenie: `incus config device set pulse data size=60GiB` |
| stacja z Linuksem (Arch) | cache pakietów, `~/.cache`, buildy, obrazy Dockera | `sudo paccache -rk2`; `rm -rf ~/.cache/*`; `docker system prune -af --volumes`; stare archiwa w katalogu backupów |
| stacja z macOS (APFS `/`) | snapshoty Time Machine, Docker.raw, Xcode, cache przeglądarek | `tmutil listlocalsnapshots /` → `sudo tmutil deletelocalsnapshots <data>`; Docker Desktop → *Troubleshoot → Purge*; `rm -rf ~/Library/Developer/Xcode/DerivedData`; `brew cleanup --prune=all` |
| host z dyskiem na backupy | backupy i snapshoty | usuń najstarsze backupy; `incus snapshot list` i `incus snapshot delete`; `journalctl --vacuum-size=200M` |
| VPS z Dockerem | logi w `/var/log`, obrazy Dockera, `journal` | `docker system prune -af`; `journalctl --vacuum-size=200M`; `find /var/log -name '*.gz' -mtime +30 -delete` |

Czego **nie** czyścić: `/var/lib/pulse/vm` i `/var/lib/pulse/vl` to metryki i logi z 10-letnią retencją —
miejsce zwalnia się przez retencję (`-retentionPeriod=10y`, `-retention.maxDiskSpaceUsageBytes`), nie przez `rm`.
Skasowanie tych katalogów to utrata historii floty.

## Alerty

Reguły jadą z repo (`infra/instances/pulse/grafana-alerting-rules.yaml.tmpl`, folder **Pulse**), a kanał
powiadomień provisionuje `provision.sh` z sekretów — token bota nie może być w gicie:

Alert ma dzwonić wtedy, gdy trzeba coś zrobić, a nie streszczać monitoring. Dlatego nie ma pingów ani
„host milczy” (pierwsza wersja z pięcioma takimi regułami była szumem) — są zasoby, usługi i **skutki**:

| Grupa | Reguła | Warunek | Po co |
| :--- | :--- | :--- | :--- |
| zasoby | 💾 Dysk powyżej 95% / 🛑 98% | `node_filesystem_*` (15 / 5 min, histereza powrotu < 90% / < 94%, `keepFiringFor` 30 / 15 min; bez duplikatów APFS `/nix`, dysków zewnętrznych `/Volumes/*`, bind-mountów Incusa i udziałów sieciowych) | przy 100% Victoria przestaje przyjmować zapisy, Docker/Incus się wywracają |
| zasoby | 🔥 CPU 90%, 🧠 RAM 95% | `node_*` tylko na serwerach i VPS (`role!="workstation"`, 15 / 10 min, histereza < 80% / < 85%) | host się dławi (bez alarmowania stacji roboczych podczas kompilacji czy AI) |
| usługi | 🐢 p95 > 3 s, ❗ 5xx > 5% | histogram czasów odpowiedzi Caddy (10 min; p95 pomija z natury wolne `/api/v1/ingest`, `/api/v1/journal`, `/api/v1/rag`; oba pomijają `/compute`, podgląd na stacji roboczej) | usługa wolna albo padła |
| usługi | ❗ Błędy w logach usług | `level:error/critical` usług bez Bugsinka (15 min) | błąd w procesie, który nie raportuje sam |
| brak danych | 🎙️ urządzenie nie wysyła nagrań snu | 0 plików w 60 min | telefon, aplikacja albo odbiór stanął |
| brak danych | 🧠 analiza snu stoi | brak przebiegu w 30 min | timer analizy nie działa |
| brak danych | 📍 brak pozycji GPS | nic przez `geo.` w 4 h | telefon, aplikacja albo bramka |
| brak danych | 📦 bramka buforuje | > 2 żądania w buforze w 15 min | brzeg publiczny nie dosięga instalacji |
| brak danych | 📓 brak dziennika dnia | nie powstał w 26 h | zadanie wieczorne nie przeszło |
| brak danych | 🏠 dom bez internetu | router nie wysłał metryk od 10 min | łącze, router albo prąd |
| skutki | 🩹 strażnik naprawiał internet | wzrost licznika działań w 1 h | awaria minęła sama, ale trzeba znać przyczynę |

Reguły „brak danych” są **opcjonalne**: instalacja bez danej funkcji alarmowałaby bez przerwy. Włącza się je
w `env` instancji `pulse` w `sites/<instalacja>/site.yaml`:

```yaml
  pulse:
    env:
      HEARTBEAT_SLEEP_DEVICE: <urządzenie>   # telefon nagrywający 24/7 (nazwa z sleep-ingest)
      HEARTBEAT_GEO: "1"                     # pozycje GPS przez brain-edge
      HEARTBEAT_JOURNAL: "1"                 # dziennik dnia
      HEARTBEAT_HOME_ROUTER: <host>          # router ze strażnikiem internetu (gl-guard)
```

Źródłem reguł „brak danych” i błędów w logach jest VictoriaLogs (zapytania `stats`), reszty — VictoriaMetrics.

Powiadomienie to **krótki, czytelny blok na alert** (format HTML, bez sklejania linii), np.:

```text
💾 mac / — 96% (wolne 9.1 GiB)
→ Sprawdź zajętość: ncdu -x / (macOS: tmutil listlocalsnapshots /; Linux: docker system prune -af)
```

Plus przyciski: **📊 Grafana**, **📜 Logi**, **🧹 Runbook** oraz opcjonalnie **🎫 ClickUp** (link ustawia się
sekretem `pulse.alert_clickup_url`, bo to adres instalacji, nie repo). Powiadomienia grupują się po `(host, kind)`
i powtarzają co 12 h (krytyczne co 4 h).

Kanał: **Telegram**. Sekrety (`brain secrets set`, na hoście):

```bash
brain secrets set pulse.telegram_bot_token   # token z @BotFather
brain secrets set pulse.telegram_chat_id     # id czatu, bot musi być w czacie
./provision.sh                               # wpisze contact point + politykę i sprawdzi, że reguły weszły
```

Bez tych sekretów provisioning **nie pada**: reguły się ładują, alerty widać w Grafanie jako Firing, tylko
nikt nie dostaje powiadomienia (w logu `UWAGA: brak sekretów pulse.telegram_*`).

## Wdrożenie

```bash
brain render <klient>                # build/<klient>/pulse/
# na hoście, w build/<klient>/pulse:
./launch.sh                          # instancja, wolumen, proxy :8428
./provision.sh                       # sekrety, compose, start, kontrola retencji i Grafany
```

Potem trasy w `apps` (`/grafana`, `/logs`): ponowne `provision.sh` instancji `apps`.
Na urządzeniach: `sudo infra/observability/fleet/install.sh <nazwa> --role server|workstation` (szczegóły: `infra/observability/fleet/README.md`).

## Ograniczenia

- Telefony nie mają vectora: ich metryk i pingów nie ma w `pulse`.
- `pulse` jest za tailnetem; nie ma i nie powinien mieć publicznego adresu.
