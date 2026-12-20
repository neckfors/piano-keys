# Piano Keys

**Open it: https://neckfors.github.io/piano-keys/**

An installable web app for learning the piano keys and their notes. Works offline, and can listen to a real piano
or use a MIDI keyboard.

- **Lessons**: nine short lessons that add a few keys at a time: C D, E F, those four together, G A B, all white keys, two
  black keys, three black keys, all black keys, all keys. First you see the new keys, then the app names one and you tap or
  play it. A wrong key turns red, and the right one yellow. A finished lesson can be done again straight away.
- **Notes**: every key is also shown as a note on the five lines. Switch off **Show the letter** in a lesson or in
  Practice to see only the note.
- **Practice**: choose which keys you want, then find them one by one while a timer runs down. You set the seconds for each
  key, also while playing. The keys you miss come more often, and it goes on until you stop.
- **Piano**: one octave coloured by your last 10 guesses for each key, from red to green. Ten right in a row gives the key a
  star, and one miss takes it away. Tap a key for its sound, its note and your last guesses.
- **Play**: freestyle. Play any key on your piano and the app names it, or play on the screen.
- **Listening** can be switched on or off at any time. The sound is analysed on the device; nothing is recorded or sent.

## MIDI keyboard

Plug it into the phone or computer and tap **Use a MIDI keyboard** on the Lessons tab. The browser asks for permission the first
time; after that it connects by itself. It works in lessons, Practice, Piano and Play, in any octave, and the microphone stays
off. The app is silent while you play it, unless you switch on **Sound from the app**. Needs Chrome or Edge, on Android or a
computer; iPhone browsers have no MIDI.

## Limits

- One key at a time, not chords.
- Keys above C7 (the last octave) are often too short and quiet to recognise.
- While listening, the app itself is silent, so it does not hear its own sound.
- The microphone needs https, or localhost.

## Run it

    py -3 -I serve.py

Then open http://localhost:8771. On localhost the offline part is off unless you add `?sw` to the address.

## Files

| File | What |
|---|---|
| `js/app.js` | start, tabs, lesson list, about, updates |
| `js/piano.js` | Piano tab, and the keyboard coloured by how well you know it |
| `js/staff.js` | notes on the five lines |
| `js/lesson.js` | the lesson screens |
| `js/practice.js` | Practice tab: choosing keys, the timer, the result |
| `js/lessons.js` | lesson contents, which question comes next, how well a key is known |
| `js/play.js` | freestyle, screen piano, microphone setup |
| `js/audio.js` | piano sound and microphone |
| `js/midi.js` | MIDI keyboard |
| `js/pitch.js` | works out which key is sounding |
| `js/keys.js` | key names and the on-screen keyboard |
| `js/store.js` | saved progress |

After any change run `py -3 -I build-sw.py`, so installed apps find the new version. `sw.js` is generated from `sw.template.js`.

## Publish

Push to `main`. GitHub Pages serves the repo as it is, and the app is listed on https://neckfors.github.io by itself.

## Tests

    node --test

The note detection can also be tested on real recordings. Put Salamander piano samples in a folder as 48 kHz mono raw
floats, named like the originals, and point `PIANO_SAMPLES` to it:

    ffmpeg -i C4.mp3 -t 5 -ac 1 -ar 48000 -f f32le C4.f32

## Credits

Piano sound: Salamander Grand Piano by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).

## Support

If you like the app, you can support the author on [PayPal](https://paypal.me/neckfors). Thank you!
