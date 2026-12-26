<h1 align="center"><img src="assets/quotes.svg" width="32" alt=""> Yapmaxxing</h1>
<p align="center"><em>Thou shalt yap better.</em></p>

<p align="center">
  Learn <strong>2,000 advanced English words</strong> through <strong>4,000 three-line chats</strong><br>
  between Shakespeare and Queen Elizabeth I.
</p>

<p align="center"><strong><a href="https://yapmaxxing.pages.dev/">Start swiping →</a></strong></p>

<p align="center">
  <a href="https://yapmaxxing.pages.dev/">
    <img src="docs/preview.png" width="680" alt="Shakespeare calls Elizabeth gregarious after she returns from a solo trip with twelve new friends.">
  </a>
</p>

## One word per swipe

Each card shows what a word means, how to say it and when to use it. Stress the syllable in capitals, as in grih-**GAIR**-ee-uhs.

- **Swipe up**, scroll down or press **↓** for the next word. Reverse to go back.
- **Another scene** shows the same word in a different conversation.
- **Save word** adds it to your personal list. No account needed.

Each shuffle covers the full collection without repeats. Your browser saves your place and bookmarks between visits.

## Under the hood

One request to [`/api/words`](https://yapmaxxing.pages.dev/api/words) loads the full collection. Swipes are local. A Cloudflare Pages Function reads the [vocabulary table](db/schema.sql) in D1 and caches the result for up to 15 minutes.

<details>
<summary><strong>Run locally</strong></summary>

Use Node.js 24. From the repository root, copy the live vocabulary into local D1 and start the site.

```sh
node scripts/stage.mjs
node scripts/vocabulary.mjs --local-seed
npx wrangler@4.177.0 d1 execute yapmaxxing-vocabulary --local --file .wrangler/local-seed.sql
npx wrangler@4.177.0 pages dev dist -c wrangler.jsonc -c limiter/wrangler.jsonc
```

Open the URL Wrangler prints. Run `node --test` to check the shuffle and API policies, and `node scripts/vocabulary.mjs` to validate the live feed.

</details>

<details>
<summary><strong>API rate limiting</strong></summary>

A [private Worker](limiter/wrangler.jsonc) checks each vocabulary request before the cache or D1. The limit is approximately 60 reads per minute per IP at each Cloudflare location. A 429 response asks the browser to retry after 60 seconds.

Deploy the Worker before the first Pages deployment and whenever the limiter changes. Pages connects to it through the `LIMITER` service binding.

```sh
npx wrangler@4.177.0 deploy -c limiter/wrangler.jsonc
```

</details>

<details>
<summary><strong>Credits</strong></summary>

- Word frequency data from [wordfreq](https://github.com/rspeer/wordfreq).
- Pronunciation guides adapted from the [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) with manual adjustments ([license](assets/cmudict-LICENSE.txt)).
- Public-domain engravings of [Shakespeare](https://commons.wikimedia.org/wiki/File:Britannica_Shakespeare_Droeshout_Engraving.jpg) and [Elizabeth I](https://commons.wikimedia.org/wiki/File:ElizabethIEngraving1675.jpg) via Wikimedia Commons.
- Typefaces include [Fraunces](assets/fraunces-LICENSE.txt) and [DM Sans](assets/dmsans-LICENSE.txt).

</details>
