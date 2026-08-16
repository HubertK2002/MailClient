# HK Mail — klient (frontend)

Klient pocztowy (React + Vite + urql) do API **HK Mail** (osobne repo *MailApi*). Jedna aplikacja obsługuje admina i konta demo — widok dobiera się po zalogowaniu (typ konta).

---

## Wymagania

- **Node.js 20+** i **npm** (na serwerze wystarczą do zbudowania; gotowe pliki to statyczny HTML/JS/CSS)
- Serwer WWW do serwowania plików statycznych (**Nginx**, Apache, Caddy…)

---

## Konfiguracja

Adres API ustawia się **przy budowaniu** (zmienna `VITE_*` wchodzi w bundla). Utwórz plik `.env` (albo `.env.production`):

```dotenv
VITE_API_URL=https://api.twojadomena.pl
```

Klient dokleja do tego `/graphql`. Adres musi wskazywać na wdrożone API.

---

## Build

```bash
npm install
npm run build      # tworzy katalog dist/ z gotowymi plikami
```

Wynik (`dist/`) to statyczna aplikacja — kopiujesz ją na serwer i serwujesz.

---

## Serwowanie (Nginx)

Skopiuj `dist/` na serwer (np. `/var/www/hkmail-client`) i podaj jako root. Ważny jest **fallback do `index.html`** (to SPA):

```nginx
server {
    listen 80;
    server_name poczta.twojadomena.pl;
    root /var/www/hkmail-client;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

HTTPS: `sudo certbot --nginx -d poczta.twojadomena.pl`.

> Pamiętaj, by w API (`config/cors.php`) dodać ten adres do `allowed_origins`.

---

## Aktualizacja

```bash
git pull
npm install
npm run build
# skopiuj świeże dist/ na serwer (rsync/scp), np.:
rsync -a --delete dist/ user@serwer:/var/www/hkmail-client/
```

---

## Rozwój lokalny

```bash
npm run dev        # serwer deweloperski z HMR (domyślnie http://localhost:5174)
```

W dev `VITE_API_URL` bierze się z lokalnego `.env` (np. `http://localhost:8000`).
