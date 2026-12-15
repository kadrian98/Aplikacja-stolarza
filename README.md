# Panel stolarza: wersja demo (GitHub + Netlify + Supabase)

Aplikacja do rund poprawek wizualizacji mebli z dwoma widokami:

- **Stolarz:** projekty, wersje wizualizacji, pinezki z trzema statusami, niebieskie komentarze (także ukryte przed klientem), publikacja nowej wersji z oznaczaniem uwzględnionych uwag, porównanie wersji, klient, inspiracje, materiały, wycena, to-do.
- **Klient:** logowanie na własne konto, widzi tylko swoje projekty, dodaje uwagi pinezką, odpowiada w wątkach, zamyka swoje uwagi, akceptuje wersję (z datą), widzi historię zmian i porównanie wersji, dodaje inspiracje, kontaktuje się ze stolarzem i widzi wycenę (jeśli stolarz ją udostępni).

Bez kroku budowania: to zwykłe pliki statyczne (HTML + JS). Dane, logowanie i zdjęcia trzyma Supabase.

## Zawartość

| Plik | Rola |
|---|---|
| `index.html`, `app.js`, `styles.css` | aplikacja |
| `config.js` | **tu wpisujesz adres i klucz Supabase** |
| `supabase/schema.sql` | tabele, reguły dostępu (RLS), prywatny storage, funkcje dla klienta |
| `demo/` | 2 zdjęcia kuchni do przycisku „Utwórz projekt demo” |
| `netlify.toml` | konfiguracja hostingu |

## Krok 1: Supabase (ok. 10 minut)

1. Załóż projekt na supabase.com (plan Free wystarczy).
2. **SQL Editor → New query**, wklej całą zawartość `supabase/schema.sql` i kliknij **Run**. Uruchom jednorazowo. Przy ponownym uruchomieniu na tej samej bazie wyskoczą błędy „already exists”, więc w razie potrzeby zacznij od nowego projektu.
3. **Authentication → Sign In / Providers → Email**: dla demo wyłącz **Confirm email**, żeby konta działały od razu bez klikania w wiadomość.
4. **Project Settings → API**: skopiuj **Project URL** oraz klucz **anon public** (w nowszym panelu może się nazywać *publishable key*). Klucza `service_role` nigdy nie wklejaj do aplikacji.
5. Wpisz oba w `config.js`.

## Krok 2: GitHub

```bash
cd panel-stolarza-demo
git init
git add .
git commit -m "Panel stolarza demo"
git branch -M main
git remote add origin https://github.com/TWOJ-LOGIN/panel-stolarza.git
git push -u origin main
```

Klucz „anon public” jest przeznaczony do przeglądarki i może być w repozytorium. Bezpieczeństwo zapewniają reguły RLS z `schema.sql`. Mimo to nie umieszczaj tam żadnych innych sekretów.

## Krok 3: Netlify

1. **Add new site → Import an existing project → GitHub**, wybierz repozytorium.
2. Build command: puste. Publish directory: `.` (kropka).
3. Po wdrożeniu skopiuj adres strony (np. `https://twoja-nazwa.netlify.app`).
4. W Supabase: **Authentication → URL Configuration → Site URL** wklej ten adres.

Alternatywa bez GitHuba: przeciągnij folder projektu na netlify.com/drop.

## Krok 4: konta do demo

1. Otwórz stronę, wybierz **Nowe konto klienta** i załóż konto stolarza (to pierwsze).
2. W Supabase **SQL Editor** uruchom (podmień adres e-mail):
   ```sql
   update public.profiles set role = 'carpenter' where email = 'twoj@email.pl';
   ```
3. Wyloguj się i zaloguj ponownie: zobaczysz widok stolarza.
4. Drugie konto (inny e-mail, najlepiej w oknie incognito lub na telefonie) to konto klienta.

## Scenariusz pokazu (ok. 7 minut)

1. **Stolarz:** Projekty → *Utwórz projekt demo*. Pokaż pinezki, otwórz uwagę, odpowiedz.
2. **Stolarz:** zakładka *Klient* → przypisz konto klienta do projektu. Zakładka *Dla stolarza* → wpisz wycenę i zaznacz *Pokaż wycenę klientowi*.
3. **Klient (drugie okno):** zaloguj się, otwórz projekt, dodaj uwagę (*Dodaj uwagę* → klik na zdjęcie → opis).
4. **Stolarz:** odśwież widok (dane odświeżają się też same co ok. 20 s), odpowiedz klientowi. *Nowa wersja* → wgraj poprawione zdjęcie → zaznacz uwzględnione uwagi → opublikuj.
5. **Klient:** zobacz zielone pinezki, *Porównaj z wersją 1*, zamknij temat, kliknij *Akceptuję wizualizację*, zajrzyj do *Historia zmian* i *Kontakt i wycena*.

## Jak działa bezpieczeństwo

- Każde konto ma rolę `client` (domyślnie) albo `carpenter` (nadawana ręcznie SQL-em, nie da się jej zmienić z aplikacji).
- Reguły RLS w bazie sprawiają, że klient widzi wyłącznie swoje projekty, nie widzi notatek wewnętrznych, materiałów ani komentarzy oznaczonych jako niewidoczne, a wyceny tylko po jej udostępnieniu.
- Zdjęcia leżą w prywatnym buckecie i są pokazywane przez krótkotrwałe, podpisane adresy.
- Zamknięcie tematu i akceptacja wersji idą przez funkcje bazy, więc klient nie może przy okazji zmienić innych pól.

## Czego ta wersja demo NIE ma

- Powiadomień e-mail o nowej wersji (można dodać przez Supabase Edge Function lub Database Webhook).
- Automatycznego przenoszenia pinezek na zdjęcie z innej perspektywy (w tej wersji pinezki zostają w miejscu, stolarz może je przeciągnąć przyciskiem *Przesuń pinezki*).
- Aktualizacji na żywo (jest odświeżanie co ok. 20 s).
- Obsługi wielu stolarzy: aplikacja zakłada jednego stolarza (konto z rolą `carpenter`).
- Zgód i regulaminu (RODO), resetu hasła w interfejsie i podglądu filmów z Instagrama/TikToka (tylko linki).

## Test lokalny

```bash
python3 -m http.server 8000   # i otwórz http://localhost:8000
```
