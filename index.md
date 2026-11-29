---
layout: home

hero:
  name: "Brain OS"
  text: "Twój własny system operacyjny"
  tagline: "Prywatna infrastruktura: jedna instalacja, jedna osoba, wszystkie dane pod własną kontrolą. Telemetria życiowa, pamięć AI i pętla GTD (Getting Things Done) w jednym systemie."
  actions:
    - theme: brand
      text: "🧠 Jak działa Brain OS"
      link: /overview
    - theme: alt
      text: "🧱 Architektura instancji"
      link: /instances
    - theme: alt
      text: "🚀 Wdrożenie"
      link: /client-onboarding

features:
  - icon: 🧱
    title: "Host + Incus"
    details: "Na serwerze tylko system, Incus, Tailscale i firewall. Aplikacje, bazy i kolektory w osobnych instancjach o stałych adresach — odtwarzalne z kodu, dane w wolumenach."
    link: /instances
    linkText: "Układ instancji →"
  - icon: 🔒
    title: "Prywatność jako architektura"
    details: "Jeden tailnet na osobę jako granica zaufania. Żadna usługa nie jest wystawiona do internetu, sekrety leżą wyłącznie na hoście, a instancja przyjmująca dane ma konto tylko do zapisu."
    link: /overview
    linkText: "Model prywatności →"
  - icon: 📥
    title: "Odbiór danych (ingest)"
    details: "OTLP i HTTP od agentów na laptopach, telefonach i w przeglądarce: aktywność, głos, lokalizacja, historia. Wszystko trafia do jednego strumienia zdarzeń."
    link: /instances
    linkText: "Rola ingest →"
  - icon: 🧠
    title: "Pamięć AI"
    details: "Archiwum rozmów ze wszystkimi modelami w PostgreSQL z pgvector i wyszukiwaniem semantycznym. Twoje dane zostają u Ciebie, niezależnie od dostawcy modelu."
    link: /overview
    linkText: "Moduły systemu →"
  - icon: 🗂️
    title: "Konfiguracja per osoba"
    details: "Kod i definicje instancji są wspólne dla wszystkich instalacji. Różni je wyłącznie katalog sites/<klient>/ — adresy, CPU, RAM, wolumeny, włączone role."
    link: /sites
    linkText: "Konfiguracja klienta →"
  - icon: 📦
    title: "Wdrożenie u klienta"
    details: "Bootstrap hosta, pakiet basic (apps, ingest, db, events) i CLI brain do wdrożeń i sekretów. Dostępy serwisowe i automatyczne aktualizacje — w przygotowaniu."
    link: /client-onboarding
    linkText: "Instrukcja wdrożeniowa →"
---

## 📚 Dokumentacja systemu

| Dział | Strona | Dla kogo |
|---|---|---|
| **Wprowadzenie** | [Jak działa Brain OS](/overview) | każdy, kto pierwszy raz widzi system |
| **Architektura** | [Instancje Incus](/instances) | osoba wdrażająca i utrzymująca host |
| **Konfiguracja** | [Klient i CLI `brain`](/sites) | operator instalacji |
| **Wdrożenie** | [Instrukcja dla klienta](/client-onboarding) | nowa osoba na własnym serwerze |
| **Serwis** | [Rozmowy serwisowe: oczyszczanie](/service-conversations) | operator po sesji serwisowej |

::: tip Granica dokumentacji
Ta strona zawiera **wyłącznie dokumentację systemu Brain OS** — wspólną dla wszystkich instalacji. Konfiguracje konkretnych wdrożeń, adresy serwerów i notatki operacyjne operatora nie są publikowane.
:::
