# 🩺 Health-checki i manifest wydania

Każdy obraz usług instancji `apps` ma wbudowany `HEALTHCHECK`, a każde wydanie Brain OS publikuje
`release.json` z wersją, checksumami CLI i listą migracji schematu bazy. Z tych danych Docker,
a w przyszłości `brain doctor` i aktualizacje, wiedzą, czy instalacja działa i co zmienia nowa wersja.

## Health-checki kontenerów

Docker co 30 s wykonuje komendę w kontenerze. Po 3 nieudanych próbach z rzędu oznacza kontener jako
`unhealthy`. Do czasu pierwszego udanego sprawdzenia (najpóźniej po upływie `start-period`) status
brzmi `starting`.

| Usługa (kontener) | Co sprawdza | Narzędzie | Timeout / start-period |
|---|---|---|---|
| `caddy` | `GET /docs/` na porcie 80, plik statyczny z obrazu | `wget` (busybox) | 5 s / 10 s |
| `homepage` | `GET /` (strona główna) | `wget` | 5 s / 20 s |
| `setup` | `GET /setup/_app/version.json` | `wget` | 5 s / 20 s |
| `llm-archive-web` | `GET /llm-archive/` | `wget` | 5 s / 20 s |
| `window-tracker` | `GET /tracker/` | `wget` | 5 s / 20 s |
| `keylogger` | `GET /keylogger/` | `wget` | 5 s / 20 s |
| `gtd-engine` | `GET /health` (:8777) | Python `urllib` | 10 s / 60 s |
| `llm-archive-api` | `GET /health` (:8080) | Python `urllib` | 5 s / 30 s |
| `network-tracker` | `GET /healthz` (:8780) | Python `urllib` | 5 s / 15 s |
| `sleep` | `GET /health` | Python `urllib` | 5 s / 15 s |

Zasady:

- **Health-check sprawdza tylko własny kontener.** Ścieżki są dobrane tak, żeby nie zależały od
  innych usług. Caddy sprawdza plik statyczny, a nie trasę `reverse_proxy`. Panel `setup` sprawdza
  plik wersji, bo jego strona główna przy renderze odpytuje wszystkie pozostałe usługi. Awaria bazy
  albo ClickHouse nie zmienia więc statusu kontenerów aplikacji.
- **Bez dodatkowych narzędzi w obrazach.** Obrazy Node i Caddy (Alpine) mają `wget` z busybox,
  a obrazy Pythona sprawdzają przez standardową bibliotekę. Do obrazów nie dokładamy `curl`.
- Aplikacje, którym compose nadpisuje port (`PORT`), sprawdzają port z tej zmiennej.
- `unhealthy` niczego sam nie restartuje. Compose nie używa jeszcze `depends_on: service_healthy`
  ani autoheal, a `restart: unless-stopped` reaguje tylko na zakończenie procesu.

Podgląd stanu na hoście instancji `apps`:

```bash
docker ps --format 'table {{.Names}}\t{{.Status}}'          # "(healthy)" / "(unhealthy)"
docker inspect --format '{{json .State.Health}}' gtd-engine  # ostatnie wyniki sprawdzeń
```

## Manifest wydania (`release.json`)

Workflow wydania (tag `v*`) dołącza do GitHub Release plik `release.json`. Generuje go
`scripts/release_manifest.py` (test: `scripts/test_release_manifest.py`) z szablonu `release.json`
w katalogu głównym repo.

| Pole | Treść |
|---|---|
| `version`, `tag` | wersja z tagu, np. `2026.12.1` i `v2026.12.1` |
| `checksums` | sha256 każdej binarki CLI `brain-<os>-<arch>` |
| `migrations.postgres` | wersjonowane migracje SQL w kolejności aplikowania |
| `migrations.clickhouse` | schematy ClickHouse aplikowane w całości (idempotentne) |
| `changelog` | opis wydania (z szablonu) |

Przykład sekcji `migrations`:

```json
"migrations": {
  "postgres": [
    {
      "service": "llm-archive",
      "order": 1,
      "version": "001_init_pgvector.sql",
      "path": "apps/llm-archive/db/migrations/001_init_pgvector.sql",
      "sha256": "14fa0f95…"
    }
  ],
  "clickhouse": [
    {
      "service": "events",
      "kind": "idempotent",
      "path": "infra/instances/events/schema.sql.tmpl",
      "sha256": "…"
    }
  ]
}
```

**Postgres.** Pliki `NNN_*.sql` są aplikowane w kolejności nazw przy starcie usługi. Usługa zapisuje
nazwę każdego zaaplikowanego pliku (`version`) w tabeli `schema_migrations` w swojej bazie, więc
porównanie tej tabeli z manifestem pokazuje, których migracji brakuje w instalacji. Zaaplikowanych
plików się nie zmienia: poprawka schematu to nowy plik z kolejnym numerem. Zmiana `sha256`
istniejącego wpisu między wydaniami oznacza błąd.

**ClickHouse.** Schemat bazy zdarzeń to jeden plik z `CREATE … IF NOT EXISTS`, aplikowany w całości
przy provisioningu instancji `events`. Nie ma numerów wersji. `sha256` mówi tylko, czy schemat
zmienił się między wydaniami.

Lokalny podgląd manifestu (bez binarek CLI):

```bash
python3 scripts/release_manifest.py --version 0.0.0 --tag v0.0.0 --no-checksums
python3 scripts/test_release_manifest.py
```
