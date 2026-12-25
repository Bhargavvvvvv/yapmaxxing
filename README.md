<h1 align="center">Yapmaxxing</h1>
<p align="center"><em>Thou shalt yap better.</em></p>
<p align="center"><a href="https://yapmaxxing.pages.dev/"><strong>Try Yapmaxxing →</strong></a></p>

Learn **1,000 advanced English words** through **2,000 short conversations** between Shakespeare and Elizabeth I. Each word has a plain-English meaning and a pronunciation guide with the stressed syllable in capitals.

![Shakespeare and Elizabeth use “gregarious” to describe a solo traveler who made twelve friends](docs/preview.png)

## Explore the feed

- Swipe up, scroll down, or press **↓** for the next word. Reverse to go back.
- Each browser shuffles the full collection. Finish all 1,000 words to start a new shuffle. Going back or reviewing a bookmark lets you revisit words deliberately.
- Choose **Another scene** to see the same word in a different conversation.
- Select **Save word** to keep a list in your browser. No account needed.

## Where the words live

A Cloudflare Pages Function reads the vocabulary from D1 and serves it at [`/api/words`](https://yapmaxxing.pages.dev/api/words). One request loads the full collection when the page opens. Swipes use the loaded words without any extra requests. The browser keeps the shuffled order, position and bookmarks in local storage. Clearing site data resets them.

Edit the vocabulary in D1 using the [schema](db/schema.sql). Cached changes can take up to 15 minutes to appear. Run `node scripts/vocabulary.mjs` to validate the public feed.

## Run locally

With Node.js 24, run these commands from the repository root. They copy the public feed into a local D1 database.

```sh
node scripts/stage.mjs
node scripts/vocabulary.mjs --local-seed
npx wrangler@4.177.0 d1 execute yapmaxxing-vocabulary --local --file .wrangler/local-seed.sql
npx wrangler@4.177.0 pages dev dist --d1 DB=f7c7d400-73d3-41ed-9563-9b6eb437ae46
```

## Credits

Vocabulary selection used [wordfreq](https://github.com/rspeer/wordfreq) for frequency screening. Pronunciation guides were adapted from the [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) ([license](assets/cmudict-LICENSE.txt)) and supplemented with manual respellings.

Public-domain engravings of [Shakespeare](https://commons.wikimedia.org/wiki/File:Britannica_Shakespeare_Droeshout_Engraving.jpg) and [Elizabeth I](https://commons.wikimedia.org/wiki/File:ElizabethIEngraving1675.jpg) via Wikimedia Commons. Fonts are [Fraunces](assets/fraunces-LICENSE.txt) and [DM Sans](assets/dmsans-LICENSE.txt).
