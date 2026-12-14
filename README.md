# Tolle Lege

A Catholic Bible reader with reading plans, made to live on your iPhone's home screen and work offline.

**Open it:** https://andrew-justice.github.io/tolle-lege/ — then in Safari tap Share → **Add to Home Screen**.

## What it does

- **Plans** for the whole Catholic Bible (73 books) in 1 year, 6 months, 3 months or 1 month, in three orders: cover to cover, the story in historical order (with Psalms and Proverbs alongside), or Old Testament, Psalms/Proverbs and New Testament in parallel. Daily portions are balanced by word count and end at natural breaks. If you fall behind, spread the rest over the remaining days or push the end date back.
- **The Catechism alongside the text.** Every verse the *Catechism of the Catholic Church* cites is marked; tap it to see the paragraphs that cite it, with a link to read them at the St. Charles Borromeo online edition.
- **The Catechism as a daily track.** Turn it on and the whole Catechism (2,865 paragraphs) is spread over the rest of your plan, each day starting at a heading, with its own check mark, XP and seals. If you own the Catechism as a DRM-free EPUB or Word file, import it under Settings to read the day's paragraphs in the app, offline; like the Ignatius import, it stays on your phone.
- **The Church Fathers.** Under every chapter: what Augustine, Jerome, Chrysostom, Ambrose, Basil, Gregory the Great, Origen, Aquinas's *Catena Aurea* and others wrote on it, verse by verse, with a passage on Today. Commentary loads a chapter at a time and is kept for offline reading; the coming week's is saved automatically, or save all of it (about 17 MB) in Settings.
- **Context for each day:** where the reading sits in the story, insights on key passages, places on maps, notes on the original languages, archaeology, and a timeline of biblical and world history.
- **Habits:** streaks with grace days, a short daily quiz, wax-seal badges, levels, highlights, notes and saved verses.
- **Themes:** Missal (white), Vellum (warm manuscript), Cloister (cool stone), Compline (blue-black) and Vigil (true black), with optional switching between a day and a night theme as your phone changes, and an accent color that follows the liturgical season or stays fixed.
- **Your Ignatius Bible.** The built-in text is the World English Bible, Catholic Edition (public domain). If you own the Ignatius Bible (RSV-2CE) as a DRM-free EPUB or a Word document, import it under Settings; it is read and stored on your phone only, and you can switch between the two texts.
- **Goodreads.** The Goodreads API is closed, so the Journey tab gives you your progress as a percentage or page number to paste, and opens your book page.

## Your data

Everything you do — plan, progress, notes, highlights and any imported text — stays in your browser's storage on your phone. Nothing is sent anywhere, and this repository holds only the app and public-domain text. Use **Settings → Export backup** now and then; deleting the home-screen app or clearing Safari's website data erases it.

## Sources

- Scripture: World English Bible, Catholic Edition, from eBible.org (public domain), verified against the publisher's signed release.
- Catechism: paragraph numbers, headings and Scripture citations only; the text itself is linked, not copied.
- Church Fathers: excerpts from the [Historical Christian Faith commentaries database](https://github.com/HistoricalChristianFaith/Commentaries-Database), limited to public-domain translations: Newman's *Catena Aurea* (1841–45), the Ante-Nicene and Nicene and Post-Nicene Fathers series and other translations printed before 1931, translations whose source note releases them into the public domain, and machine translations from Migne (marked as such). The database's fair-use excerpts of copyrighted translations are left out.
- Coastlines: Natural Earth (public domain). Unzipping in older browsers: fflate (MIT).
- Introductions, insights, quizzes, timeline and place notes were written for this app.

No build step: it's plain HTML, CSS and JavaScript served by GitHub Pages.
