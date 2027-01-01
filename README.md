# Vouch

Places rated by people you trust. A test web app: open it in Safari or Chrome, or add it to your home screen.

Live at: https://quickdraw10.github.io/Vouch/

## How it is built

- `index.html`: layout, styles and themes
- `app.js`: the app
- `config.js`: the Supabase project URL and publishable key (safe to be public)
- `supabase/setup.sql`: the database tables and privacy rules. Run it once in Supabase › SQL Editor.
- `supabase/002_public_follow_saves.sql`: update 2 (public reviews, following, invite links, saved places, edit times). Run it once, after setup.sql.
- `supabase/003_categories_names_tips.sql`: update 3 (sub-categories, first/last/nickname, general tips). Run it once, after update 2.
- `supabase/004_links_and_saves.sql`: update 4 (website and social links for places, a link on your review, and every place you've rated added to your map). Run it once, after update 3.
- `supabase/005_extra_categories.sql`: update 5 (a place can be in up to 3 categories). Run it once, after update 4.
- `supabase/006_silence_experience.sql`: update 6 (Experience score on reviews, silence a friend). Run it once, after update 5.
- `supabase/007_suggestions.sql`: update 7 (beta suggestions and owner inbox, your own theme colours). Before running, replace YOUR-LOGIN-EMAIL on the last line with your login email. Run it once, after update 6.
- `supabase/008_food_hygiene.sql`: update 8 (official Food Standards Agency food hygiene ratings on places that serve or sell food). Run it once, after update 7.
- `supabase/009_walks.sql`: update 9 (walks and runs: recorded, drawn or imported from GPX, with difficulty and miles). Run it once, after update 8.

Hosting is GitHub Pages. The database, sign-in and photo storage are Supabase. Maps are OpenStreetMap tiles, and place search uses OpenStreetMap Nominatim.

## One-time Supabase settings

1. SQL Editor: run `supabase/setup.sql`.
2. Authentication › URL Configuration: set Site URL to `https://quickdraw10.github.io/Vouch/` and add the same address under Redirect URLs.
3. Authentication › Sign In / Providers › Email: turn off "Confirm email" for testing, so new accounts work straight away without waiting for an email.

## Never commit

The Supabase secret / service_role key. It must never appear in this repository.

## Mobile data

- `sw.js` (a service worker) keeps the app, its libraries, map squares and photos on the phone after the first visit, so going back to them uses no data. It never stores reviews, friends or sign-in details.
- New photos are uploaded twice: full size (max 1600px) and a small copy (`…_t.jpg`, 480px, about 30–40 KB) used in photo strips. Older photos without a small copy fall back to the full one.
- **Me → Mobile data → Data saver**: Automatic (follows Android's data saver), On or Off. On means small photos everywhere (tap for full size), background refresh every 5 minutes instead of every minute, and no automatic hygiene lookups.
