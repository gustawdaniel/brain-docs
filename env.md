# 🔤 Zmienne `BRAIN_*` — referencja

Wszystkie zmienne środowiskowe z przedrostkiem `BRAIN_`, które czyta kod Brain OS. Co różni instalacje (nazwy, adresy, moduły), jest w [`site.yaml`](/sites); te zmienne to cienka warstwa na stacjach roboczych, w instalatorach i w kontenerach. Osobnego `brain.yaml` nie ma — jego rolę pełni `site.yaml`.

Zasady wspólne dla wszystkich:

- **Sekrety nie mają wartości domyślnych w kodzie.** Tokeny i hasła pochodzą z `brain secrets` (na hoście) albo z `~/.config/brain/env` (na stacji). Brak sekretu = czytelny błąd, nie cichy start.
- **Token tylko w nagłówku** (`X-Brain-Token`, `Authorization: Bearer`), nigdy w adresie URL.
- Na stacji roboczej zmienne trzyma `~/.config/brain/env` (zapisuje go instalator CLI).

Stan na 2026-12-04. Lista powstała z przeszukania kodu (`grep -rhoE 'BRAIN_[A-Z0-9_]+'`); nowa zmienna `BRAIN_*` w kodzie = nowy wiersz tutaj.

## CLI `brain` i stacja robocza

| Zmienna | Domyślnie | Kto czyta | Znaczenie |
|---|---|---|---|
| `BRAIN_HOST` | `brain` | CLI (`cmd/brain/config.go`), `apps/cli/install.sh`, `infra/workstation/install-mac.sh`, instalatory kolektorów, `publish/workspace/update.sh` | Nazwa hosta instalacji w tailnecie (SSH i HTTP). Kolektory budują z niej adresy OTLP (`:4318`) i ClickHouse (`:8123`); w instalatorach kolektorów jest **wymagana** |
| `BRAIN_URL` | `http://$BRAIN_HOST` | CLI, instalatory stacji | Bazowy adres bramy HTTP instalacji |
| `BRAIN_API_TOKEN` | — | gtd-engine, brain-edge | gtd-engine: gdy ustawiony, API wymaga nagłówka; domyślnie nieustawiony (dostęp ogranicza tailnet). brain-edge (publiczna brama, proces `api.`): token tras zapisu w nagłówku (nigdy w URL), doklejany też w drodze do silnika (`upstream_token_env`); brak = bramka nie wstaje |
| `BRAIN_TAILNET` | — | CLI | Nazwa tailnetu (`<tailnet>.ts.net`); dodaje `http://$BRAIN_HOST.<tailnet>.ts.net` do adresów, które CLI próbuje po kolei |
| `BRAIN_SSH` | `debian@$BRAIN_HOST` | `publish/workspace/update.sh` | Login SSH do hosta przy aktualizacji stacji |

## Host instalacji (`brain secrets`, provisioning)

| Zmienna | Domyślnie | Kto czyta | Znaczenie |
|---|---|---|---|
| `BRAIN_SECRETS_DIR` | `~/.config/brain/secrets`, potem `/etc/brain/secrets` | `brain secrets` | Katalog sekretów na hoście. Brak katalogu = stacja robocza, sekrety przez SSH na `BRAIN_HOST` |
| `BRAIN_APPS_PROVISION` | `~/brain/apps/provision.sh` | `brain secrets set/rm` | Skrypt provisioningu instancji `apps`, uruchamiany po zmianie sekretu |
| `BRAIN_CONFIG_ONLY` | `0` | `infra/instances/apps/provision.sh` | `1` = tylko przepisz `.env` usług i zrestartuj te, którym się zmienił; bez pobierania obrazów. Ustawia ją `brain secrets` |
| `BRAIN_INSTANCE_USER` | `$USER` | `brain projects` | Użytkownik instalacji w instancji `apps` (szukanie `projects.yaml` w rootfs z hosta Incus) |
| `BRAIN_USER` | — (bez użytkownika) | `infra/debian/bootstrap.sh` | Konto logowania tworzone na nowym hoście (grupy `incus-admin`, `sudo`, klucze SSH roota) |

## Usługi w kontenerach

| Zmienna | Domyślnie | Kto czyta | Znaczenie |
|---|---|---|---|
| `BRAIN_TZ` | `Europe/Warsaw` | gtd-engine | Strefa czasowa instalacji (dzień w dzienniku, kalendarz, prompty). Provisioning `apps` wpisuje ją do `.env` silnika |
| `BRAIN_API_TOKEN` | — | gtd-engine, brain-edge | gtd-engine: gdy ustawiony, API wymaga nagłówka; domyślnie nieustawiony (dostęp ogranicza tailnet). brain-edge (publiczna brama, proces `api.`): token tras zapisu w nagłówku (nigdy w URL), doklejany też w drodze do silnika (`upstream_token_env`); brak = bramka nie wstaje |
| `BRAIN_DOMAIN` | — | gtd-engine | Publiczna domena instalacji (alias `PUBLIC_DOMAIN`); żądania z tym `Host` nie dostają prywatnych stron (`/docs`, `/maps`, `/sms`, …) |
| `BRAIN_HTTPS_URL` | — | gtd-engine (`/sms`) | Adres HTTPS instalacji pokazywany w panelu SMS przy konfiguracji telefonu |
| `BRAIN_OWNER_NAME` | — | gtd-engine | Imię właściciela w promptach, gdy nie ma go w profilu ani w `OWNER_NAME` |
| `BRAIN_CACHE_DIR` | `~/.cache/brain` | gtd-engine | Pamięć podręczna naprawy diagramów Mermaid |
| `BRAIN_DEVICE` | pierwszy człon nazwy hosta | llm-archive, kolektory, provisioning `apps` | Nazwa urządzenia w danych (tag w nazwach plików archiwum LLM, pole `host` w telemetrii) |

## Kolektory na stacjach (`apps/agents/bundle`)

Ustawia je `install.sh` przed wywołaniem instalatorów poszczególnych kolektorów; ręcznie zwykle się ich nie ustawia.

| Zmienna | Domyślnie | Znaczenie |
|---|---|---|
| `BRAIN_SERVER` | z `--server` | Adres serwera podany instalatorowi (`host[:port]`); `BRAIN_HOST` to jego część bez portu |
| `BRAIN_CH_PASSWORD` | z `--password`, inaczej pobierane przez SSH z sekretów hosta | Hasło konta ClickHouse do zapisu (browser-sync) |
| `BRAIN_BIN` | `<paczka>/bin` | Katalog z binarkami i skryptami kolektorów w rozpakowanej paczce |
| `BRAIN_NO_START` | `0` | `1` = zainstaluj usługi, ale ich nie uruchamiaj |
| `BRAIN_SERVER_URL` | `http://llm-archive` | `sync-goose.py`: adres API archiwum LLM |
| `BRAIN_REPO_PROJECTS` | `~/.config/brain/repo-projects.json` | window-tracker: mapa repozytorium → projekt |
| `BRAIN_PROJECT_KEYWORDS` | `~/.config/hyperself/project-keywords.json`, potem `~/.config/brain/project-keywords.json` | window-tracker: reguły „słowo w tytule/ścieżce → projekt” |

## Skrypty operatorskie

| Zmienna | Domyślnie | Kto czyta | Znaczenie |
|---|---|---|---|
| `BRAIN_REPO_DIR` | katalog repo, w którym leży skrypt | `infra/scripts/clickup-token.sh` | Katalog repo Brain OS |
| `BRAIN_SETUP_HOME` | `$HOME` | jw. | Katalog domowy, w którym skrypt zapisuje konfigurację |
| `BRAIN_REMOTE_HOST` | stacja operatora | jw. | Host SSH, na który skrypt kopiuje token |
| `BRAIN_REMOTE_REPO` | `pro/brain` | jw. | Ścieżka repo na `BRAIN_REMOTE_HOST` (względem `$HOME`) |
| `BRAIN_PRIVACY_DENYLIST` | `publish/denylist.txt` | testy gtd-engine (`test_no_personal_data.py`) | Plik z listą fraz prywatnych, których nie może być w kodzie publikowanym klientom |

## Czasu budowania (nie środowisko uruchomieniowe)

| Zmienna | Kto czyta | Znaczenie |
|---|---|---|
| `VITE_BRAIN_SERVER` | brain-companion (Vite) | Adres serwera wbudowany w aplikację przy budowaniu; pusty = użytkownik wpisuje adres w aplikacji |

## Nazwy `BRAIN_*`, które nie są konfiguracją

Wychodzą w `grep`, ale niczego nie ustawiasz:

- `__BRAIN_CWD_DIR`, `__BRAIN_LAST_PWD` — wewnętrzny stan hooków powłoki window-trackera (`apps/window-tracker/shell/`).
- `BRAIN_LLM` — lokalna zmienna w `apps/llm-archive/scripts/refresh_topics.sh` (ścieżka do CLI).
- `BRAIN_DOC_PATH` — stała w `apps/file-db-sync` (nie czyta środowiska).
- `BRAIN_TELEMETRY_TOKEN` — tekst zastępczy w dokumentacji, dozwolony przez bramkę publikacji.
