# Bok! Learn Croatian

A picture-based Croatian course for complete beginners. It is a plain website: no accounts, nothing to compile, no internet needed once it is on your computer.

## Move it to your computer

1. Save `bok-croatian.zip` from your iPad (Files app, AirDrop, iCloud Drive or email).
2. On the computer, unzip it somewhere permanent, such as Documents.

## Run it

**An iPad or iPhone cannot run the unzipped folder by itself.** Tapping `index.html` in the Files app only shows a preview. Use the computer as described below.

**On the computer only:** double-click `index.html`. Nothing to install.

**On your iPhone and iPad too:** the computer shares the site over your home Wi-Fi.

1. Install Node.js (the LTS version) from https://nodejs.org. You do this once.
2. Start the site:
   - Windows: double-click `start-windows.bat`. If the firewall asks, allow private networks.
   - Mac: double-click `start-mac.command`. If macOS blocks it, open Terminal, type `cd ` (with a space), drag the folder in, press Return, then run `node serve.js`.
3. The window shows an address for your iPhone or iPad, such as `http://192.168.1.20:8080`. Open it in Safari while on the same Wi-Fi.
4. In Safari, tap Share, then Add to Home Screen, to open it like an app.

The computer must be on, with that window open, for the iPhone and iPad to load the site. Anyone on your home network can open it.

## Your progress

Each person types their name the first time, and their progress is saved under it. Tap the name to switch person. There are no passwords, so anyone on your home Wi-Fi can open any name.

When the site is started with `start-windows.bat` or `start-mac.command`, progress is saved on the computer in `data/progress.json`, and the same name works on every device. Copy that file to back everyone up. Each device also keeps its own copy, so lessons go on if the computer cannot be reached, and the two are combined later. If you refresh or close the page during a lesson, it reopens at the same question on that device. If you open `index.html` by double-click, progress stays in that browser only. Use `http://localhost:8080` to save it with everyone else's. To move progress by hand, use **Me > Backup**.

## Speaking

Lessons ask you to say words and sentences out loud, and **Practice > Speaking practice** does only that. A miss never counts as a mistake.

Tap the microphone, allow it, and say the word. The site always listens for Croatian, whatever the keyboard is set to, and the sound never leaves the device. The first tap downloads about 40 MB, which the browser then normally keeps.

- **It works** on an https address (such as GitHub Pages) and on the computer at `http://localhost:8080`, in browsers from about 2023 on (iPadOS and iOS 16.4).
- **On the home Wi-Fi address,** browsers block the microphone. Use the microphone key on the Croatian keyboard instead. **Me > Speaking** shows how to add it.
- **In an older browser, or with `index.html` opened directly,** the browser's own speech recognition is used if it has one. That may send the sound to its maker, such as Google or Apple.

## Hints

Most questions have a **Hint** button. Typing shows one more letter of each word per tap, a sentence gets its next word, and a choice loses a wrong option. Nothing is taken away for using one, but the word comes back for review sooner and the lesson does not count as perfect.

## Croatian audio

The site has its own recordings of every word and sentence in `sound/`, so there is nothing to install. They are made by a computer voice (Supertonic 3, voice M1). Each one loads only when it is played. If one cannot be played, the Croatian voice of the device or browser is used if there is one. **Me > Croatian voice** has a test button and what to do when there is no sound.

## Add or fix lessons

The first version of each lesson is in `js/course.js`, and two more versions with other words are in `js/more.js`. Each file has a short guide at the top. Example word:

    kruh: ['kruh', 'bread', '🍞', 'm'],

After a change, run `node tools/check.js`. It finds missing words and recordings, answers that are not among the options and missing pictures. Never rename the id of an existing word or lesson, because saved progress points to it.

For a new picture, download the matching SVG from https://github.com/jdecked/twemoji into `img/`. Until you do, the site shows the device's own emoji.

## What is where

| File | What it does |
| --- | --- |
| `js/course.js` | Words, sentences, grammar cards |
| `js/more.js` | Two more versions of every lesson |
| `js/engine.js` | Builds questions, checks answers, schedules reviews |
| `js/app.js` | Screens, sound, saved progress |
| `js/sync.js` | Combines two copies of someone's progress |
| `data/progress.json` | Everyone's saved progress. Made the first time someone types a name |
| `js/sound.js` | Which recording goes with which text |
| `sound/` | The Croatian recordings |
| `js/ear.js`, `js/ear-worker.js` | The microphone button: records, and recognises Croatian on the device |
| `speech/` | The speech recogniser, its Croatian model and their licences |
| `css/style.css` | Colours, and the iPhone, iPad and computer layouts |
| `serve.js` | Shares the site on your home network and saves progress |
| `tools/check.js` | Checks the course for mistakes |

## Before sharing it with others

- Ask a native speaker to read `js/course.js` and `js/more.js`. The lessons have not had a native review yet.
- Keep the credits on the Me page: pictures are Twemoji (CC BY 4.0), the font is Nunito (SIL Open Font License), speech recognition is tinyasr (Apache 2.0), and the voice is made with Supertonic 3 (OpenRAIL-M), which asks you to say that it is computer-made. Keep the licence files in `speech/` too.
- Never upload the `data` folder. It holds people's names and progress. `.gitignore` leaves it out.
- On GitHub Pages there is no server, so progress stays in each person's browser.

## Copyright

© 2026 Fernando Cossich Jr. All rights reserved.

This covers the code and the lessons. Parts made by others keep their own licences: the Twemoji pictures (CC BY 4.0), the Nunito font (SIL Open Font License) and the speech recognition files (see `speech/NOTICE.txt`). The recordings were made with Supertonic 3 (see `sound/NOTICE.txt`).
