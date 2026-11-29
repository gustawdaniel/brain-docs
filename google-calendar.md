# 📅 Google Calendar — własny klucz krok po kroku

Silnik GTD wpisuje wydarzenia dyktowane głosem („jutro o 15 dentysta”) do Twojego
kalendarza Google. Robi to przez **konto serwisowe** (Service Account): osobne konto
techniczne, któremu udostępniasz jeden kalendarz. Nie podajesz hasła do swojego konta
Google, a dostęp cofasz w każdej chwili, usuwając udostępnienie.

Całość robisz sam, w ok. 10 minut. Wsparcie nie potrzebuje Twojego klucza.

## 1. Projekt i włączenie API

1. Wejdź na [console.cloud.google.com](https://console.cloud.google.com/) swoim kontem Google.
2. Na górze: **Wybierz projekt → Nowy projekt**, nazwa np. `brain-calendar` → **Utwórz**.
3. **Interfejsy API i usługi → Biblioteka**, wyszukaj **Google Calendar API** → **Włącz**.

## 2. Konto serwisowe i klucz JSON

1. **Interfejsy API i usługi → Dane logowania → Utwórz dane logowania → Konto usługi**.
2. Nazwa np. `gtd-calendar` → **Utwórz i kontynuuj**. Ról nie nadawaj, kliknij **Gotowe**.
3. Kliknij utworzone konto → zakładka **Klucze → Dodaj klucz → Utwórz nowy klucz → JSON**.
   Przeglądarka pobierze plik `brain-calendar-xxxx.json`. To jest sekret: nie wysyłaj go
   mailem ani na czat i nie commituj go do żadnego repozytorium.
4. Zapamiętaj adres konta, w postaci `gtd-calendar@<id-projektu>.iam.gserviceaccount.com`.

> Jeśli konsola odmawia utworzenia klucza („Service account key creation is disabled”),
> Twoja organizacja Google Workspace blokuje klucze polityką
> `iam.disableServiceAccountKeyCreation`. Wyłącza ją administrator Workspace albo
> zakładasz projekt na prywatnym koncie Gmail.

## 3. Udostępnienie kalendarza

1. W [Google Calendar](https://calendar.google.com/) najedź na kalendarz (najlepiej osobny,
   np. „GTD”) → **⋮ → Ustawienia i udostępnianie**.
2. **Udostępnij konkretnym osobom → Dodaj osoby** → wklej adres konta serwisowego →
   uprawnienie **Wprowadzanie zmian w wydarzeniach** → **Wyślij**.
3. Niżej, w sekcji **Integracja kalendarza**, skopiuj **Identyfikator kalendarza**
   (dla kalendarza głównego to Twój adres Gmail, dla dodatkowego coś w rodzaju
   `<losowe-znaki>@group.calendar.google.com`).

## 4. Zapis w sekretach serwera

```bash
brain secrets set google.calendar_credentials < ~/Downloads/brain-calendar-xxxx.json
brain secrets set google.calendar_id      # wklej identyfikator z kroku 3
rm ~/Downloads/brain-calendar-xxxx.json   # klucz jest już na serwerze
```

Identyfikator jest potrzebny: konto serwisowe nie widzi udostępnionego mu kalendarza
na swojej liście. Bez identyfikatora pisze do **własnego** kalendarza, którego nigdy
nie zobaczysz. Wydarzenie „powstaje”, ale nie ma go w telefonie.

Obie wartości trafiają do silnika przy najbliższym provisioningu instancji `apps`.

## 5. Sprawdzenie

```bash
brain doctor
```

Sekcja **Integracja Google Calendar** powinna pokazać adres konta serwisowego i projekt.
Potem podyktuj w Brain Companion „jutro o 9 test kalendarza” i sprawdź kalendarz w telefonie.

| Objaw | Przyczyna | Co zrobić |
|---|---|---|
| `brain doctor`: „Google Calendar nie jest połączony” | brak klucza na serwerze | krok 4, pierwsze polecenie |
| wydarzenie nie pojawia się, w logach brak błędu | brak `google.calendar_id`, silnik pisze do kalendarza konta serwisowego | krok 3.3 i 4 |
| `403 … Calendar API has not been used in project` | API nie jest włączone | krok 1.3 |
| `404 Not Found` dla kalendarza | kalendarz nie jest udostępniony kontu serwisowemu albo ID ma literówkę | krok 3 |
| wydarzenie przesunięte o godzinę | strefa czasowa kalendarza ≠ strefa silnika (`BRAIN_TZ`, domyślnie `Europe/Warsaw`) | sprawdź Ustawienia kalendarza → Strefa czasowa; jeśli jest zgodna, zgłoś błąd w `brain-gtd-engine` z przykładowym zdaniem i godziną |
