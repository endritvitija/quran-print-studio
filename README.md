# Quran Print Studio

Compose and export an Arabic–Albanian word-by-word Quran as a print PDF. The editor runs locally
with a local `albanian-wbw.json`, 604 Uthmanic V2 page fonts and Source Serif 4.

## Run locally

Use Node.js 18 and Yarn Classic. Place your copy of `albanian-wbw.json` in the project root
alongside `package.json` before starting the editor. Git ignores this file.

```sh
yarn install --frozen-lockfile
yarn playwright install chromium
yarn dev
```

Open [Print Studio](http://localhost:3000/). The original
[/print-studio](http://localhost:3000/print-studio) address also works. Choose **B5 — Traditional
Word-by-Word** for the Quran border. Open **Book labels** to rename a surah or xhuz and set the
starting page number. Smart, Fixed lines and Original Mushaf layouts are also available. The preview
starts with six pages. Choose **Generated pages** in the export dialog to print a short proof.

- [Layout controls, font provenance and verification](docs/print-studio.md)
- [Traditional B5 proof](exports/print-studio/Traditional-six.pdf)
- [El-Bekare 2:17–24](exports/print-studio/Traditional-2-17-24.pdf)

## Development

Run `yarn typecheck`, `yarn lint`, `yarn lint:scss` and `yarn test` for local checks. Unit tests use
synthetic words when the local JSON is absent. Browser tests require the real file. Run
`yarn test:integration` for the Chromium tests, or `PRINT_FULL=1 yarn test:integration` to include a
complete PDF export.

Use `yarn build` and `yarn start` for a production build. The PDF endpoint needs a Node server with
Chromium installed. Keep it on a trusted network unless you add access and rate controls.

## Credits

This project was separated from the
[Quran.com Next.js frontend](https://github.com/quran/quran.com-frontend-next). It retains the
original chapter and juz metadata and Quran page fonts. See the
[Source Serif 4 license](public/fonts/lang/SourceSerif4/LICENSE.txt) and the
[font and content notes](docs/print-studio.md#text-and-font-provenance) before distribution.
