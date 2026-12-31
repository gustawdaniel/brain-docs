# 🚀 Instrukcja wdrożeniowa dla klienta (pilotaż)

> **Dla kogo:** osoby z pierwszej fazy pilotażu, które dostają własny serwer i własny tailnet.  
> **Cel:** Podłączenie serwera do prywatnej sieci (Tailscale/Headscale), wprowadzenie własnych kluczy API oraz spięcie synchronizacji notatek i dokumentów (Syncthing).

---

## 🎯 Zasady prywatności w Brain OS

1. **Twój serwer to Twoja twierdza:** Dostęp do serwera i usług jest możliwy **wyłącznie** przez Twoją prywatną sieć Tailscale/Headscale. Żadna usługa osobista nie jest wystawiona do publicznego internetu.
2. **Klucze i rachunki są Twoje:** Klucze API do modeli LLM (DeepSeek, Groq, OpenAI itp.) wprowadzasz osobiście bezpośrednio na swoim serwerze. Nigdy nie trafiają do kodu, do repozytorium gita ani na komputer Daniela.
3. **Dane należą do Ciebie:** Wszystkie notatki, dzienniki i pliki bazy wiedzy synchronizują się peer-to-peer przez Syncthing bezpośrednio między Twoimi urządzeniami a Twoim serwerem.

---

## 🛠️ Krok 1: Włączenie serwera do sieci (Tailscale / Headscale)

Serwer ma działać w Twojej sieci pod nazwą **`brain`**. Dzięki temu z dowolnego urządzenia (laptop, telefon) wpisujesz w przeglądarce `http://brain` i masz dostęp do wszystkich swoich narzędzi.

### Wariant A: standardowy Tailscale
Zaloguj się na serwer przez SSH:
```bash
ssh <użytkownik>@<adres-ip-serwera>   # użytkownika i adres dostajesz od operatora
```
Uruchom Tailscale i przypisz stałą nazwę `brain`:
```bash
sudo tailscale up --hostname=brain --accept-dns=true
```
1. Kliknij link autoryzacyjny w terminalu i zatwierdź logowanie w panelu Tailscale.
2. W panelu [login.tailscale.com/admin/machines](https://login.tailscale.com/admin/machines):
   * Znajdź maszynę `brain`.
   * Kliknij `...` $\to$ **Disable key expiry** (żeby serwer nie wylogował się po 180 dniach).

---

### Wariant B: własny Headscale
Zaloguj się na serwer przez SSH:
```bash
ssh root@<adres-ip-serwera>   # adres dostajesz od operatora
```
Podłącz serwer do swojej instancji Headscale:
```bash
tailscale up --login-server=https://<twoja-domena-headscale> --hostname=brain
```
Zatwierdź rejestrację węzła po stronie swojego serwera Headscale.

---

## 🔑 Krok 2: Wprowadzenie własnych kluczy API (`brain secrets`)

Klucze ustawiasz poleceniem `brain secrets` — na swoim komputerze (łączy się z serwerem przez SSH) albo bezpośrednio na serwerze, bez `sudo`. Wartości są zapisywane tylko na serwerze, jeden plik na klucz z prawami `0600`, i nigdy go nie opuszczają.

Będąc zalogowanym na serwerze, wprowadź swoje klucze:

```bash
# Główny model do researchu, zadań i generowania wpisów (np. DeepSeek)
brain secrets set deepseek.api_key
# Wklej klucz i wciśnij Enter (wpisywanie jest ukryte)

# Opcjonalnie: Szybki model do bieżących operacji (Groq)
brain secrets set groq.api_key

# Opcjonalnie: Jeśli używasz integracji z ClickUp
brain secrets set clickup.token

# Workspace ClickUp Twojej instalacji — numer z adresu:
# https://app.clickup.com/<WORKSPACE_ID>/...
# Bez tego integracja ClickUp jest wyłączona (reszta systemu działa normalnie).
brain secrets set clickup.workspace_id

# Listy ClickUp: silnik nie zna Twojego workspace, więc przypisz listy w kreatorze:
#   http://<host>/setup/clickup   (tailnet)
# Kreator pokazuje listy z Twojego ClickUp i zapisuje ID do pliku instalacji
# (~/brain/gtd/clickup_lists.json), a nie do obrazu. Gdy dodasz listę
# później, wróć do kreatora albo odśwież rejestr:
#   curl -s -X POST http://<host>/api/v1/clickup/lists/refresh -H "X-Brain-Token: <token>"
# Słowa kluczowe routera ("nauka", "zdrowie") dopisujesz w tym pliku ręcznie.

# Profil instalacji: Twoje imię, stacje robocze i kolory kalendarza.
#   http://<host>/setup/profile   (tailnet)
# Zapisuje się do ~/brain/gtd/profile.json — obraz zostaje neutralny,
# a dane przeżywają aktualizację. Bez profilu asystent mówi "użytkownika systemu".

# Opcjonalnie: Dwukierunkowa synchronizacja z Google Calendar (Service Account JSON)
# Pełna instrukcja (skąd wziąć klucz, ID kalendarza, typowe błędy): /google-calendar
# 1. Zapisz klucz Service Account w sekretach serwera:
brain secrets set google.calendar_credentials < service_account.json
# 2. Sprawdź e-mail konta serwisowego:
brain doctor
# 3. WAŻNE: Wejdź w Google Calendar -> Ustawienia kalendarza -> 'Udostępnij konkretnym osobom'
#    i dodaj adres e-mail konta serwisowego (np. gtd-calendar@...) z uprawnieniem 'Wprowadzanie zmian w wydarzeniach'.
#    Dzięki temu wydarzenia dyktowane głosem natychmiast pojawią się w Twoim telefonie i kalendarzu.
```

### 🗂️ Konfiguracja projektów (`projects.yaml`)

Podczas gdy ClickUp zarządza pojedynczymi zadaniami, **rejestr projektów** łączy notatki w bazie wiedzy (Obsidian) oraz repozytoria kodu. Rejestr Twoich aktywnych projektów znajduje się na serwerze w `~/brain/projects.yaml`.

Świeża instalacja startuje z pustym rejestrem (`projects: {}`), przez co notatki z dyktafonu wpadają do domyślnego folderu `general`. Aby zdefiniować swoje aktywne projekty:

1. Połącz się ze swoją instancją `apps` na serwerze:
   ```bash
   ssh apps    # lub ssh <klient>-apps ze stacji roboczej
   ```
2. Uzupełnij plik `~/brain/projects.yaml`:
   ```yaml
   defaults:
     clickup_workspace: "<WORKSPACE_ID>" # ID Twojego workspace

   projects:
     sklep:
       name: "Sklep internetowy"
       type: "code"
       doc_path: "doc/projects/sklep"
       clickup:
         space: "<SPACE>"
         folder: "<FOLDER>"
         list_id: "<LIST_ID>"
       aliases:
         - "sklep"
         - "e-commerce"

     szkolenia:
       name: "Szkolenia"
       type: "area"
       doc_path: "doc/projects/szkolenia"
       clickup:
         list_id: "<LIST_ID>"
       aliases:
         - "szkolenia"
         - "warsztaty"
   ```
3. Sprawdź listę projektów w CLI:
   ```bash
   brain projects
   brain projects sklep   # filtrowanie po nazwie lub aliasie
   ```

> [!TIP]
> Router AI używa `aliases`, aby automatycznie dopasowywać notatki głosowe z dyktafonu do odpowiedniego folderu bazy wiedzy `doc/projects/<slug>/README.md` oraz tworzyć zadania na skojarzonej liście w ClickUp.

### Dostęp do rejestru obrazów (`ghcr.io`)

Aplikacje Brain OS instalują się jako gotowe obrazy z prywatnego rejestru — **nic nie jest budowane na Twoim serwerze**. Provisioning loguje się do rejestru tokenem, który dostajesz od operatora (token o minimalnym zakresie `read:packages`, przypisany do Twojej instalacji):

```bash
brain secrets set ghcr.token    # token dostarczony przez operatora
```

Bez tego kroku `docker compose pull` zwróci `403 denied`, a provisioning zatrzyma się z czytelnym błędem. Token można w każdej chwili unieważnić po stronie operatora — nie daje on dostępu do kodu, tylko do pobrania obrazów.

### Sprawdzenie statusu sekretów:
```bash
brain secrets status
```
> [!NOTE]
> Polecenie wyświetla listę skonfigurowanych kluczy oraz datę ich dodania — **nigdy nie pokazuje samych wartości**. Hasła bazodanowe (`db.apps_password`, `events.apps_password`) serwer wygenerował sobie sam automatycznie.

---

## 🔄 Krok 3: Synchronizacja notatek i bazy wiedzy (Syncthing)

Syncthing odpowiada za natychmiastowe przesyłanie plików Markdown, bazy wiedzy, zadań i dzienników między Twoim laptopem a serwerem.

### 1. Otwórz GUI Syncthing na serwerze

Serwer ma własny interfejs Syncthinga, dostępny **tylko w Twoim tailnecie** (nie ma go w publicznym internecie):

```
http://<host>:8384/
```

Domyślnie bez hasła — cała ta powierzchnia (kokpit, dziennik, GUI Syncthinga) jest widoczna wyłącznie dla urządzeń w Twojej sieci. Jeśli chcesz hasło: powiedz operatorowi, ustawi je sekretem `syncthing.gui_password`.

### 2. Pobierz Device ID serwera

```bash
sudo incus exec apps -- su - daniel -c "syncthing cli show system" | grep myID
```
*(Otrzymasz ciąg znaków w formacie `XXXXXXX-XXXXXXX-...`. Provisioning wypisuje go też na końcu wdrożenia.)*

### 3. Dodaj serwer na swoim laptopie

1. Otwórz Syncthing u siebie (zwykle [http://127.0.0.1:8384](http://127.0.0.1:8384)).
2. **Add Remote Device**:
   * **Device ID:** wklej ID serwera.
   * **Device Name:** `Brain Server`
   * **Addresses:** `tcp://<host>:22000, dynamic` — adres musi być nazwą z Twojego tailnetu (tą z `/setup`, krok 2), **nie** publicznym IP serwera: publiczny port 22000 jest zamknięty firewall'em i połączenie się nie nawiąże.
3. W zakładce **Sharing** zaznacz folder `doc`.

### 4. Zaakceptuj urządzenie po stronie serwera

Serwer **nie przyjmuje nieznanych urządzeń**. W jego logach widać wtedy:

```
Connection from XXXX-... at 127.0.0.1:4xxxx (tcp-server) rejected: unknown device
```

To nie jest problem z siecią — to brak wpisu w konfiguracji serwera. Dodaj swoje urządzenie w GUI serwera (`http://<host>:8384` → *Add Remote Device*) albo niech operator wykona:

```bash
sudo incus exec apps -- su - daniel -c \
  "syncthing cli config devices add --device-id <TWOJE-ID> --name laptop --auto-accept-folders"
```

### Folder `doc` i gdzie trafiają pliki

Folder o id `doc` wskazuje na `~/brain/doc` — **ten sam katalog**, z którego czytają `llm-archive` (eksport rozmów, notatki) i `gtd-engine` (dziennik, zadania). Nie zmieniaj tej ścieżki.

Trafiają tam: rozmowy z modelami AI (`llm-archive/`), notatki dnia (`days/`) i dokumentacja projektowa (`projects/`, `infra/`). Twoje urządzenia są peerami, więc kopie tych plików masz u siebie — serwer nie jest jedynym miejscem, gdzie one istnieją.

Jeśli to Ty wyślesz zaproszenie folderu jako pierwszy, serwer auto-przyjmie je do `~/<losowe-id>`. Wtedy operator przepina ten folder na `~/brain/doc` (provisioning robi to sam, jeśli folder już istnieje). Najprościej: pozwól serwerowi udostępnić `doc` i zaakceptuj go u siebie.

---

## ✅ Krok 4: Weryfikacja działania

Po wykonaniu kroków 1–3, otwórz przeglądarkę na swoim laptopie (będącym w tym samym Tailnecie/Headscale):

| Usługa | Adres URL | Co powinno się pojawić |
|---|---|---|
| **Pulpit Brain OS** | `http://brain/` | Pulpit powitalny z listą aktywnych modułów |
| **LLM Archive** | `http://brain:3001` | Interfejs przeszukiwania historii Twoich rozmów z AI |
| **Journal & Dziennik** | `http://brain/journal` | Wygenerowane podsumowania Twojego dnia i telemetria |
| **Time** | `http://brain/time` | Oś dnia z projektami i ich efektami; `/time/report` pokazuje czas w projekcie za wybrany okres, a `/time/history` cały okres wstecz. Po włączeniu analizy kontekstowej dzień ma też opis przebiegu z AI, a czas poza projektami jest podzielony na rodzaje czynności, np. zakupy, księgowość albo rozrywka. Źle rozpoznany odcinek poprawisz pod osią dnia. `/time/plan` zestawia kalendarz i zadania z tym, co się naprawdę działo, i liczy, ile nauki zostało do egzaminów |

---

## 🖥️ Krok 5: Aplikacja desktopowa (Brain Companion)

Brain Companion to małe okno z jednym przyciskiem: mówisz (albo wpisujesz) myśl, a ona
trafia do Twojego silnika GTD — transkrypcja, rozpoznanie typu (zadanie / projekt /
notatka) i zapis w ClickUp albo notatce projektu. Działa też bez internetu: nagrania
czekają w kolejce offline i wysyłają się, gdy serwer znów jest osiągalny.

**Nic nie instalujesz na serwerze** — aplikacja mówi do Twojego hosta po tailnecie.

### 1. Instalacja

1. Wejdź na [github.com/gustawdaniel/brain-companion/releases](https://github.com/gustawdaniel/brain-companion/releases)
   i z najnowszego wydania pobierz `.dmg` (macOS) albo `.AppImage`/`.deb` (Linux).
   Windows nie jest wspierany — takich plików nie ma.
2. Przeciągnij **Brain Companion** do folderu `Aplikacje`.
3. Pierwsze uruchomienie: kliknij ikonę **prawym przyciskiem → Open** i potwierdź
   (`Open`). Aplikacja nie jest podpisana certyfikatem Apple, więc zwykłe dwukliknięcie
   może pokazać „nieznany deweloper”.
   Gdyby macOS twierdził, że plik jest uszkodzony:
   ```bash
   xattr -dr com.apple.quarantine "/Applications/Brain Companion.app"
   ```

### 2. Połączenie z serwerem — kodem z `/setup`

1. Otwórz `http://<twoj-host>/setup` (w swoim tailnecie) i znajdź kartę
   **Brain Companion**.
2. Skopiuj **kod połączenia** (albo zeskanuj QR telefonem) — zawiera adres Twojego
   serwera, token API i nazwę urządzenia. Adres jest brany z konfiguracji Twojej
   instalacji, więc nie musisz go znać na pamięć.
3. W aplikacji: **⚙️ → Kod połączenia z /setup**, wklej kod i naciśnij Enter — pola
   **Adres serwera**, **Token API** i **Nazwa urządzenia** wypełnią się same.
4. Sprawdź pola i kliknij **Zapisz i połącz**. Aplikacja przeładuje się i sprawdzi
   `/health` na Twoim hoście.

Ręcznie to samo: ⚙️ → **Adres serwera** (`http://<nazwa-serwera>`, bez portu — ruch
idzie przez bramkę na porcie 80) → **Token API** (`brain secrets get gtd.api_token`
na serwerze) → **Nazwa urządzenia** (`laptop`, `mac-jan`). Bez tokenu zapisy notatek
głosowych są odrzucane (`401`), choć podglądy w przeglądarce działają — dlatego kod
z `/setup` jest wygodniejszy niż przepisywanie.

### 3. Co powinno się stać

| Sygnał | Znaczenie |
|---|---|
| Zielona plakietka „Local / VPN” | aplikacja widzi Twój silnik GTD |
| „Brak połączenia” | host nieosiągalny: sprawdź, czy laptop jest w tym samym tailnecie i czy nazwa hosta jest poprawna |
| Pomarańczowa plakietka „w kolejce” | nagrania czekają na serwer — wyślą się same |

Nagranie: kliknij mikrofon, powiedz myśl, kliknij stop. Wynik pojawia się jako karta
z typem i miejscem docelowym, a ostatnie wpisy widzisz na liście pod przyciskiem.

### Windows i iOS

Windows nie jest wspierany — wydania zawierają tylko macOS i Linuksa. iOS jest
budowany jako `.app` bez podpisu (`Brain-Companion-ios-unsigned.zip`), więc instalacja
wymaga własnego konta Apple Developer albo Xcode; do codziennej pracy wygodniejsze są
macOS/Linux. Nazwy plików mają wersję w środku, np. `Brain.Companion_2026.11.2_universal.dmg`
— wersja = tag wydania, nie stara `0.1.0` z repo.

---

## 📱 Krok 6: Smartfon i telemetria GPS (OwnTracks / Traccar)

Smartfon może przesyłać punkty GPS w tle, co umożliwia automatyczną analizę miejsc (praca, dom, spotkania, podróże) w Dzienniku Dnia oraz interaktywną mapę aktywności (`/maps`).

Wszystkie gotowe adresy URL z Twoim wygenerowanym tokenem telemetrycznym znajdziesz w panelu **Setup**:
👉 **`http://<twoj-serwer>/setup`** (Krok 9: Konfiguracja smartfona i geolokalizacji).

### A. Różnica między instalacją z domeną a siecią Tailscale:
- **Gdy posiadasz skonfigurowaną domenę publiczną (np. `https://geo.example.com`):** telefon przesyła punkty bezpośrednio z internetu mobilnego LTE/5G bez konieczności uruchamiania Tailscale.
- **Gdy Twoja instalacja działa w sieci prywatnej (np. `http://brain`):** telefon musi mieć aktywną aplikację **Tailscale** w tej samej sieci co serwer.

### B. Konfiguracja w aplikacji Traccar Client (iOS / Android)
Aplikacja Traccar Client jest lekka i niezawodna, ale wymaga właściwej konfiguracji pól:

1. **Server URL (Adres serwera):**
   - ⚠️ **Ważne:** Fabrycznie w aplikacji wpisany jest adres publicznego demo `http://demo.traccar.org:5055`. **Należy go w całości skasować!**
   - Wklej dedykowany adres z panelu Setup:
     - Instalacja w tailnecie: `http://<twoj-serwer>/api/v1/telemetry/traccar?id=<instalacja>&token=<TOKEN>`
     - Instalacja z domeną: `https://geo.<twoja-domena>/api/v1/telemetry/traccar?id=<instalacja>&token=<TOKEN>`
   - ⚠️ **Nie dopisuj portu `:5055`!** Brain OS odbiera telemetrię na standardowym porcie HTTP/HTTPS.
2. **Device identifier (Identyfikator urządzenia):**
   - Wpisz identyfikator swojej instalacji (np. `jan`).
3. **Parametry raportowania:**
   - **Location accuracy:** Wysoka (High)
   - **Frequency (Częstotliwość):** `60` lub `120` sekund
4. **Włączenie:**
   - Włącz główny suwak **Status (Service status)** u góry ekranu. W logach aplikacji powinien pojawić się komunikat `Upload response 200`.

---

## ⌨️ Telemetria stacji (opcjonalna)

Dashboardy aktywności stoją na serwerze, ale **dane zbierają kolektory na Twoich urządzeniach** — bez nich wykresy pozostaną puste. Włączanie po stronie serwera to `ENABLE_TRACKERS: "true"` w konfiguracji instalacji (robione przez operatora); daje on trasy:

| Dashboard | Adres | Co pokazuje |
|---|---|---|
| Aktywność okien | `/tracker/` | czas skupienia, aktywne aplikacje, oś czasu dnia |
| Klawiatura | `/keylogger/` | statystyki nacisków, najczęstsze klawisze, rytm pisania |
| Historia sieci | `/network/` | odwiedzone strony WWW, zapytania DNS, wyszukiwania |
| Sen | `/sleep/` | noce z nagrań telefonu (chrapanie, mowa, głośność — model YAMNet) zestawione z aktywnością komputerów i stanem telefonu; szacowany czas zaśnięcia i pobudki |

Czy kolektory faktycznie coś wysyłają, sprawdzisz bez wchodzenia w dashboardy: karta
**Telemetria stacji** w `/setup` pokazuje przy każdym kolektorze licznik zdarzeń
z ostatnich 24 h (prosty `count()` w ClickHouse). „0 zdarzeń / 24 h” = kolektor stoi
albo nie ma uprawnień; „brak danych o użyciu” = instalacja nie ma dostępu do licznika.

Kolektory wysyłają dane do serwera po Twoim tailnecie — nie potrzebują publicznego adresu:

| Kanał | Adres | Uwagi |
|---|---|---|
| OTLP/HTTP (okna, klawiatura) | `http://<host>:4318/v1/logs` | bez uwierzytelnienia, tylko tailnet |
| ClickHouse HTTP (historia www) | `http://<host>:8123` | użytkownik `brain_ingest` + hasło z sekretu `events.ingest_password` na hoście |

Dashboard **Sen** potrzebuje dodatkowo aplikacji Sleep Recorder (Android) z odbiornikiem nagrań i analizą na maszynie z dyskiem — opis w `apps/sleep-recorder/README.md` w repozytorium. Wyniki analizy trafiają do tabel `sleep_audio_frames` i `sleep_audio_chunks` w ClickHouse (użytkownik `brain_ingest`).

### Jeden instalator, zero kompilacji

Kolektory instalujesz z **gotowego bundle'a**, który serwuje Twoja instalacja pod
`/collectors/` — skrypty w Pythonie plus prebuilt binarki keyloggera: linux amd64/arm64
(evdev) i macOS Apple Silicon/Intel (CGEventTap).
Nie potrzebujesz repozytorium, cargo ani Dockera; wystarczy `curl` w tailnecie.

```bash
curl -fsSL http://<host>/collectors/install.sh -o /tmp/brain-agents.sh
bash /tmp/brain-agents.sh --help          # lista komponentów i opcji
```

Wszystko naraz (instalator sam wykrywa macOS/Linux i architekturę):

```bash
bash /tmp/brain-agents.sh all --server <host>
```

albo pojedynczo:

| Komponent | Komenda | Uwagi |
|---|---|---|
| Aktywność okien | `bash /tmp/brain-agents.sh window-tracker --server <host>` | systemd (Linux) / launchd (macOS). Na macOS nazwy aplikacji zbiera zawsze (bez zgód); tytuły okien wymagają Command Line Tools (`xcode-select --install`, instalator kompiluje pomocnika) i zgody **Dostępność** dla pliku Pythona, którego ścieżkę wypisuje instalator. `yabai` nie jest potrzebny |
| Aktywność okien | `bash /tmp/brain-agents.sh window-tracker --server <host>` (Linux) / `brew install window-tracker` (macOS) | systemd (Linux) / brew services (macOS). Na macOS nazwy aplikacji zbiera zawsze; tytuły okien wymagają zgody **Dostępność** dla pomocnika. |
| Klawiatura (macOS - Homebrew) | `brew tap gustawdaniel/hyperself && brew trust gustawdaniel/hyperself && brew install keylogger` | **Rekomendowane na macOS:** czyste zarządzanie `brew services start keylogger` i brak problemów z resetowaniem uprawnień przy aktualizacjach. |
| Klawiatura (Linux - systemd) | `bash /tmp/brain-agents.sh keylogger --server <host>` | Linux: grupa `input` (`sudo usermod -aG input $USER` + przelogowanie), serwis `systemd --user`. |
| Historia WWW | `bash /tmp/brain-agents.sh browser --server <host>` (Linux) / `brew install browser-sync` (macOS) | hasło konta `brain_ingest`; czyta Safari, Brave, Chrome/Chromium, Firefox oraz Zen |
| Historia shella | `bash /tmp/brain-agents.sh atuin --server <host>` | Wysyła polecenia z bazy Atuin (`~/.local/share/atuin/history.db`) przez OTLP do serwera (ClickHouse). Działa jako demon w tle (systemd/launchd). |
| Archiwum AI | endpoint `http://<host>/api/v1/ingest` | dla watchera agentów i rozszerzenia przeglądarki |

### 🍺 Rekomendowana instalacja na macOS przez Homebrew (`hyperself.dev`)

Na macOS rekomendowaną drogą instalacji i zarządzania kolektorami jest oficjalny tap Homebrew: **`gustawdaniel/hyperself`**. Wszystkie komponenty działają pod ujednoliconymi identyfikatorami bundle `dev.hyperself.*` i podpisem kodowym:

```bash
# 1. Dodaj i zaufaj oficjalnemu tapowi
brew tap gustawdaniel/hyperself
brew trust gustawdaniel/hyperself

# 2. Zainstaluj pełny pakiet telemetryczny oraz CLI
brew install keylogger keystroke-forwarder window-tracker browser-sync atuin-forwarder hyperself

# 3. Uruchom usługi w tle (zarządzane przez launchd za pośrednictwem brew services)
brew services start keylogger
brew services start keystroke-forwarder
brew services start window-tracker
brew services start browser-sync
brew services start atuin-forwarder
```

Dostępne pakiety w tapie:
- **`keylogger`**: Daemon rejestracji klawiszy w lokalnej bazie SQLite (`dev.hyperself.keylogger`).
- **`keystroke-forwarder`**: Asynchroniczny forwarder przesyłający zdarzenia i metryki CPM do serwera OTLP (`dev.hyperself.keystroke-forwarder`).
- **`window-tracker`**: Śledzenie aktywnego okna, skupienia i czasu pracy z natywnym pomocnikiem macOS (`dev.hyperself.window-tracker`).
- **`browser-sync`**: Inkrementalna synchronizacja historii odwiedzin stron (Chrome, Brave, Zen, Safari) do bazy ClickHouse (`dev.hyperself.browser-sync`).
- **`atuin-forwarder`**: Forwarder historii powłoki z lokalnej bazy Atuin do ClickHouse (`dev.hyperself.atuin-forwarder`).
- **`hyperself`**: Oficjalne narzędzie CLI (`hyperself` ze wstecznym aliasem `brain`).
- **`hyperself-companion`** (Cask): Aplikacja desktopowa do rejestracji głosu i notatek (`brew install --cask hyperself-companion`).

#### Uprawnienia systemowe macOS (TCC):
Dwa komponenty wymagają jednorazowego zatwierdzenia w **Ustawienia systemowe ➜ Prywatność i ochrona**:
1. **Monitorowanie wprowadzania (Input Monitoring):** dodaj `/opt/homebrew/opt/keylogger/bin/rust-keylogger` (Apple Silicon) lub `/usr/local/opt/keylogger/bin/rust-keylogger` (Intel).
2. **Dostępność (Accessibility):** dodaj `/opt/homebrew/opt/window-tracker/bin/mac_window_helper`.

Dzięki podpisaniu certyfikatem `Hyperself Code Signing` (wymaganie `identifier "dev.hyperself.*"`) aktualizacje przez `brew upgrade` **nie unieważniają** uprawnień systemowych.

#### Porównanie: macOS vs Linux
- **Linux:** Instalacja przez `systemd --user` (`bash /tmp/brain-agents.sh all`) jest stabilna i nie wymaga Homebrew. Uprawnienia klawiatury opierają się na standardowej grupie systemowej `input` (`sudo usermod -aG input $USER`), a jednostki `systemd --user` działają bezpośrednio bez narzutu i bez TCC.
- **macOS:** Z powodu rygorystycznych zabezpieczeń TCC Apple'a, Homebrew Tap `gustawdaniel/hyperself` jest jedynym zalecanym rozwiązaniem.

Zatrzymanie i podgląd usług:
```bash
# Sprawdzenie stanu
brew services list

# Zatrzymanie zbierania danych
brew services stop keylogger keystroke-forwarder window-tracker browser-sync atuin-forwarder
```

Co instalator robi: kopiuje pliki do `~/.local/bin`, generuje jednostki systemowe
(`~/.config/systemd/user/brain-*.service|timer`) albo agentów launchd
(`~/Library/LaunchAgents/com.brain.*.plist`) i je uruchamia. Ponowne uruchomienie
jest bezpieczne — nadpisuje konfigurację i restartuje usługi.

Zatrzymanie zbierania danych (w każdej chwili):

```bash
# Linux
systemctl --user disable --now window-tracker brain-keylogger brain-keystroke-forwarder brain-browser-sync.timer brain-atuin-forwarder
# macOS
launchctl unload ~/Library/LaunchAgents/com.brain.window-tracker.plist
launchctl unload ~/Library/LaunchAgents/com.brain.browser-sync.plist
launchctl unload ~/Library/LaunchAgents/com.brain.keylogger.plist
launchctl unload ~/Library/LaunchAgents/com.brain.keystroke-forwarder.plist
launchctl unload ~/Library/LaunchAgents/com.brain.atuin-forwarder.plist
```

Na macOS keylogger wymaga jeszcze jednej rzeczy: zgody **Input Monitoring**
(System Settings → Privacy & Security). Instalator sprawdza po dwóch sekundach,
czy proces wystartował — jeśli nie, wypisuje instrukcję z pełną ścieżką binarki
i komendą `launchctl kickstart -k gui/$(id -u)/com.brain.keylogger`. Bez tej zgody
dashboard `/keylogger/` zostanie pusty, ale reszta systemu działa normalnie.

**Dla rozwijających repo:** źródła kolektorów są w `apps/{window-tracker,key-logger,network-tracker}`,
a bundle składa `apps/agents/build-bundle.sh` (w CI robi to `.github/workflows/caddy.yml`).

> **Prywatność:** kolektory są celowo po stronie urządzeń, a nie serwera — możesz je w każdej chwili zatrzymać (`systemctl --user disable --now ...`) i dane przestają płynąć.

---
## 🧠 Wyszukiwanie semantyczne: embeddingi na Twojej maszynie (opcjonalne)

Archiwum rozmów (`/llm-archive`) potrafi szukać „po sensie”, a nie tylko po słowach,
ale potrzebuje do tego **wektorów (embeddingów)**. Liczy je **Ollama** — i najlepiej,
żeby stała na Twoim laptopie: rozmowy nie wychodzą wtedy z Twojej infrastruktury,
a serwer nie potrzebuje karty graficznej.

Stan tej funkcji widzisz w `/setup`, w kroku 8 („Wyszukiwanie semantyczne”):
- **✓ online** — wektory liczą się na podanym adresie, wszystko działa;
- **⚠️ offline** — archiwum zbiera rozmowy, ale każda nowa dostaje *wektor zastępczy*
  (hash), więc wyszukiwanie semantyczne zwraca przypadkowe wyniki. Poniżej jak to naprawić.

### 1. Zainstaluj Ollamę i pobierz model

```bash
# macOS (Apple Silicon i Intel)
brew install ollama && ollama pull bge-m3

# Linux
curl -fsSL https://ollama.com/install.sh | sh && ollama pull bge-m3
```

Model musi mieć **1024 wymiary** — `bge-m3` jest dobrany do schematu bazy. Inny model
(np. 768-wymiarowy) nie porówna się z istniejącymi wektorami.

### 2. Udostępnij Ollamę w tailnecie

Domyślnie Ollama słucha tylko na `127.0.0.1`, więc serwer jej nie zobaczy:

```bash
OLLAMA_HOST=0.0.0.0:11434 ollama serve
# sprawdzenie, że odpowiada i model jest na liście:
curl -s http://$(hostname):11434/api/tags
```

Na stałe: macOS `launchctl setenv OLLAMA_HOST 0.0.0.0:11434` (albo w aplikacji Ollama
→ Settings), Linux — `systemctl edit ollama` i `Environment="OLLAMA_HOST=0.0.0.0:11434"`.

> Ollama nasłuchuje wtedy także na Twojej sieci lokalnej. To akceptowalne w domu;
> w sieciach, którym nie ufasz, ogranicz firewall do interfejsu tailnetu.

### 3. Podaj adres operatorowi

Wystarczy jedna informacja: `http://<twoja-maszyna>:11434` (nazwa z tailnetu albo
`100.x.y.z`). Operator wpisuje ją jako `OLLAMA_BASE_URL` w konfiguracji Twojej
instalacji i restartuje `llm-archive-api` — `/setup` pokaże wtedy **✓ online**.
Można też podać kilka adresów (np. Twój laptop + maszyna z GPU) — Archiwum użyje
pierwszego żywego.

Wektory policzone wcześniej „zastępczo” zostają w bazie; jeśli chcesz je naprawić,
poproś operatora o przeliczenie indeksu (`llm-archive` → reindex).

---


## 🆘 Pomoc i wsparcie

Jeśli potrzebujesz asysty Daniela przy konfiguracji:
1. Daniel nie ma bezpośredniego wglądu w Twoje dane ani hasła.
2. Możesz tymczasowo nadać ograniczony czasowo dostęp serwisowy SSH przez komendę:
   ```bash
   sudo brain support grant --hours 2
   ```
   Dostęp wygaśnie automatycznie po upływie wskazanego czasu.
