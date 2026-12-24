# Scripture Mastery Games

Free scripture memorization games for families, organized around the Come, Follow Me schedule. Each week it picks the mastery verse that goes with that week's reading, plus a few earlier verses to review. The games are flashcards, disappearing words, verse builder, match game, word search, hangman, Scripture Jeopardy, and a "Which verse?" quiz, and you can add any verse you like.

- `index.html` is the whole site, with no build step.
- `years.json` holds every Come, Follow Me week from 2022 through 2027 and the mastery verses for each week.
- `games.js` and `games.css` hold the Hangman, Jeopardy and "Which verse?" games.
- `play/` is the phone page for Jeopardy: a private host view with the answers, and buzzers. `jp-room.js` links phones to the shared screen through Firestore, and `qrcode.js` (Kazuhiko Arase, MIT license) draws the codes to scan. Each team also has a number key (1 to 4) as a buzzer, which needs no setup.
- `all-passages.json` holds all 155 Scripture Mastery and Doctrinal Mastery passages, which the "Add a verse" search uses.
- `cloud.js` and `cloud-config.js` add optional Google sign-in that saves "I know it" marks and added verses to the person's account through Firebase (free plan). It stays hidden until `cloud-config.js` has the Firebase settings. `firestore.rules` holds the database security rules, and `CLOUD-SETUP.md` explains the one-time setup.

Memorization games always use the full verse text. Key phrases only appear in the match game.

Bible text is the King James Version (public domain). It is hosted free on GitHub Pages.
