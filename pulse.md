# 🔭 Pulse: metryki i logi floty

`pulse` to opcjonalna instancja ze **zdrowiem systemu i urządzeń**: VictoriaMetrics (metryki),
VictoriaLogs (logi) i Grafana. Dane trzyma **10 lat**. Nie widzi danych o człowieku (okna, klawiatura,
notatki): to robią dashboardy w `apps`.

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
- Usuwanie danych w Victorii wymaga klucza `pulse.auth_key` z `brain secrets`.

## Miejsce na dysku

Przyrost zależy od liczby urządzeń i ilości logów; orientacyjnie **50–150 MB na dobę** dla kilkunastu
urządzeń, w większości logi. Zabezpieczenia:

- VictoriaLogs: `-retention.maxDiskSpaceUsageBytes` (domyślnie 20 GiB) — po przekroczeniu znikają **najstarsze dni logów**, nie nowe.
- VictoriaMetrics: `-storage.minFreeDiskSpaceBytes=2GiB` — przy pełnym wolumenie przestaje przyjmować zapis zamiast uszkodzić dane.

Rozmiar wolumenu ustawia się w `sites/<klient>/site.yaml` (`instances.pulse.volumes.data`).

## Wdrożenie

```bash
brain render <klient>                # build/<klient>/pulse/
# na hoście, w build/<klient>/pulse:
./launch.sh                          # instancja, wolumen, proxy :8428
./restore.sh unpack <data.tar.zst>   # tylko przy przenoszeniu danych z innego serwera
./provision.sh                       # sekrety, compose, start, kontrola retencji i Grafany
./restore.sh verify                  # tylko po restore: liczby wierszy jak w backupie
```

Potem trasy w `apps` (`/grafana`, `/logs`): ponowne `provision.sh` instancji `apps`.
Na urządzeniach: `sudo infra/observability/fleet/install.sh <nazwa> --role server|workstation` (szczegóły: `infra/observability/fleet/README.md`).

## Ograniczenia

- Telefony nie mają vectora: ich metryk i pingów nie ma w `pulse`.
- `pulse` jest za tailnetem; nie ma i nie powinien mieć publicznego adresu.
