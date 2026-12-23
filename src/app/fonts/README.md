# Fonts kept in this repository

`TwemojiCountryFlags.woff2`: "Twemoji Country Flags", version 0.1.10, unchanged from the npm package
[country-flag-emoji-polyfill](https://github.com/talkjs/country-flag-emoji-polyfill) by TalkJS (its code is under the
MIT license; none of it is used here). It holds only flags, as Windows draws a flag emoji as two letters. `globals.css`
applies it to the code points of the flags and to nothing else.

The drawings are from [Twemoji](https://github.com/twitter/twemoji), copyright Twitter, Inc and other contributors,
under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

`DMSans-*.woff2` and `BricolageGrotesque-*.woff2`: the text and the headings of the app, as Google Fonts serves them (DM
Sans v17, weights 400 to 700; Bricolage Grotesque v10, 700 and 800), unchanged. `latin` has what Portuguese and most of
western Europe need, `latin-ext` the letters of other languages that a city or a person may have. They are here so that a
build asks nothing from outside.

Both are under the SIL Open Font License 1.1, whose text is beside them: `OFL-DMSans.txt` (copyright 2014, The DM Sans
Project Authors) and `OFL-BricolageGrotesque.txt` (copyright 2022, The Bricolage Grotesque Project Authors).
