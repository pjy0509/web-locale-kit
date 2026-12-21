![npm](https://img.shields.io/npm/v/web-locale-kit)
![bundle size](https://img.shields.io/bundlephobia/minzip/web-locale-kit)
![types](https://img.shields.io/npm/types/web-locale-kit)

*[English](./README.md) · 한국어*

# web-locale-kit

IE 9 이상의 모든 브라우저에서 동작하는 TypeScript 로케일 감지기입니다.

- `navigator`와 `Intl`에서 사용자의 언어, 타임존, UTC 오프셋, 텍스트 방향(RTL/LTR)을 감지합니다.
- BCP 47 태그를 파싱하고 폴백 체인과 유력 스크립트·지역을 계산합니다.
- 앱이 지원하는 로케일 중 사용자에게 가장 알맞은 로케일을 고릅니다.

```bash
npm install web-locale-kit
```

## API 한눈에 보기

| 멤버 | 타입 | 설명 |
| --- | --- | --- |
| `LocaleKit.version` | `string` | 설치된 패키지 버전 |
| `LocaleKit.language` | `string \| null` | 주 태그(`"ko-KR"`), 감지하지 못하면 `null` |
| `LocaleKit.languages` | `readonly string[]` | 감지한 태그 목록(선호 순서) · 덮어쓰기 가능 |
| `LocaleKit.subtags` | `LocaleSubtags \| null` | `language`의 서브태그 |
| `LocaleKit.fallbacks` | `readonly string[]` | `language`의 폴백 체인(구체적인 태그부터) |
| `LocaleKit.timezone` | `string \| null` | IANA 타임존(`"Asia/Seoul"`), 감지하지 못하면 `null` |
| `LocaleKit.offset` | `number` | UTC보다 앞선 분(서울 `540`) |
| `LocaleKit.rtl` | `boolean` | 주 언어가 RTL인지 여부 |
| `LocaleKit.parse(tag)` | `LocaleSubtags \| null` | 태그의 서브태그, 형식이 틀리면 `null` |
| `LocaleKit.expand(tag)` | `readonly string[]` | 태그의 폴백 체인, 형식이 틀리면 `[]` |
| `LocaleKit.maximize(tag)` | `LocaleSubtags \| null` | 유력 스크립트와 지역을 채운 태그(`"ko"` → `"ko-Kore-KR"`) |
| `LocaleKit.lookup(supported, fallback?)` | `string \| null` | `supported`에서 사용자에게 가장 알맞은 항목, 없으면 `fallback`(기본값 `null`) |
| `LocaleKit.reset()` | `void` | `languages` 덮어쓰기 해제 후 언어·타임존·오프셋 다시 감지 |

`LocaleSubtags`

| 필드 | 타입 | 설명 |
| --- | --- | --- |
| `tag` | `string` | 정규화한 태그(확장 시퀀스 포함) |
| `baseName` | `string` | 확장 시퀀스를 제외한 태그 |
| `language` | `string` | 언어 서브태그, 소문자(`"zh"`) |
| `script` | `string \| null` | 스크립트 서브태그, 첫 글자만 대문자(`"Hant"`) |
| `region` | `string \| null` | 지역 서브태그, 대문자 두 글자 또는 숫자 세 자리(`"TW"`, `"419"`) |
| `variants` | `readonly string[]` | 변형 서브태그, 소문자(`["valencia"]`) |
| `extensions` | `readonly string[]` | 확장 시퀀스와 비공개 사용 시퀀스, 소문자(`["u-ca-buddhist"]`) |

---

## ESM

```js
import LocaleKit from 'web-locale-kit'

console.log(LocaleKit.language)  // "ko-KR"
console.log(LocaleKit.languages) // ["ko-KR", "en-US"]
console.log(LocaleKit.timezone)  // "Asia/Seoul"
console.log(LocaleKit.offset)    // 540 (UTC+9, 분 단위)
console.log(LocaleKit.rtl)       // false

document.documentElement.lang = LocaleKit.language || 'en'
document.documentElement.dir = LocaleKit.rtl ? 'rtl' : 'ltr'
```

## CommonJS

```js
const { default: LocaleKit } = require('web-locale-kit')

console.log(LocaleKit.language, LocaleKit.timezone)
```

## UMD (브라우저 `<script>`)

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

## 값의 출처

| 값 | 출처(순서대로) | 감지하지 못하면 |
| --- | --- | --- |
| `languages` | `navigator.languages` → `navigator.language` → `navigator.userLanguage`, `browserLanguage`, `systemLanguage`(IE) → `Intl.DateTimeFormat().resolvedOptions().locale` | `[]` |
| `timezone` | `Intl.DateTimeFormat().resolvedOptions().timeZone` | `null` |
| `offset` | `new Date().getTimezoneOffset()`의 부호를 바꾼 값 | `0` |

- `languages`는 위 출처를 순서대로 모두 모읍니다. 형식이 틀린 태그는 제외하고, `baseName`이 같은 태그는 처음 태그만 남깁니다.
- 확장 시퀀스는 제외합니다. `en-US-u-ca-buddhist`는 `en-US`로 기록됩니다. 원래 태그를 `parse()`로 파싱하면 확장 시퀀스가 유지됩니다.
- Node에서는 프로세스의 `navigator.language`(Node 21.2 이상)와 `Intl`을 감지합니다.

## 서브태그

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

LocaleKit.parse('ko_KR.UTF-8@euro')  // POSIX 형식 → { tag: 'ko-KR', … }
LocaleKit.parse('zh-yue-HK')         // null
LocaleKit.parse('not a locale')      // null
```

- `subtags`는 `language`의 서브태그입니다. `subtags.extensions`는 항상 `[]`입니다.
- `parse()`는 확장 언어 서브태그(`zh-yue-HK`, 같은 언어의 표기는 `yue-HK`), 비정규 레거시 태그(`i-klingon`), 비공개 사용 서브태그만 있는 태그(`x-foo`)에 `null`을 반환합니다.
- 사용 중지된 코드는 표기한 대로 유지합니다(`iw`).

## 유력 서브태그

```js
LocaleKit.maximize('ko').tag                // 'ko-Kore-KR'
LocaleKit.maximize('zh-TW').tag             // 'zh-Hant-TW'
LocaleKit.maximize('zh-Hant').tag           // 'zh-Hant-TW'
LocaleKit.maximize('sr-ME').tag             // 'sr-Latn-ME'
LocaleKit.maximize('iw').tag                // 'he-Hebr-IL'
LocaleKit.maximize('en-u-ca-buddhist').tag  // 'en-Latn-US-u-ca-buddhist'
LocaleKit.maximize('not a locale')          // null
```

- `maximize()`는 엔진의 `Intl.Locale.prototype.maximize()` 결과를 반환합니다. 엔진에 없으면 내장 CLDR 49 데이터를 사용합니다.
- 내장 데이터에는 모든 두 글자 언어의 유력 서브태그가 언어별, 언어·스크립트별, 언어·지역별로 포함됩니다.
- 사용 중지된 언어 코드는 엔진과 같은 코드로 바꿉니다(`iw` → `he`, `in` → `id`, `tl` → `fil`, `sh` → `sr-Latn` 등).
- 변형 서브태그는 정렬하고 확장 시퀀스는 유지합니다.
- `Intl.Locale`이 없으면 세 글자 언어, `und`, 사용 중지된 지역 코드(`DD`, `UK` 등), 숫자 지역 코드(`es-484`)는 표기한 대로 유지합니다.
- `language`, `languages`, `subtags`에는 적용하지 않습니다.

## 로케일 고르기

```js
LocaleKit.lookup(['en', 'ko', 'ja'])        // 한국어 사용자면 'ko', 프랑스어 사용자면 null
LocaleKit.lookup(['en', 'ko', 'ja'], 'en')  // null 대신 'en'

// languages: ['zh-Hant-TW']
LocaleKit.lookup(['zh-CN', 'zh-TW'])        // 'zh-TW'

// languages: ['en-GB']
LocaleKit.lookup(['en-US', 'en'])           // 'en'
```

`lookup()`은 `languages`를 선호 순서대로 대조합니다. 각 언어에서 `supported`의 항목을 고르는 순서는 다음과 같습니다.

1. 태그가 같은 항목을 고릅니다.
2. 없으면 양쪽에 유력 서브태그를 채우고 언어가 같은 항목 중 가장 가까운 항목을 고릅니다. 스크립트·지역·변형이 모두 같은 항목, 스크립트·지역이 같은 항목, 스크립트가 같은 항목, 언어만 같은 항목 순서입니다.
3. 가까운 정도가 같으면 언어의 폴백 체인에 있는 항목(구체적인 태그부터), 다음으로 `supported`에서 앞선 항목을 고릅니다.

고를 항목이 없으면 다음 언어를 대조합니다. 모든 언어에 항목이 없으면 `fallback`을 반환합니다. 반환값은 `supported`에 지정한 문자열입니다.

`fallbacks`와 `expand()`는 폴백 체인을 반환합니다.

```js
// language === 'zh-Hant-TW'
LocaleKit.fallbacks                // ['zh-Hant-TW', 'zh-Hant', 'zh']
LocaleKit.expand('ca-ES-valencia') // ['ca-ES-valencia', 'ca-ES', 'ca']
```

## 텍스트 방향

`rtl`은 주 태그의 스크립트로 다음 순서에 따라 판정합니다.

1. 스크립트 서브태그가 있으면 해당 스크립트로 판정합니다(`ku-Arab`: RTL, `ku-Latn`: LTR).
2. 없으면 CLDR 49에서 해당 지역의 유력 스크립트로 판정합니다(`pa-PK`: 아랍 문자, RTL · `sd-IN`: 데바나가리 문자, LTR).
3. 내장 RTL 목록의 언어(`ar`, `fa`, `he`, `ku`, `ur` 등)는 RTL입니다. `ku`는 CLDR의 유력 스크립트가 라틴 문자여도 RTL입니다.
4. 나머지는 CLDR 49에서 언어의 유력 스크립트로 판정합니다.
5. 내장 데이터에 없는 언어는 `Intl.Locale`의 유력 스크립트로 판정합니다. `Intl.Locale`이 없으면 LTR입니다.

1–4단계는 내장 데이터만 사용합니다. 결과는 모든 엔진에서 같습니다.

## 감지 결과 덮어쓰기

```js
LocaleKit.languages = ['ar-EG', 'en']
LocaleKit.language                     // 'ar-EG'
LocaleKit.rtl                          // true

LocaleKit.reset()
```

- `languages`에는 태그 목록이나 `Accept-Language` 형식의 문자열을 지정합니다.
- 문자열은 쉼표로 나누고 각 항목 앞뒤의 공백은 무시합니다. 항목은 `q` 가중치 순서로 정렬하고(가중치가 같으면 표기한 순서), `q=0` 항목은 제외합니다. 목록의 각 항목도 같은 규칙으로 처리합니다.
- `null`이나 `undefined`를 지정하면 빈 목록이 됩니다.
- `language`, `subtags`, `fallbacks`, `rtl`은 다시 계산됩니다. `timezone`과 `offset`은 바뀌지 않습니다.
- `reset()`은 덮어쓰기를 해제하고 언어, 타임존, 오프셋을 다시 감지합니다.

서버에서는 요청의 `Accept-Language`를 지정합니다.

```js
LocaleKit.languages = request.headers['accept-language'] // 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7'
LocaleKit.languages                                      // ['ko-KR', 'ko', 'en-US', 'en']
const locale = LocaleKit.lookup(SUPPORTED_LOCALES, 'en')
LocaleKit.reset()
```

덮어쓰기는 싱글톤 전체에 적용됩니다. 동시에 여러 요청을 처리하는 서버에서는 `languages` 지정, `lookup()` 호출, `reset()` 호출을 하나의 동기 블록에서 실행합니다.

---

## 참고

- **값은 import 시점에 한 번 감지합니다.** 세션 중 바뀐 언어나 타임존은 `reset()`으로 다시 감지하거나 `languages`에 지정합니다.
- **`offset`은 `getTimezoneOffset()`과 부호가 반대입니다.** 서울은 `-540`이 아니라 `540`입니다.
- **`language`와 `timezone`은 `null`일 수 있습니다.** `navigator`와 `Intl`이 없는 환경, `resolvedOptions()`에 기본 타임존이 없는 환경에서 `null`입니다.
- **`LocaleKit`은 동결된 객체입니다.** `languages` 외의 멤버에 값을 할당해도 바뀌지 않고, strict 모드에서는 `TypeError`가 발생합니다.

## 브라우저 지원

**IE 9**까지 동작합니다.

| 기능 | 지원 버전 | 기능이 없을 때 |
| --- | --- | --- |
| `Intl` | IE 11+, Chrome 24+, Edge 12+, Firefox 29+, Safari 10+ | `languages`는 `navigator`에서만 감지 · `timezone`은 `null` |
| `resolvedOptions()`의 기본 `timeZone` | Chrome 35+, Edge 14+, Firefox 53+, Safari 10+ · IE 미지원 | `timezone`은 `null` |
| `Intl.Locale` | Chrome 74+, Edge 79+, Firefox 75+, Safari 14+ | `maximize()`와 `lookup()`은 내장 CLDR 49 데이터 사용 · 세 글자 언어는 서브태그 유지 · 내장 RTL 목록에 없는 세 글자 언어의 `rtl`은 `false` |

버전은 MDN browser-compat-data 기준입니다.
