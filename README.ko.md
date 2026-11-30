![npm](https://img.shields.io/npm/v/web-locale-kit)
![bundle size](https://img.shields.io/bundlephobia/minzip/web-locale-kit)
![types](https://img.shields.io/npm/types/web-locale-kit)

*[English](./README.md) · 한국어*

# web-locale-kit

작은 TypeScript 로케일 감지기 — `navigator`와 `Intl`에서 사용자의 **언어**, **타임존**,
**UTC 오프셋**, **텍스트 방향**(RTL/LTR)을 BCP-47 파싱과 함께 해석합니다.

```bash
npm install web-locale-kit
```

## API 한눈에 보기

`LocaleKit`은 싱글톤입니다. 값은 import 시점에 확정되며 읽기 전용이고, 감지 결과를
덮어쓸 수 있는 `languages`만 예외입니다.

| 멤버 | 타입 | 설명 |
| --- | --- | --- |
| `LocaleKit.version` | `string` | 설치된 패키지 버전 |
| `LocaleKit.language` | `string \| null` | 정규화된 주 BCP-47 태그(예: `"ko-KR"`), 감지 불가면 `null` |
| `LocaleKit.languages` | `readonly string[]` | 감지된 모든 태그. 중복 제거·정규화되어 선호 순서대로 |
| `LocaleKit.subtags` | `LocaleSubtags \| null` | `language`를 서브태그로 분해한 값 |
| `LocaleKit.fallbacks` | `readonly string[]` | `language`의 폴백 체인. 구체적인 것부터 |
| `LocaleKit.timezone` | `string \| null` | IANA 타임존(예: `"Asia/Seoul"`), 없으면 `null` |
| `LocaleKit.offset` | `number` | **UTC 기준 앞선** 분(서울 → `540`). `getTimezoneOffset()`과 부호가 반대 |
| `LocaleKit.rtl` | `boolean` | 주 언어가 우→좌 표기인지 |
| `LocaleKit.parse(tag)` | `LocaleSubtags \| null` | 임의의 BCP-47 태그 파싱. 형식이 틀리면 `null` |
| `LocaleKit.expand(tag)` | `readonly string[]` | 임의 태그의 폴백 체인 |
| `LocaleKit.maximize(tag)` | `LocaleSubtags \| null` | 유력한 script와 region을 채웁니다 (`"ko"` → `"ko-Kore-KR"`) |
| `LocaleKit.lookup(supported, fallback?)` | `string \| null` | 서비스가 지원하는 로케일 중 최적 매칭 |
| `LocaleKit.reset()` | `void` | `languages` 오버라이드를 버리고 환경을 다시 읽음 |

### 값의 출처

태그는 사용자가 선언한 선호 순서대로 읽고, 먼저 나온 것이 이깁니다.

`navigator.languages` → `navigator.language` → 레거시 IE 필드 → `Intl.DateTimeFormat`

`Intl`이 알려주는 건 *호스트가 포맷을 위해 협상한* 로케일이라 사용자가 요청한 것과 다를 수
있습니다. 그래서 `navigator`보다 앞이 아니라 뒤에서 채웁니다. 브라우저 밖에서는 유일한
출처이며, 그 덕에 Node에서도 동작합니다.

형식이 틀린 항목은 버려지고, 확장 시퀀스는 제거됩니다 — `en-US-u-ca-buddhist`는 `en-US`로
기록됩니다. 달력 설정은 언어가 아니기 때문입니다. 확장이 필요하면 `parse()`를 쓰세요.

---

## ESM

```js
import LocaleKit from 'web-locale-kit'

console.log(LocaleKit.language)  // "ko-KR"
console.log(LocaleKit.languages) // ["ko-KR", "en-US"]
console.log(LocaleKit.timezone)  // "Asia/Seoul"
console.log(LocaleKit.offset)    // 540  (UTC+9, 분 단위)
console.log(LocaleKit.rtl)       // false

document.documentElement.lang = LocaleKit.language || 'en'
document.documentElement.dir = LocaleKit.rtl ? 'rtl' : 'ltr'
```

## CommonJS

번들이 `exports: "named"`로 빌드되어 싱글톤은 `.default` 아래에 있습니다.

```js
const { default: LocaleKit } = require('web-locale-kit')

console.log(LocaleKit.language, LocaleKit.timezone)
```

## UMD (브라우저 `<script>`)

전역 `LocaleKit`은 네임스페이스 객체이고, 싱글톤은 `LocaleKit.default`입니다.

```html
<script src="https://unpkg.com/web-locale-kit/dist/locale-kit.umd.min.js"></script>
<script>
    var locale = window.LocaleKit.default

    document.documentElement.lang = locale.language || 'en'
    document.documentElement.dir = locale.rtl ? 'rtl' : 'ltr'
</script>
```

## TypeScript

싱글톤의 형태는 `LocaleKitInstance`로, 파싱된 태그의 형태는 `LocaleSubtags`로 export됩니다.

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

## 서브태그

`language`는 태그 전체입니다. 일부만 필요하면 `subtags`에 이미 파싱되어 있고, 임의의 태그는
`parse()`가 같은 일을 해줍니다. 필드 이름은 `Intl.Locale`을 따릅니다.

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

LocaleKit.parse('ko_KR.UTF-8@euro')  // POSIX 형식도 수용 → { tag: 'ko-KR', … }
LocaleKit.parse('not a locale')      // null
```

`en`만 온 경우와 `en-US`처럼 지역까지 온 경우를 한 코드 경로에서 처리하려 할 때 주로 씁니다 —
문자열을 직접 자르지 말고 `subtags.region`을 보세요.

## 로케일 고르기

대부분의 앱은 지역으로 직접 분기하고 싶은 게 아니라, **실제로 서비스하는 로케일 중 무엇을
내보낼지**를 알고 싶어 합니다. 그게 `lookup()`입니다.

```js
LocaleKit.lookup(['en', 'ko', 'ja'])        // 한국어 사용자면 'ko', 프랑스어 사용자면 null
LocaleKit.lookup(['en', 'ko', 'ja'], 'en')  // null 대신 'en'
```

사용자의 언어를 선호 순서대로 훑고, 각 언어마다 폴백 체인을 구체적인 것부터 대조합니다.
정확 일치가 우선이고, 실패하면 요청을 *더 구체화한* 지원 태그를 받습니다. 그래서 `en`을
요청하면 사용자가 더 낮게 매긴 언어로 건너뛰지 않고 `en-US`를 택합니다. 반환값은 넘긴 목록에
적힌 문자열 그대로입니다.

직접 대조하고 싶다면 `fallbacks`와 `expand()`가 같은 체인을 제공합니다.

```js
// language === 'zh-Hant-TW'
LocaleKit.fallbacks              // ['zh-Hant-TW', 'zh-Hant', 'zh']
LocaleKit.expand('ca-ES-valencia') // ['ca-ES-valencia', 'ca-ES', 'ca']
```

## 감지 결과 덮어쓰기

`languages`는 설정할 수 있습니다. 여기서 파생되는 `language`, `subtags`, `fallbacks`, `rtl`이
모두 다시 계산되고, `reset()`이 감지된 환경으로 되돌립니다.

```js
LocaleKit.languages = ['ar-EG', 'en']  // 문자열 하나도 가능
LocaleKit.language                     // 'ar-EG'
LocaleKit.rtl                          // true

LocaleKit.reset()
```

프로세스의 로케일이 사용자의 것이 아닌 서버에서 이 킷을 쓸 수 있게 해주는 지점입니다.

```js
LocaleKit.languages = request.headers['accept-language'].split(',')
const locale = LocaleKit.lookup(SUPPORTED_LOCALES, 'en')
LocaleKit.reset()
```

> 공유 싱글톤 상태라는 점에 주의하세요. 오버라이드는 모든 읽기에 적용되므로, 동시 요청을
> 받는 서버에서는 값을 구하고 되돌리는 것까지 같은 동기 블록 안에서 끝내야 합니다.

---

## 참고

- **import 시점에 한 번 확정됩니다.** 모듈이 로드될 때 계산되며, 세션 도중 사용자가 언어나
  타임존을 바꿔도 스스로 갱신되지 않습니다. 앱에서 로케일을 전환하면 `languages`에 대입하거나,
  `reset()`으로 환경을 다시 읽으세요.
- **`offset`은 `getTimezoneOffset()`과 부호가 반대입니다.** 표준 JS는 UTC보다 *뒤진* 분을
  반환하지만(서울 → `-540`), 이 필드는 부호를 뒤집어 양수가 UTC보다 *앞선다*는 뜻이 되게
  합니다(서울 → `540`). 읽기가 더 직관적입니다.
- **`language` / `timezone`은 `null`일 수 있습니다.** `Intl`이나 `navigator`가 없는 환경
  (일부 서버/Node 컨텍스트 등)에서 그렇습니다. 쓰기 전에 확인하세요.
- **RTL 판정**은 가능하면 `Intl.Locale.prototype.getTextInfo()`를 씁니다. 없으면 스크립트
  서브태그가 있을 때 그것이 결정하고 — `ku-Arab`은 우→좌, `ku-Latn`은 아닙니다 — 없으면
  언어 서브태그가 결정합니다. 내장 목록이 우→좌라고 보는 언어는 CLDR의 유력 스크립트가
  라틴이어도 그 판정을 유지하므로, 엔진이 달라져도 답이 달라지지 않습니다.
- **`maximize()`는 `Intl` 없이도 동작합니다.** 두 글자 언어 186개의 유력한 script·region이
  내장되어 있어(1.5 KB), `Intl.Locale`이 없는 IE나 구형 웹뷰에서도 `"ko"`가
  `"ko-Kore-KR"`이 됩니다. 엔진이 답을 주면 언제나 그쪽이 우선합니다. 세 글자 언어는
  표에 없으며 파싱된 태그를 그대로 유지합니다.
- **서버 사이드 렌더링.** 감지는 *프로세스*당 한 번 실행되므로, 그대로 두면 모든 요청이 서버
  자신의 로케일을 보게 됩니다. 요청의 `Accept-Language`를 `languages`에 대입하고, 필요한 값을
  읽은 뒤 `reset()`하세요.
- **싱글톤은 동결되어 있습니다.** 필드가 접근자라서 `languages` 외에 값을 대입하면 무시되며
  (strict 모드에서는 예외가 납니다).

## 브라우저 지원

**IE 9**까지 동작합니다.
