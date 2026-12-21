![npm](https://img.shields.io/npm/v/web-locale-kit)
![bundle size](https://img.shields.io/bundlephobia/minzip/web-locale-kit)
![types](https://img.shields.io/npm/types/web-locale-kit)

*English · [한국어](./README.ko.md)*

# web-locale-kit

A TypeScript locale detector for every browser from IE 9 up.

- Detects the user's languages, timezone, UTC offset and text direction (RTL/LTR) from `navigator` and `Intl`.
- Parses BCP 47 tags and builds their fallback chains and likely scripts and regions.
- Picks the best of the locales an app ships for the user.

```bash
npm install web-locale-kit
```

## API at a glance

| Member | Type | Description |
| --- | --- | --- |
| `LocaleKit.version` | `string` | Installed package version |
| `LocaleKit.language` | `string \| null` | Primary tag (`"ko-KR"`), `null` when none is detected |
| `LocaleKit.languages` | `readonly string[]` | Detected tags in preference order · can be overridden |
| `LocaleKit.subtags` | `LocaleSubtags \| null` | Subtags of `language` |
| `LocaleKit.fallbacks` | `readonly string[]` | Fallback chain of `language`, most specific first |
| `LocaleKit.timezone` | `string \| null` | IANA timezone (`"Asia/Seoul"`), `null` when none is detected |
| `LocaleKit.offset` | `number` | Minutes ahead of UTC (Seoul `540`) |
| `LocaleKit.rtl` | `boolean` | Whether the primary language is RTL |
| `LocaleKit.parse(tag)` | `LocaleSubtags \| null` | Subtags of a tag, `null` when malformed |
| `LocaleKit.expand(tag)` | `readonly string[]` | Fallback chain of a tag, `[]` when malformed |
| `LocaleKit.maximize(tag)` | `LocaleSubtags \| null` | The tag with its likely script and region (`"ko"` → `"ko-Kore-KR"`) |
| `LocaleKit.lookup(supported, fallback?)` | `string \| null` | Best entry of `supported` for the user, else `fallback` (default `null`) |
| `LocaleKit.reset()` | `void` | Drops a `languages` override and detects languages, timezone and offset again |

`LocaleSubtags`

| Field | Type | Description |
| --- | --- | --- |
| `tag` | `string` | Normalized tag, extension sequences included |
| `baseName` | `string` | Tag without extension sequences |
| `language` | `string` | Language subtag, lower case (`"zh"`) |
| `script` | `string \| null` | Script subtag, title case (`"Hant"`) |
| `region` | `string \| null` | Region subtag, two upper-case letters or three digits (`"TW"`, `"419"`) |
| `variants` | `readonly string[]` | Variant subtags, lower case (`["valencia"]`) |
| `extensions` | `readonly string[]` | Extension and private-use sequences, lower case (`["u-ca-buddhist"]`) |

---

## ESM

```js
import LocaleKit from 'web-locale-kit'

console.log(LocaleKit.language)  // "ko-KR"
console.log(LocaleKit.languages) // ["ko-KR", "en-US"]
console.log(LocaleKit.timezone)  // "Asia/Seoul"
console.log(LocaleKit.offset)    // 540 (UTC+9, in minutes)
console.log(LocaleKit.rtl)       // false

document.documentElement.lang = LocaleKit.language || 'en'
document.documentElement.dir = LocaleKit.rtl ? 'rtl' : 'ltr'
```

## CommonJS

```js
const { default: LocaleKit } = require('web-locale-kit')

console.log(LocaleKit.language, LocaleKit.timezone)
```

## UMD (browser `<script>`)

```html
<script src="https://unpkg.com/web-locale-kit/dist/locale-kit.umd.min.js"></script>
<script>
    var locale = window.LocaleKit.default

    document.documentElement.lang = locale.language || 'en'
    document.documentElement.dir = locale.rtl ? 'rtl' : 'ltr'
</script>
```

## TypeScript

```ts
import LocaleKit, {
  type LocaleKitInstance,
  type LocaleSubtags,
} from 'web-locale-kit'

const lang: string | null = LocaleKit.language
const isRTL: boolean = LocaleKit.rtl
const chain: readonly string[] = LocaleKit.fallbacks
const locale: string | null = LocaleKit.lookup(['en', 'ko'], 'en')

function regionOf(tag: string): string | null {
  const parsed: LocaleSubtags | null = LocaleKit.parse(tag)

  return parsed === null ? null : parsed.region
}
```

## Where the values come from

| Value | Sources, in order | When none is detected |
| --- | --- | --- |
| `languages` | `navigator.languages` → `navigator.language` → `navigator.userLanguage`, `browserLanguage`, `systemLanguage` (IE) → `Intl.DateTimeFormat().resolvedOptions().locale` | `[]` |
| `timezone` | `Intl.DateTimeFormat().resolvedOptions().timeZone` | `null` |
| `offset` | `new Date().getTimezoneOffset()` with its sign flipped | `0` |

- `languages` collects every source in this order. Malformed tags are dropped, and of tags with the same `baseName` the first is kept.
- Extension sequences are dropped: `en-US-u-ca-buddhist` is recorded as `en-US`. `parse()` on the original tag keeps them.
- In Node, the process's `navigator.language` (Node 21.2+) and `Intl` are detected.

## Subtags

```js
// LocaleKit.language === 'zh-Hant-TW'
LocaleKit.subtags.language   // 'zh'
LocaleKit.subtags.script     // 'Hant'
LocaleKit.subtags.region     // 'TW'

LocaleKit.parse('ca-ES-valencia')
// { tag: 'ca-ES-valencia', baseName: 'ca-ES-valencia', language: 'ca',
//   script: null, region: 'ES', variants: ['valencia'], extensions: [] }

LocaleKit.parse('en-US-u-ca-gregory')
// { tag: 'en-US-u-ca-gregory', baseName: 'en-US', language: 'en',
//   script: null, region: 'US', variants: [], extensions: ['u-ca-gregory'] }

LocaleKit.parse('ko_KR.UTF-8@euro')  // POSIX form → { tag: 'ko-KR', … }
LocaleKit.parse('zh-yue-HK')         // null
LocaleKit.parse('not a locale')      // null
```

- `subtags` holds the subtags of `language`. Its `extensions` is always `[]`.
- `parse()` returns `null` for extended language subtags (`zh-yue-HK`; the same language is written `yue-HK`), irregular legacy tags (`i-klingon`) and tags with private-use subtags alone (`x-foo`).
- Deprecated codes stay as written (`iw`).

## Likely subtags

```js
LocaleKit.maximize('ko').tag                // 'ko-Kore-KR'
LocaleKit.maximize('zh-TW').tag             // 'zh-Hant-TW'
LocaleKit.maximize('zh-Hant').tag           // 'zh-Hant-TW'
LocaleKit.maximize('sr-ME').tag             // 'sr-Latn-ME'
LocaleKit.maximize('iw').tag                // 'he-Hebr-IL'
LocaleKit.maximize('en-u-ca-buddhist').tag  // 'en-Latn-US-u-ca-buddhist'
LocaleKit.maximize('not a locale')          // null
```

- `maximize()` returns the result of the engine's `Intl.Locale.prototype.maximize()`. Without it, the built-in CLDR 49 data is used.
- The built-in data holds the likely subtags of every two-letter language, by language, by language and script, and by language and region.
- Deprecated language codes are replaced as the engine replaces them (`iw` → `he`, `in` → `id`, `tl` → `fil`, `sh` → `sr-Latn`, …).
- Variant subtags are sorted, and extension sequences are kept.
- Without `Intl.Locale`, three-letter languages, `und`, deprecated region codes (`DD`, `UK`, …) and numeric region codes (`es-484`) stay as written.
- `language`, `languages` and `subtags` are never maximized.

## Choosing a locale

```js
LocaleKit.lookup(['en', 'ko', 'ja'])        // 'ko' for a Korean user, null for a French one
LocaleKit.lookup(['en', 'ko', 'ja'], 'en')  // 'en' in place of null

// languages: ['zh-Hant-TW']
LocaleKit.lookup(['zh-CN', 'zh-TW'])        // 'zh-TW'

// languages: ['en-GB']
LocaleKit.lookup(['en-US', 'en'])           // 'en'
```

`lookup()` goes through `languages` in preference order. For each language, the entry of `supported` is picked in this order:

1. An entry with the same tag wins.
2. Otherwise both sides are maximized, and the closest entry of the same language wins: same script, region and variants; then same script and region; then same script; then the language alone.
3. Between entries equally close, an entry on the language's fallback chain wins (the more specific first), then the earlier entry in `supported`.

A language with no match moves on to the next. When none matches, `fallback` is returned. The returned value is the string written in `supported`.

`fallbacks` and `expand()` return the fallback chain:

```js
// language === 'zh-Hant-TW'
LocaleKit.fallbacks                // ['zh-Hant-TW', 'zh-Hant', 'zh']
LocaleKit.expand('ca-ES-valencia') // ['ca-ES-valencia', 'ca-ES', 'ca']
```

## Text direction

`rtl` is decided by the script of the primary tag, in this order:

1. With a script subtag, that script decides (`ku-Arab`: RTL, `ku-Latn`: LTR).
2. Otherwise the likely script of the language in its region, from CLDR 49 (`pa-PK`: Arabic, RTL; `sd-IN`: Devanagari, LTR).
3. A language on the built-in RTL list (`ar`, `fa`, `he`, `ku`, `ur`, …) is RTL. `ku` is RTL although its likely script in CLDR is Latin.
4. Otherwise the likely script of the language, from CLDR 49.
5. A language the built-in data does not hold takes its likely script from `Intl.Locale`, and is LTR without it.

Steps 1 to 4 use the built-in data alone. Their result is the same on every engine.

## Overriding detection

```js
LocaleKit.languages = ['ar-EG', 'en']
LocaleKit.language                     // 'ar-EG'
LocaleKit.rtl                          // true

LocaleKit.reset()
```

- `languages` takes a list of tags or an `Accept-Language` string.
- A string is split on commas, and spaces around each entry are ignored. Entries are ordered by their `q` weight, equal weights in their written order, and `q=0` entries are dropped. Each entry of a list is handled the same way.
- `null` and `undefined` give an empty list.
- `language`, `subtags`, `fallbacks` and `rtl` are recomputed. `timezone` and `offset` do not change.
- `reset()` drops the override and detects languages, timezone and offset again.

On a server, pass the request's `Accept-Language`:

```js
LocaleKit.languages = request.headers['accept-language'] // 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7'
LocaleKit.languages                                      // ['ko-KR', 'ko', 'en-US', 'en']
const locale = LocaleKit.lookup(SUPPORTED_LOCALES, 'en')
LocaleKit.reset()
```

The override applies to the whole singleton. On a server handling concurrent requests, set `languages`, call `lookup()` and call `reset()` in one synchronous block.

---

## Notes

- **Values are detected once at import.** A language or timezone changed during the session is detected again by `reset()`, or set through `languages`.
- **`offset` has the opposite sign of `getTimezoneOffset()`.** Seoul is `540`, not `-540`.
- **`language` and `timezone` may be `null`**: without `navigator` and `Intl`, and where `resolvedOptions()` has no default time zone.
- **`LocaleKit` is frozen.** Assigning to a member other than `languages` does not change it, and throws a `TypeError` in strict mode.

## Browser support

Runs down to **IE 9**.

| Feature | Supported in | Without it |
| --- | --- | --- |
| `Intl` | IE 11+, Chrome 24+, Edge 12+, Firefox 29+, Safari 10+ | `languages` detected from `navigator` alone · `timezone` is `null` |
| Default `timeZone` in `resolvedOptions()` | Chrome 35+, Edge 14+, Firefox 53+, Safari 10+ · not IE | `timezone` is `null` |
| `Intl.Locale` | Chrome 74+, Edge 79+, Firefox 75+, Safari 14+ | `maximize()` and `lookup()` use the built-in CLDR 49 data · three-letter languages keep their subtags · `rtl` of a three-letter language off the built-in RTL list is `false` |

Versions are from MDN's browser-compat-data.
