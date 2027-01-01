# TV Tracker

A TV Time–style show tracker built with Expo (SDK 58), Expo Router tabs, and TypeScript.

## Run

```bash
npm install
npx expo start        # press a (Android), i (iOS), w (web) — or scan the QR code with Expo Go
```

## Data sources (free)

- **[TMDB API](https://developer.themoviedb.org/docs)**: movies only. It needs a free key (non-commercial use; a commercial app needs a paid license) and is called from the `movies` Supabase function, so the key never reaches the app. TMDB's logo and notice on the Profile tab are required.
- **[TVmaze API](https://www.tvmaze.com/api)**: shows, seasons, episodes, cast/crew, and daily broadcast and streaming schedules. It's updated continuously, so new releases and premieres show up automatically. Data is CC BY-SA, and the app credits TVmaze on the Profile tab.
- **[Wikipedia REST API](https://en.wikipedia.org/api/rest_v1/)**: actor and crew biographies.

## Features

| Tab | What it does |
| --- | --- |
| **Shows** | Watch list: *Continue watching* (an episode marked as still watching), *Watch next* (with one-tap "mark watched"), *Not watched in a while* (an unwatched episode has been out for 30 days with nothing watched since, or 5 releases were missed), *Not started yet*, *Coming up* (caught up, next episode listed), *Not announced yet* (caught up, not ended, nothing listed), *Finished* (series ended, everything watched) |
| **Discover** | Search shows & people, **For you**: *Picked for you*, *Because you watch …*, then what's trending, premiering and on today, limited to shows like the ones you follow. **All shows**: a gallery of every show on TVmaze, sorted by popularity, rating, release date or name and filtered by category, service, type, release years, rating, status and language |
| **Calendar** | Your shows' episodes as one timeline that opens at today (past episodes above, upcoming below, watched ones dimmed, floating *Today* button to jump back), plus a 9-day TV guide (US/UK/CA/AU TV + streaming) |
| **Profile** | TV time watched (months/days/hours), episode and show stats, progress per show, and the settings: *My experience* (services, hidden suggestions, notifications), *Backup*, *Account*. Sign out, *Reset data* and *Delete account* are at the bottom; the last two need a typed phrase |

**Movies** has its own tab with only your own movies (finding new ones is under Discover → Movies), kept apart from the shows: its own list on the device (`store/movies.tsx`) and its own table in Supabase. A movie's page lists its series in order with a *Watch first* reminder, then the rest of its world, then similar movies from outside it. Worlds such as Star Wars, Marvel and Middle-earth can be listed in release or story order, with or without their TV series; these lists are kept by hand in `lib/worlds.ts`, because TMDB has no story order. To set it up, run `supabase/movies.sql`, save a TMDB key as the `TMDB_API_KEY` secret under Supabase → Edge Functions → Secrets, and run `supabase functions deploy movies`.

Detail screens: **Show** (summary, seasons/episodes with watch toggles, cast & crew, info, links), **Episode** (synopsis, air info, guest stars, director/writer, prev/next), **Person** (bio, birthday/age, filmography).

**Where to watch:** every show carries a badge with its service (Hulu, Disney+, HBO Max, ...). Pick yours under *Profile → My streaming services* to highlight them, and use the chips on **Shows** and **Discover** to filter by one or all of them. Discover also filters by category, type, rating and status, and can hide shows you follow. Only streaming services are listed: TV networks are shown as the service that normally carries them (CBS → Paramount+, see `lib/services.ts`), and shows without a known one get no badge. This is not a per-country availability check. The choice is stored on the device only.

A show with more than three seasons folds them into one row. Below the seasons, *Related series* lists spin-offs and sister shows, from a list of families in `lib/related.ts` based on TVmaze's relation pages (its API has no such data), plus shows with the same "Title: Subtitle" pattern.

*You might also like* comes below that, with up to 12 similar shows: handpicked ones (`lib/picks.ts`), others by the same creators, then the closest matches by category, popularity, rating and age. Shows you follow are left out. Discover's *For you* uses the same suggestions for all your shows (`lib/taste.ts`); pull it down to rebuild them after changes. Both only read your list.

**Hold down a suggested show** for a menu: *Add to my shows*, *Hide this show* (only that one), *Not for me* and *Watch trailer*. *Not for me* hides the show and moves similar ones down (`lib/rejections.ts`); several of one kind push that kind out. The ••• beside a *Because you watch* title switches the row to another of your shows or stops suggestions from that show, which stays in your list. All of it can be undone from the message that follows or under *Profile → My experience → Hidden suggestions*. These choices are stored on the device only, apart from your shows and progress.

**The show list:** TVmaze can't browse or filter all shows, so `supabase/catalog.sql` keeps a copy in Supabase that the `sync-catalog` function refreshes every night. To set it up, run that file after `notifications.sql` and run `supabase functions deploy sync-catalog`. Without it, *All shows* and the suggestions stay empty and the rest works as before.

Remakes are listed separately from related series. Crossover episodes are tagged on *Shows* and in the season list, and the episode page links every part in watching order. Before an episode that depends on unwatched parts in other shows, a "Watch first" reminder lists them. They are found by shared "Part N" titles between related shows, by summaries that mention a crossover, and from the list in `lib/crossovers.ts`.

Watching the last episode of a series that has ended shows a "That's all, folks!" banner, which also stays on the show's page.

**Checks:** tap one for watched and tap it again to take that back. Hold it down for *still watching*: the circle is half filled, the episode or movie moves to *Continue watching* at the top of its tab, and it doesn't count as watched until it is tapped. Started episodes are kept in `started` in the tracker data, started movies in `watchingAt`.

If you mark an episode or a whole season as watched while earlier aired episodes are still unwatched, you're asked whether to mark them all, just this one/season, or cancel. Likewise, unmarking an episode or season while later episodes are still marked watched asks whether to unmark those too.

Trailers: TVmaze has no video data, so the YouTube buttons on show pages ("Watch trailer"), season rows and episode pages ("Find episode promo") open a YouTube search for the trailer/promo (the YouTube app on a phone, if installed).

Time zones: all dates and times are shown in the device's time zone, so an episode airing 9 PM in New York appears on the next day for viewers in Europe/Asia. The TV guide and "On TV tonight" also group shows by your local day.

## Moving your data between devices

Your followed shows and watched episodes are stored on the device. Go to **Profile → Backup** or **Profile → Account** to move them:

- **Backup file (no account):** *Save backup file* downloads (web) or shares (phone) a `tvtracker-backup-YYYY-MM-DD.json` file. Use *Restore from backup* on the other device to load it. The backup is combined with what's already there, so nothing is lost.
- **Cloud sync (Supabase account):** sign in with the same email on each device. Changes sync automatically: a couple of seconds after each change, when the app opens or comes back to the foreground, and every 2 minutes. Unwatching an episode or removing a show also syncs.
- **Render previews** (`…-pr-15.onrender.com`) load a copy of your shows when you sign in and never save anything back, so an update can be tried out safely (`lib/preview.ts`).

### One-time Supabase setup (free tier)

1. Create a project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, paste and run [supabase/schema.sql](supabase/schema.sql). It creates the `tracker_state` table with row-level security, so each user can only read and write their own data.
3. Copy `.env.example` to `.env.local`. Fill in the **Project URL** and the **Publishable key** (`sb_publishable_...`). Both are under the **Connect** button at the top of the dashboard, or under **Project Settings → API Keys** (the URL is also under **Project Settings → Data API**). Never use a *Secret* key in the app. The legacy `anon` key also works, set as `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
4. Restart `npx expo start`.
5. Run `supabase functions deploy delete-account`, which *Delete account* uses. Without it the button shows an error and deletes nothing.

**Password reset emails.** *Forgot password?* emails a code. Supabase's own email service only writes to members of your Supabase organization, so connect an email account, for example Gmail:

1. Turn on 2-Step Verification for the Google account and create an app password at https://myaccount.google.com/apppasswords.
2. Supabase → **Authentication → Emails → SMTP Settings**: turn on custom SMTP. Sender email and username: the Gmail address. Sender name: `TV Tracker`. Host: `smtp.gmail.com`. Port: `465`. Password: the app password, without spaces.
3. **Authentication → Emails → Reset password**: set the subject to `{{ .Token }} is your TV Tracker code` and paste [supabase/templates/recovery.html](supabase/templates/recovery.html) as the message (it contains the app's address).

4. For *Email me a code instead* (signing in without a password), do the same under **Magic link** with [supabase/templates/magic_link.html](supabase/templates/magic_link.html).

To send from another address later, change only the SMTP settings. Nothing about the sender is in the app. Never put the app password in this repository.

New accounts must confirm their email by default. You can turn this off under **Authentication → Sign In / Providers → Email → Confirm email**.

### Installing and sharing

The first time someone opens the link in a browser, the app asks whether to download it as a web app or continue in the browser (`components/InstallInvite.tsx`, `lib/install.ts`). In Chrome, Samsung Internet and desktop Edge the button opens the browser's own install window, usually at once. Other Android browsers only make bookmarks, so a new visitor is moved to Chrome before the question, or with the button when the browser doesn't allow that. Apple's browsers don't allow such a button and get short steps. Private windows can't install web apps. It asks once; later it is under **Profile → Download as a web app**, next to **Share TV Tracker**.

After that choice the system's own notification question opens, without a question from the app first: in the browser with the tap on *Continue in the browser*, in the installed app when it is first opened (iPhones only allow it on the first tap). It is shown once. When allowed, notifications turn on by themselves after signing in, or with the first show if **Anonymous sign-ins** are enabled in Supabase.

### Notifications

Turn them on under **Profile → My experience → Notifications**. At 10 AM and 8 PM in the device's time zone you get at most one notification, covering unwatched episodes of your shows that came out since the previous one: "A new episode of X is out." for one, "You have new episodes out." for several, nothing when there are none. The same notification tells you when a saved movie comes out, when an episode or movie gets a different release date, and when a new season gets its first date. For that, the release dates at the previous notification are kept in `notification_devices.release_dates`. Opening the app doesn't cancel it.

This works in the web app. On iPhone and iPad it has to be opened from the Home Screen (Safari → Share → Add to Home Screen). Installed iOS/Android builds also need an EAS project (`npx eas-cli@latest init`) with push credentials.

Server setup, once:

1. Run [supabase/notifications.sql](supabase/notifications.sql) in the Supabase SQL Editor. It creates the tables and the schedule.
2. Deploy both functions. They check access themselves, so JWT verification stays off (already set in `supabase/config.toml`; in the dashboard turn off *Verify JWT*):

   ```bash
   supabase link --project-ref YOUR_PROJECT_REF
   supabase functions deploy notification-device
   supabase functions deploy dispatch-notifications
   ```

3. Turn on notifications in the app and use **Send a test notification**. The first device to register creates the push keys and tells the schedule which project to call.

People need to be signed in, unless you enable **Authentication → Sign In / Providers → Anonymous sign-ins**.

## Deploy the web app on Render

[render.yaml](render.yaml) deploys the web version as a free static site (`npx expo export --platform web` → `dist/`, with every path rewritten to `index.html`).

1. Push this folder to a GitHub/GitLab repo (`.env.local` is git-ignored and stays private).
2. Render dashboard → **New → Blueprint** → pick the repo → enter `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` → **Apply**.
3. In Supabase → **Authentication → URL Configuration**, set **Site URL** to your Render URL (e.g. `https://tv-tracker.onrender.com`) so confirmation emails link back to the app.

Every push redeploys. The `EXPO_PUBLIC_*` values are baked in at build time, so after changing them use **Manual Deploy → Clear build cache & deploy**.

The web home-screen icon is a black square with red **TV** above **Tracker**, both the same width. The manifest and Apple touch icon are configured in `public/`. After deploying an icon change, remove the old home-screen shortcut and add the site again; phones can cache the old icon. This adds home-screen branding, not offline support.

## Structure

```
app/              Expo Router screens: (tabs)/, show/[id], episode/[id], person/[id]
components/       Shared UI (posters, rows, buttons, segmented control)
lib/tvmaze.ts     Typed TVmaze client with caching, a concurrency limit, and 429 retry
lib/wikipedia.ts  Biography lookup
lib/useMyShows.ts Per-show progress (next episode, aired/watched counts)
store/tracker.tsx Followed shows + watched episodes, persisted with AsyncStorage
store/sync.tsx    Supabase sign-in + automatic cloud sync
lib/trackerData.ts Data format + conflict-free merge used by sync and restore
lib/backup.ts     Backup file export/import
```
