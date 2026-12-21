import packageJSON from "./package.json" with {type: 'json'};

declare const global: unknown;

interface NavigatorLike {
    language?: string;
    languages?: readonly string[];
    browserLanguage?: string;
    systemLanguage?: string;
    userLanguage?: string;
}

interface GlobalLike {
    navigator?: NavigatorLike;
}

interface IntlLocale {
    maximize?(): IntlLocale;

    toString(): string;
}

interface IntlLocaleConstructor {
    new(tag: string): IntlLocale;
}

/**
 * A BCP 47 language tag broken into its parts.
 *
 * @remarks
 * Field names follow `Intl.Locale`: `language` is the primary subtag alone (`'zh'`),
 * the whole tag is {@link LocaleSubtags.tag}.
 *
 * @example
 * ```ts
 * LocaleKit.parse('zh-hant-tw');
 * // { tag: 'zh-Hant-TW', baseName: 'zh-Hant-TW', language: 'zh',
 * //   script: 'Hant', region: 'TW', variants: [], extensions: [] }
 * ```
 */
export interface LocaleSubtags {
    /**
     * The normalized tag, extensions included.
     */
    readonly tag: string;

    /**
     * The tag without extensions: language, script, region and variants.
     *
     * @remarks
     * The form {@link LocaleKitInstance.language} and {@link LocaleKitInstance.languages}
     * report: a calendar or numbering extension (`-u-ca-buddhist`) is no language preference.
     */
    readonly baseName: string;

    /**
     * The primary language subtag, lower-cased (e.g. `'zh'`).
     */
    readonly language: string;

    /**
     * The script subtag in title case (e.g. `'Hant'`), or `null` when absent.
     */
    readonly script: string | null;

    /**
     * The region subtag, upper-cased alpha or a three-digit code (e.g. `'TW'`, `'419'`),
     * or `null` when absent.
     */
    readonly region: string | null;

    /**
     * Variant subtags, lower-cased (e.g. `['valencia']`).
     */
    readonly variants: readonly string[];

    /**
     * Extension and private-use sequences, lower-cased (e.g. `['u-ca-buddhist']`).
     */
    readonly extensions: readonly string[];
}

/**
 * The user's language(s), timezone, UTC offset and text direction, read from `navigator`
 * and `Intl`, with BCP 47 parsing, likely subtags and locale matching.
 *
 * @remarks
 * Read once when the module loads. {@link LocaleKitInstance.reset} reads them again, and
 * setting {@link LocaleKitInstance.languages} replaces the language fields. `language` and
 * `timezone` are `null` where nothing can be read.
 *
 * @example
 * ```ts
 * document.documentElement.lang = LocaleKit.language ?? 'en';
 * document.documentElement.dir = LocaleKit.rtl ? 'rtl' : 'ltr';
 * ```
 */
export interface LocaleKitInstance {
    /**
     * The installed package version.
     */
    readonly version: string;

    /**
     * The primary tag (e.g. `'ko-KR'`), or `null` if none is detected.
     *
     * @remarks
     * The first entry of {@link LocaleKitInstance.languages}: normalized, extensions such as
     * `-u-ca-buddhist` dropped. {@link LocaleKitInstance.parse} keeps them.
     */
    readonly language: string | null;

    /**
     * Every detected tag, normalized and de-duplicated, in preference order.
     *
     * @remarks
     * Read from `navigator.languages`, `navigator.language`, the IE fields (`userLanguage`,
     * `browserLanguage`, `systemLanguage`), then `Intl.DateTimeFormat().resolvedOptions().locale`.
     * Malformed tags are dropped, and of tags with the same base name the first is kept.
     * Empty when none is detected.
     */
    get languages(): readonly string[];

    /**
     * Replaces the detected languages, in preference order.
     *
     * @remarks
     * A list of tags, or a string read as an `Accept-Language` value: entries split on
     * commas, spaces around them ignored, ordered by their `q` weight (equal weights keep
     * their order), `q=0` dropped. Each entry of a list is read the same way. `null` and
     * `undefined` give an empty list. `language`, `subtags`, `fallbacks` and `rtl` follow;
     * `timezone` and `offset` do not. Shared singleton state: {@link LocaleKitInstance.reset}
     * reads the environment again.
     *
     * @example
     * ```ts
     * LocaleKit.languages = request.headers['accept-language'];
     * // 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7' → ['ko-KR', 'ko', 'en-US', 'en']
     * ```
     */
    set languages(value: readonly string[] | string | null | undefined);

    /**
     * {@link LocaleKitInstance.language} broken into its subtags, or `null` if none is detected.
     *
     * @example
     * ```ts
     * LocaleKit.language;          // 'zh-Hant-TW'
     * LocaleKit.subtags?.language; // 'zh'
     * LocaleKit.subtags?.region;   // 'TW'
     * ```
     */
    readonly subtags: LocaleSubtags | null;

    /**
     * The fallback chain of {@link LocaleKitInstance.language}, most specific first.
     *
     * @example
     * ```ts
     * // language === 'zh-Hant-TW'
     * LocaleKit.fallbacks; // ['zh-Hant-TW', 'zh-Hant', 'zh']
     * ```
     */
    readonly fallbacks: readonly string[];

    /**
     * The IANA timezone name (e.g. `'Asia/Seoul'`), or `null` if unavailable.
     *
     * @remarks
     * `null` without `Intl`, and where `resolvedOptions()` states no default time zone
     * (IE 11, Chrome before 35, Firefox before 53).
     */
    readonly timezone: string | null;

    /**
     * Minutes ahead of UTC (e.g. Seoul → `540`).
     *
     * @remarks
     * The opposite sign of `Date.prototype.getTimezoneOffset()` (Seoul → `-540`).
     * `0` if the offset cannot be read.
     */
    readonly offset: number;

    /**
     * Whether the primary language is written right to left.
     *
     * @remarks
     * Decided by its script: the script subtag; else the script CLDR gives the language
     * in that region (`sd-IN`: Devanagari); else right to left for a language on the
     * built-in list (`ar`, `he`, `ku`, …; `ku` although its likely script is Latin); else
     * the language's likely script. The built-in CLDR 49 data answers, so the result is
     * the same on every engine; `Intl.Locale` is asked only for a language that data does
     * not hold. `false` when no language is detected.
     */
    readonly rtl: boolean;

    /**
     * Parses a BCP 47 tag into its subtags.
     *
     * @param tag - The tag to parse. POSIX forms such as `'ko_KR.UTF-8'` are accepted.
     * @returns The parsed subtags, or `null` if the tag is not well-formed.
     *
     * @remarks
     * `null` also for extended language subtags (`zh-yue-HK`), irregular legacy tags
     * (`i-klingon`) and private-use-only tags (`x-foo`). Deprecated codes stay as written.
     *
     * @example
     * ```ts
     * LocaleKit.parse('zh-hant-tw')?.region;   // 'TW'
     * LocaleKit.parse('not a locale');         // null
     * ```
     */
    parse(tag: string | null | undefined): LocaleSubtags | null;

    /**
     * Builds the fallback chain of a tag, most specific first.
     *
     * @param tag - The tag to expand.
     * @returns The chain, or an empty array if the tag is not well-formed.
     *
     * @example
     * ```ts
     * LocaleKit.expand('ca-ES-valencia'); // ['ca-ES-valencia', 'ca-ES', 'ca']
     * ```
     */
    expand(tag: string | null | undefined): readonly string[];

    /**
     * Fills in the likely script and region of a tag (`'ko'` → `'ko-Kore-KR'`).
     *
     * @param tag - The tag to maximize. POSIX forms are accepted, as by {@link LocaleKitInstance.parse}.
     * @returns The maximized subtags, or `null` if the tag is not well-formed.
     *
     * @remarks
     * `Intl.Locale.prototype.maximize()` where the engine has it. Elsewhere the built-in
     * CLDR 49 likely subtags of every two-letter language, by language, by language and
     * script, and by language and region. Old language codes are replaced as the engine
     * replaces them (`iw` → `he`, `tl` → `fil`), variants are sorted and extensions kept.
     * Without the engine a three-letter language, `und` and old region codes stay as written.
     * The detected fields are never maximized.
     *
     * @example
     * ```ts
     * LocaleKit.maximize('ko')?.region;    // 'KR'
     * LocaleKit.maximize('zh-TW')?.script; // 'Hant'
     * LocaleKit.maximize('sr-ME')?.tag;    // 'sr-Latn-ME'
     * LocaleKit.maximize('not a locale');  // null
     * ```
     */
    maximize(tag: string | null | undefined): LocaleSubtags | null;

    /**
     * Picks the best of the locales you ship for the user's languages.
     *
     * @param supported - The tags your app serves, in your own order of preference.
     * @param fallback - Returned when nothing matches. Defaults to `null`.
     * @returns The matching entry of `supported`, as written.
     *
     * @remarks
     * For each of {@link LocaleKitInstance.languages} in order: the entry with the same tag;
     * else the entry of the same language closest once both are maximized (same script,
     * region and variants, then script and region, then script, then the language alone).
     * A tie goes to the entry on the language's fallback chain, the more specific first,
     * then to the earlier entry. A language with no entry of its own gives way to the next.
     *
     * @example
     * ```ts
     * LocaleKit.lookup(['en', 'ko', 'ja'], 'en'); // 'ko' for a Korean user
     * LocaleKit.lookup(['zh-CN', 'zh-TW']);       // 'zh-TW' for a 'zh-Hant-TW' user
     * ```
     */
    lookup(supported: readonly string[] | null | undefined, fallback?: string | null): string | null;

    /**
     * Drops a {@link LocaleKitInstance.languages} override and reads the languages, timezone
     * and offset from the environment again.
     */
    reset(): void;
}

/**
 * Likely subtags of every two-letter language, from CLDR 49 (cldr-json `likelySubtags.json`),
 * as 8-character records: two characters of language, four of script, two of region. Read
 * by index arithmetic, so no object is built.
 *
 * @remarks
 * Two letters only: CLDR 49 has 7,097 three-letter languages, which a browser practically
 * never reports. Left out as well: `eo`, `ia`, `io` and `vo`, whose likely region is the
 * world (`001`), and old codes whose replacement is two letters (`iw` is read as `he`).
 * `bh` holds the record of its replacement, `bho`.
 */
const LIKELY_SUBTAGS: string =
    "aaLatnETabCyrlGEaeAvstIRafLatnZAakLatnGHamEthiETanLatnESarArabEG" +
    "asBengINavCyrlRUayLatnBOazLatnAZbaCyrlRUbeCyrlBYbgCyrlBGbhDevaIN" +
    "biLatnVUbmLatnMLbnBengBDboTibtCNbrLatnFRbsLatnBAcaLatnESceCyrlRU" +
    "chLatnGUcoLatnFRcrCansCAcsLatnCZcuCyrlRUcvCyrlRUcyLatnGBdaLatnDK" +
    "deLatnDEdvThaaMVdzTibtBTeeLatnGHelGrekGRenLatnUSesLatnESetLatnEE" +
    "euLatnESfaArabIRffLatnSNfiLatnFIfjLatnFJfoLatnFOfrLatnFRfyLatnNL" +
    "gaLatnIEgdLatnGBglLatnESgnLatnPYguGujrINgvLatnIMhaLatnNGheHebrIL" +
    "hiDevaINhoLatnPGhrLatnHRhtLatnHThuLatnHUhyArmnAMhzLatnNAidLatnID" +
    "ieLatnEEigLatnNGiiYiiiCNikLatnUSisLatnISitLatnITiuCansCAjaJpanJP" +
    "jvLatnIDkaGeorGEkgLatnCDkiLatnKEkjLatnNAkkCyrlKZklLatnGLkmKhmrKH" +
    "knKndaINkoKoreKRkrLatnNGksArabINkuLatnTRkvCyrlRUkwLatnGBkyCyrlKG" +
    "laLatnVAlbLatnLUlgLatnUGliLatnNLlnLatnCDloLaooLAltLatnLTluLatnCD" +
    "lvLatnLVmgLatnMGmhLatnMHmiLatnNZmkCyrlMKmlMlymINmnCyrlMNmrDevaIN" +
    "msLatnMYmtLatnMTmyMymrMMnaLatnNRnbLatnNOndLatnZWneDevaNPngLatnNA" +
    "nlLatnNLnnLatnNOnoLatnNOnrLatnZAnvLatnUSnyLatnMWocLatnFRojCansCA" +
    "omLatnETorOryaINosCyrlGEpaGuruINpiLatnGBplLatnPLpsArabAFptLatnBR" +
    "quLatnPErmLatnCHrnLatnBIroLatnROruCyrlRUrwLatnRWsaDevaINscLatnIT" +
    "sdArabPKseLatnNOsgLatnCFsiSinhLKskLatnSKslLatnSIsmLatnWSsnLatnZW" +
    "soLatnSOsqLatnALsrCyrlRSssLatnZAstLatnZAsuLatnIDsvLatnSEswLatnTZ" +
    "taTamlINteTeluINtgCyrlTJthThaiTHtiEthiETtkLatnTMtlLatnPHtnLatnZA" +
    "toLatnTOtrLatnTRtsLatnZAttCyrlRUtyLatnPFugArabCNukCyrlUAurArabPK" +
    "uzLatnUZveLatnZAviLatnVNwaLatnBEwoLatnSNxhLatnZAyiHebrUAyoLatnNG" +
    "zaLatnCNzhHansCNzuLatnZA";

/**
 * CLDR 49 likely script of a two-letter language in a region where it differs from the
 * language's own: two characters of language, two of region, four of script (`zh-TW` → `Hant`).
 */
const LIKELY_SCRIPT_BY_REGION: string =
    "azIQArabazIRArabazRUCyrlhaCMArabhaSDArabkkAFArabkkCNArabkkIRArab" +
    "kkMNArabkuAMCyrlkuAZCyrlkuGECyrlkuIQArabkuIRArabkuLBArabkuTMCyrl" +
    "kyCNArabkyTRLatnmnCNMongmsCCArabpaPKArabpiINDevapiLKSinhpiMMMymr" +
    "piTHThaisdINDevasrMELatnsrROLatnsrTRLatntgPKArabugKZCyrlugMNCyrl" +
    "uzAFArabuzCNCyrlzhAUHantzhBNHantzhGBHantzhGFHantzhHKHantzhIDHant" +
    "zhMOHantzhPAHantzhPFHantzhPHHantzhSRHantzhTHHantzhTWHantzhUSHant" +
    "zhVNHant";

/**
 * CLDR 49 likely region of a two-letter language in a script where it differs from the
 * language's own: two characters of language, four of script, two of region (`zh-Hant` → `TW`).
 */
const LIKELY_REGION_BY_SCRIPT: string =
    "azArabIRcuGlagBGenShawGBffAdlmGNkkArabCNkuArabIQkuCyrlAMkuYeziGE" +
    "kyArabCNkyLatnTRmnMongCNpaArabPKpiDevaINpiMymrMMpiSinhLKpiThaiTH" +
    "sdDevaINsdKhojINsdSindINtgArabPKugCyrlKZuzArabAFzhBopoTWzhHanbTW" +
    "zhHantTW";

const LIKELY_SUBTAGS_RECORD: number = 8;

/**
 * CLDR 49 replacements of the two-letter language codes `Intl.Locale` replaces.
 */
const LANGUAGE_ALIASES: { [code: string]: string } = {
    'bh': 'bho', 'in': 'id', 'iw': 'he', 'ji': 'yi', 'jw': 'jv', 'mo': 'ro', 'sh': 'sr-Latn', 'tl': 'fil', 'tw': 'ak',
};

/**
 * Languages read right to left when neither the tag nor its region names a script. `ku`
 * stays although CLDR's likely script for it is Latin; `bal`, `lrc` and `syr` are the
 * right-to-left languages with CLDR 49 locale data that the other tables lack.
 */
const RTL_LANGUAGES: string[] = ['ae', 'ar', 'arc', 'bal', 'bcc', 'bqi', 'ckb', 'dv', 'fa', 'glk', 'he', 'iw', 'ji', 'ku', 'lrc', 'mzn', 'nqo', 'pnb', 'ps', 'sd', 'syr', 'ug', 'ur', 'yi'];

/**
 * Right-to-left scripts: CLDR 49 script metadata (`rtl` YES), plus the ISO 15924 variants
 * of Arabic (`Aran`) and Syriac (`Syre`, `Syrj`, `Syrn`). Only a record start holds an
 * upper-case letter, so a title-cased code can match nowhere else.
 */
const RTL_SCRIPTS: string =
    "AdlmArabAranArmiAvstChrsCprtElymGaraHatrHebrHungKharLydiMandMani" +
    "MendMercMeroNarbNbatNkooOrkhOugrPalmPhliPhlpPhnxPrtiRohgSamrSarb" +
    "SidtSogdSogoSyrcSyreSyrjSyrnThaaYezi";

const LANGUAGE_PATTERN: RegExp = /^[A-Za-z]{2,8}$/;
const SCRIPT_PATTERN: RegExp = /^[A-Za-z]{4}$/;
const REGION_PATTERN: RegExp = /^(?:[A-Za-z]{2}|[0-9]{3})$/;
const VARIANT_PATTERN: RegExp = /^(?:[A-Za-z0-9]{5,8}|[0-9][A-Za-z0-9]{3})$/;
const SINGLETON_PATTERN: RegExp = /^[A-Za-z0-9]$/;
const EXTENSION_PATTERN: RegExp = /^[A-Za-z0-9]{1,8}$/;

// RFC 9110 §12.4.2: a weight is 0 to 1 with at most three decimals; `q` is case-insensitive.
const WEIGHT_PATTERN: RegExp = /^q=(?:0(?:\.[0-9]{0,3})?|1(?:\.0{0,3})?)$/i;
const SPACE_PATTERN: RegExp = /^[ \t]+|[ \t]+$/g;

interface CoreSubtags {
    language: string;
    script: string | null;
    region: string | null;
}

function getGlobal(): GlobalLike {
    if (typeof globalThis !== 'undefined') return globalThis as GlobalLike;
    if (typeof self !== 'undefined') return self as GlobalLike;
    if (typeof window !== 'undefined') return window as GlobalLike;
    if (typeof global !== 'undefined') return global as GlobalLike;

    return {};
}

function freeze<T>(values: T[]): readonly T[] {
    return typeof Object.freeze === 'function' ? Object.freeze(values) : values;
}

function contains(values: string[] | readonly string[], value: string): boolean {
    for (let i: number = 0; i < values.length; i++) {
        if (values[i] === value) return true;
    }

    return false;
}

function aliasOf(aliases: { [code: string]: string }, code: string): string | null {
    return Object.prototype.hasOwnProperty.call(aliases, code) ? aliases[code] : null;
}

function getIntlLocaleConstructor(): IntlLocaleConstructor | undefined {
    if (typeof Intl === 'undefined') return undefined;

    const constructor: unknown = (Intl as unknown as { Locale?: unknown }).Locale;

    return typeof constructor === 'function' ? constructor as IntlLocaleConstructor : undefined;
}

/**
 * Parses a BCP 47 language tag into its subtags, normalizing case as it goes.
 *
 * @remarks
 * Walks the subtags by position: a four-letter subtag is a script, so the region after
 * it is not always the second subtag. POSIX input (`ko_KR.UTF-8@euro`, `C`, `POSIX`)
 * has its separator normalized and its charset and modifier dropped.
 */
function parseTag(raw: string | null | undefined): LocaleSubtags | null {
    if (raw === null || typeof raw !== 'string') return null;

    let value: string = raw.replace(/_/g, '-');

    if (value.length === 0) return null;
    if (value === 'C' || value.toLowerCase() === 'posix') value = 'en-US';

    const dot: number = value.indexOf('.');

    if (dot !== -1) value = value.slice(0, dot);

    const at: number = value.indexOf('@');

    if (at !== -1) value = value.slice(0, at);

    if (value.length === 0) return null;

    const segments: string[] = value.split('-');

    if (LANGUAGE_PATTERN.test(segments[0]) === false) return null;

    const language: string = segments[0].toLowerCase();
    let index: number = 1;

    let script: string | null = null;

    if (index < segments.length && SCRIPT_PATTERN.test(segments[index])) {
        script = segments[index].charAt(0).toUpperCase() + segments[index].slice(1).toLowerCase();
        index++;
    }

    let region: string | null = null;

    if (index < segments.length && REGION_PATTERN.test(segments[index])) {
        region = segments[index].toUpperCase();
        index++;
    }

    const variants: string[] = [];

    while (index < segments.length && VARIANT_PATTERN.test(segments[index])) {
        variants.push(segments[index].toLowerCase());
        index++;
    }

    const extensions: string[] = [];

    while (index < segments.length) {
        const singleton: string = segments[index];

        if (SINGLETON_PATTERN.test(singleton) === false) return null;

        const isPrivateUse: boolean = singleton.toLowerCase() === 'x';
        const parts: string[] = [singleton.toLowerCase()];

        index++;

        while (index < segments.length) {
            const segment: string = segments[index];

            if (EXTENSION_PATTERN.test(segment) === false) return null;
            if (segment.length === 1 && isPrivateUse === false) break;

            parts.push(segment.toLowerCase());
            index++;
        }

        if (parts.length < 2) return null;

        extensions.push(parts.join('-'));
    }

    const base: string[] = [language];

    if (script !== null) base.push(script);
    if (region !== null) base.push(region);

    for (let i: number = 0; i < variants.length; i++) base.push(variants[i]);

    const baseName: string = base.join('-');

    return {
        tag: extensions.length === 0 ? baseName : baseName + '-' + extensions.join('-'),
        baseName: baseName,
        language: language,
        script: script,
        region: region,
        variants: freeze(variants),
        extensions: freeze(extensions),
    };
}

/**
 * Builds the fallback chain for a tag, most specific first.
 *
 * @remarks
 * Truncates one subtag at a time (RFC 4647 lookup), starting from the base name.
 */
function expandTag(tag: string | null | undefined): readonly string[] {
    const parsed: LocaleSubtags | null = parseTag(tag);

    if (parsed === null) return freeze([] as string[]);

    const segments: string[] = parsed.baseName.split('-');
    const chain: string[] = [];

    for (let i: number = segments.length; i > 0; i--) chain.push(segments.slice(0, i).join('-'));

    return freeze(chain);
}

/**
 * The start of the record whose key is `key` in a table of 8-character records, or -1.
 *
 * @remarks
 * A key can also occur across or inside records (`at` in `Latn`), so only matches at a
 * record start count.
 */
function findRecord(table: string, key: string): number {
    let index: number = table.indexOf(key);

    while (index !== -1 && index % LIKELY_SUBTAGS_RECORD !== 0) index = table.indexOf(key, index + 1);

    return index;
}

/**
 * The start of a language's record in {@link LIKELY_SUBTAGS}, or -1. An old code whose
 * replacement has three letters (`tl` → `fil`) is found under the code as written.
 */
function languageRecord(language: string, written: string): number {
    const index: number = language.length === 2 ? findRecord(LIKELY_SUBTAGS, language) : -1;

    if (index !== -1 || written === language || written.length !== 2) return index;

    return findRecord(LIKELY_SUBTAGS, written);
}

function scriptOfRegion(language: string, region: string): string | null {
    const index: number = language.length === 2 ? findRecord(LIKELY_SCRIPT_BY_REGION, language + region) : -1;

    return index === -1 ? null : LIKELY_SCRIPT_BY_REGION.substring(index + 4, index + 8);
}

function regionOfScript(language: string, script: string): string | null {
    const index: number = language.length === 2 ? findRecord(LIKELY_REGION_BY_SCRIPT, language + script) : -1;

    return index === -1 ? null : LIKELY_REGION_BY_SCRIPT.substring(index + 6, index + 8);
}

/**
 * Language, script and region with an old language code replaced (UTS #35, Annex C).
 */
function canonicalize(parsed: LocaleSubtags): CoreSubtags {
    const replacement: string | null = aliasOf(LANGUAGE_ALIASES, parsed.language);

    if (replacement === null) return {language: parsed.language, script: parsed.script, region: parsed.region};

    const parts: string[] = replacement.split('-');

    return {language: parts[0], script: parsed.script === null && parts.length > 1 ? parts[1] : parsed.script, region: parsed.region};
}

/**
 * The base name `Intl.Locale.prototype.maximize()` gives a tag, or `null` where the engine
 * has no `maximize` or rejects the tag.
 */
function engineMaximize(baseName: string): LocaleSubtags | null {
    const IntlLocale: IntlLocaleConstructor | undefined = getIntlLocaleConstructor();

    if (typeof IntlLocale === 'undefined') return null;

    try {
        const intlLocale: IntlLocale = new IntlLocale(baseName);

        return typeof intlLocale.maximize === 'function' ? parseTag(intlLocale.maximize().toString()) : null;
    } catch (_: unknown) {
        return null;
    }
}

/**
 * The base name with the likely script and region from the built-in tables, by language
 * and region, language and script, then language (UTS #35, Likely Subtags).
 */
function likelyBaseName(parsed: LocaleSubtags): string {
    const canonical: CoreSubtags = canonicalize(parsed);
    let script: string | null = canonical.script;
    let region: string | null = canonical.region;

    if (script === null && region !== null) script = scriptOfRegion(canonical.language, region);
    if (region === null && script !== null) region = regionOfScript(canonical.language, script);

    const record: number = languageRecord(canonical.language, parsed.language);

    if (record !== -1) {
        if (script === null) script = LIKELY_SUBTAGS.substring(record + 2, record + 6);
        if (region === null) region = LIKELY_SUBTAGS.substring(record + 6, record + 8);
    }

    const segments: string[] = [canonical.language];

    if (script !== null) segments.push(script);
    if (region !== null) segments.push(region);

    // Sorted as the engine's canonical form sorts them.
    const variants: string[] = parsed.variants.slice().sort();

    for (let i: number = 0; i < variants.length; i++) segments.push(variants[i]);

    return segments.join('-');
}

function maximizeTag(tag: string | null | undefined): LocaleSubtags | null {
    const parsed: LocaleSubtags | null = parseTag(tag);

    if (parsed === null) return null;

    const engine: LocaleSubtags | null = engineMaximize(parsed.baseName);
    const baseName: string = engine === null ? likelyBaseName(parsed) : engine.baseName;
    const maximized: LocaleSubtags | null = parseTag(parsed.extensions.length === 0 ? baseName : baseName + '-' + parsed.extensions.join('-'));

    return maximized === null ? parsed : maximized;
}

function agrees(left: string | null, right: string | null): boolean {
    return left === null || right === null || left === right;
}

/**
 * How close a maximized entry is to a maximized request of the same language: 4 for the
 * same script, region and variants, 3 for the same script and region, 2 for the same
 * script, 1 otherwise. A subtag left unknown (no likely subtags for the language) agrees.
 */
function closeness(entry: LocaleSubtags, wanted: LocaleSubtags): number {
    if (agrees(entry.script, wanted.script) === false) return 1;
    if (agrees(entry.region, wanted.region) === false) return 2;

    return entry.variants.join('-') === wanted.variants.join('-') ? 4 : 3;
}

function lookupTag(supported: readonly string[] | null | undefined, preferred: readonly string[], fallback: string | null): string | null {
    if (supported === null || typeof supported === 'undefined' || typeof supported.length !== 'number') return fallback;

    const keys: (string | null)[] = [];
    const maximized: (LocaleSubtags | null)[] = [];

    for (let i: number = 0; i < supported.length; i++) {
        const parsed: LocaleSubtags | null = parseTag(supported[i]);

        if (parsed === null) {
            keys.push(typeof supported[i] === 'string' ? supported[i].toLowerCase() : null);
            maximized.push(null);
        } else {
            keys.push(parsed.baseName.toLowerCase());
            maximized.push(maximizeTag(parsed.baseName));
        }
    }

    for (let i: number = 0; i < preferred.length; i++) {
        const wanted: LocaleSubtags | null = parseTag(preferred[i]);

        if (wanted === null) continue;

        const key: string = wanted.baseName.toLowerCase();

        for (let k: number = 0; k < keys.length; k++) {
            if (keys[k] === key) return supported[k];
        }

        const target: LocaleSubtags | null = maximizeTag(wanted.baseName);
        const chain: readonly string[] = expandTag(wanted.baseName);
        let best: number = -1;
        let bestScore: number = 0;
        let bestRank: number = 0;

        for (let k: number = 0; k < maximized.length; k++) {
            const entry: LocaleSubtags | null = maximized[k];

            if (entry === null || target === null || entry.language !== target.language) continue;

            const score: number = closeness(entry, target);
            let rank: number = 0;

            // On the chain, the more specific step ranks higher.
            for (let j: number = 1; j < chain.length; j++) {
                if (chain[j].toLowerCase() === keys[k]) {
                    rank = chain.length - j;
                    break;
                }
            }

            if (score > bestScore || (score === bestScore && rank > bestRank)) {
                best = k;
                bestScore = score;
                bestRank = rank;
            }
        }

        if (best !== -1) return supported[best];
    }

    return fallback;
}

function isRightToLeftScript(script: string): boolean {
    return script.length === 4 && RTL_SCRIPTS.indexOf(script) !== -1;
}

/**
 * Text direction from the built-in tables, so the answer is the same on every engine.
 *
 * @remarks
 * The script subtag; else a script the language takes in that region; else the
 * right-to-left list; else the language's likely script. The engine's likely script only
 * for a language the tables do not hold.
 */
function resolveDirection(primary: LocaleSubtags | null): boolean {
    if (primary === null) return false;

    const canonical: CoreSubtags = canonicalize(primary);

    if (canonical.script !== null) return isRightToLeftScript(canonical.script);

    const regional: string | null = canonical.region === null ? null : scriptOfRegion(canonical.language, canonical.region);

    if (regional !== null) return isRightToLeftScript(regional);
    if (contains(RTL_LANGUAGES, primary.language) || contains(RTL_LANGUAGES, canonical.language)) return true;

    const record: number = languageRecord(canonical.language, primary.language);

    if (record !== -1) return isRightToLeftScript(LIKELY_SUBTAGS.substring(record + 2, record + 6));

    const engine: LocaleSubtags | null = engineMaximize(primary.baseName);

    return engine !== null && engine.script !== null && isRightToLeftScript(engine.script);
}

/**
 * Tags in preference order from a value set on `languages`: a list, or a string read as an
 * `Accept-Language` value (RFC 9110 §12.5.4). Entries are ordered by weight, equal weights
 * in their order, and `q=0` ("not acceptable") is dropped.
 */
function readPreferences(value: readonly (string | null | undefined)[] | string | null | undefined): string[] {
    if (value === null || typeof value === 'undefined') return [];

    const entries: readonly (string | null | undefined)[] = typeof value === 'string' ? value.split(',') : value;
    const tags: string[] = [];
    const weights: number[] = [];

    if (typeof entries.length !== 'number') return tags;

    for (let i: number = 0; i < entries.length; i++) {
        const entry: string | null | undefined = entries[i];

        if (typeof entry !== 'string') continue;

        // A language range takes no parameter but its weight.
        const parts: string[] = entry.split(';');

        if (parts.length > 2) continue;

        let weight: number = 1;

        if (parts.length === 2) {
            const parameter: string = parts[1].replace(SPACE_PATTERN, '');

            if (WEIGHT_PATTERN.test(parameter) === false) continue;

            weight = parseFloat(parameter.slice(2));
        }

        if (weight === 0) continue;

        let at: number = tags.length;

        while (at > 0 && weights[at - 1] < weight) at--;

        tags.splice(at, 0, parts[0].replace(SPACE_PATTERN, ''));
        weights.splice(at, 0, weight);
    }

    return tags;
}

let subtags: LocaleSubtags | null = null;
let language: string | null = null;
let languages: readonly string[] = freeze([] as string[]);
let fallbacks: readonly string[] = freeze([] as string[]);
let timezone: string | null = null;
let offset: number = 0;
let rtl: boolean = false;

/**
 * Rebuilds every language field from a list of candidate tags.
 *
 * @remarks
 * The order given is the preference order. Malformed tags are dropped, and duplicates are
 * collapsed on the base name: `en-US` and `en-US-u-ca-buddhist` count once, `en` and
 * `en-US` both stay. Nothing is maximized, so the fields are the same on every engine.
 */
function resolveLanguages(candidates: readonly (string | null | undefined)[]): void {
    const resolved: string[] = [];
    let primary: LocaleSubtags | null = null;

    for (let i: number = 0; i < candidates.length; i++) {
        const parsed: LocaleSubtags | null = parseTag(candidates[i]);

        if (parsed === null) continue;
        if (contains(resolved, parsed.baseName)) continue;

        if (primary === null) primary = parseTag(parsed.baseName);

        resolved.push(parsed.baseName);
    }

    subtags = primary;
    language = primary === null ? null : primary.baseName;
    languages = freeze(resolved);
    fallbacks = primary === null ? freeze([] as string[]) : expandTag(primary.baseName);
    rtl = resolveDirection(primary);
}

function collectEnvironmentLanguages(): (string | null | undefined)[] {
    const candidates: (string | null | undefined)[] = [];
    const navigatorLike: NavigatorLike | undefined = getGlobal().navigator;

    if (typeof navigatorLike !== 'undefined' && navigatorLike !== null) {
        if (typeof navigatorLike.languages !== 'undefined' && navigatorLike.languages !== null) {
            for (let i: number = 0; i < navigatorLike.languages.length; i++) candidates.push(navigatorLike.languages[i]);
        }

        candidates.push(navigatorLike.language);
        candidates.push(navigatorLike.userLanguage);
        candidates.push(navigatorLike.browserLanguage);
        candidates.push(navigatorLike.systemLanguage);
    }

    if (typeof Intl !== 'undefined') {
        try {
            candidates.push(Intl.DateTimeFormat().resolvedOptions().locale);
        } catch (_: unknown) {
        }
    }

    return candidates;
}

function readEnvironment(): void {
    resolveLanguages(collectEnvironmentLanguages());

    timezone = null;

    if (typeof Intl !== 'undefined') {
        try {
            // ECMA-402 1st edition leaves `timeZone` undefined unless one was passed.
            const zone: unknown = Intl.DateTimeFormat().resolvedOptions().timeZone;

            if (typeof zone === 'string' && zone.length > 0) timezone = zone;
        } catch (_: unknown) {
        }
    }

    offset = 0;

    try {
        offset = 0 - new Date().getTimezoneOffset();
    } catch (_: unknown) {
    }
}

readEnvironment();

const LocaleKit: LocaleKitInstance = {
    version: packageJSON.version,

    get language(): string | null {
        return language;
    },

    get languages(): readonly string[] {
        return languages;
    },

    set languages(value: readonly string[] | string | null | undefined) {
        resolveLanguages(readPreferences(value));
    },

    get subtags(): LocaleSubtags | null {
        return subtags;
    },

    get fallbacks(): readonly string[] {
        return fallbacks;
    },

    get timezone(): string | null {
        return timezone;
    },

    get offset(): number {
        return offset;
    },

    get rtl(): boolean {
        return rtl;
    },

    reset(): void {
        readEnvironment();
    },

    parse(tag: string | null | undefined): LocaleSubtags | null {
        return parseTag(tag);
    },

    expand(tag: string | null | undefined): readonly string[] {
        return expandTag(tag);
    },

    maximize(tag: string | null | undefined): LocaleSubtags | null {
        return maximizeTag(tag);
    },

    lookup(supported: readonly string[] | null | undefined, fallback?: string | null): string | null {
        return lookupTag(supported, languages, typeof fallback === 'undefined' ? null : fallback);
    },
};

if (typeof Object.freeze === 'function') Object.freeze(LocaleKit);

export default LocaleKit;
