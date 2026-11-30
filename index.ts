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
    getTextInfo?(): IntlLocaleTextInfo;

    textInfo: IntlLocaleTextInfo;

    maximize?(): IntlLocale;

    toString(): string;
}

interface IntlLocaleConstructor {
    new(tag: string): IntlLocale;
}

interface IntlLocaleTextInfo {
    direction: 'rtl' | 'ltr';
}

/**
 * A BCP-47 language tag broken into its parts.
 *
 * @remarks
 * Field names follow `Intl.Locale` so the vocabulary is familiar: `language` is the
 * primary subtag alone (`'zh'`), while the whole tag lives in {@link LocaleSubtags.tag}.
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
     * The tag without extensions — language, script, region and variants only.
     *
     * @remarks
     * This is what {@link LocaleKitInstance.language} reports, since calendar or numbering
     * extensions (`-u-ca-buddhist`) are display settings rather than language preferences.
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
 * Resolved locale information for the current environment.
 *
 * Detects the user's language(s), timezone, UTC offset, and text direction from
 * `Intl` and `navigator`, with BCP-47 tag normalization and graceful fallbacks.
 *
 * @remarks
 * All fields are resolved once when the module loads and never update afterward —
 * a mid-session language or timezone change is not reflected. `language` and
 * `timezone` may be `null` in environments without `Intl` or `navigator`.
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
     * The primary normalized BCP-47 language tag (e.g. `'ko-KR'`), or `null` if undetectable.
     *
     * @remarks
     * The first entry of {@link LocaleKitInstance.languages}. Script subtags are
     * title-cased and region subtags upper-cased during normalization, and extension
     * sequences such as `-u-ca-buddhist` are dropped — use {@link LocaleKitInstance.parse}
     * if you need them.
     */
    readonly language: string | null;

    /**
     * All detected language tags, de-duplicated and normalized, in preference order.
     *
     * @remarks
     * Read from `navigator.languages`, then `navigator.language`, then the legacy IE
     * fields, and finally `Intl.DateTimeFormat` — the user's stated preference order is
     * kept intact, and the host's negotiated formatting locale only fills in behind it.
     * Malformed entries are discarded. Empty when none can be detected.
     */
    get languages(): readonly string[];

    /**
     * Overrides the detected languages, in preference order.
     *
     * @remarks
     * Every language-derived field — `language`, `subtags`, `fallbacks`, `rtl` — is
     * recomputed. This is shared singleton state, so the override applies to every reader;
     * call {@link LocaleKitInstance.reset} to go back to the detected environment. Pass a
     * single string as a shorthand for a one-element list.
     *
     * @example
     * ```ts
     * // Server-side: honour the request instead of the server's own locale
     * LocaleKit.languages = request.headers['accept-language'].split(',');
     * ```
     */
    set languages(value: readonly string[] | string);

    /**
     * {@link LocaleKitInstance.language} broken into its subtags, or `null` if undetectable.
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
     * The fallback chain for {@link LocaleKitInstance.language}, most specific first.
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
     */
    readonly timezone: string | null;

    /**
     * Minutes ahead of UTC (e.g. Seoul → `540`).
     *
     * @remarks
     * The sign is inverted relative to `Date.prototype.getTimezoneOffset()`, which
     * returns minutes *behind* UTC (Seoul → `-540`). Here positive means *ahead* of
     * UTC. Defaults to `0` if the offset cannot be read.
     */
    readonly offset: number;

    /**
     * Whether the primary language is written right-to-left.
     *
     * @remarks
     * Resolved via `Intl.Locale.prototype.getTextInfo()` where available. Otherwise the
     * script subtag decides when there is one — `ku-Arab` is right-to-left where `ku-Latn`
     * is not. When the tag carries no script, the likely script filled in by
     * {@link LocaleKitInstance.maximize} decides where the runtime supports it, and the
     * built-in language table is the last resort. `false` when no language is detected.
     */
    readonly rtl: boolean;

    /**
     * Parses an arbitrary BCP-47 tag into its subtags.
     *
     * @param tag - The tag to parse. POSIX forms such as `'ko_KR.UTF-8'` are accepted.
     * @returns The parsed subtags, or `null` if the tag is not well-formed.
     *
     * @example
     * ```ts
     * LocaleKit.parse('zh-hant-tw')?.region;   // 'TW'
     * LocaleKit.parse('not a locale');         // null
     * ```
     */
    parse(tag: string | null | undefined): LocaleSubtags | null;

    /**
     * Builds the fallback chain for an arbitrary tag, most specific first.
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
     * Fills in the likely script and region for a tag (`'ko'` → `'ko-Kore-KR'`).
     *
     * @param tag - The tag to maximize. POSIX forms are accepted, like {@link LocaleKitInstance.parse}.
     * @returns The maximized subtags where the runtime supports
     * `Intl.Locale.prototype.maximize()`, the plainly parsed subtags where it does not,
     * or `null` for malformed input.
     *
     * @remarks
     * Backed by the CLDR likely-subtags data through `Intl.Locale`. The result is a
     * statistical guess, not a user preference — which is why the detected fields
     * ({@link LocaleKitInstance.language}, {@link LocaleKitInstance.languages}) are never
     * maximized for you. The engine's answer is re-parsed through the same normalizer as
     * {@link LocaleKitInstance.parse}, so casing and shape are consistent. Where `Intl`
     * is absent (below IE 11) or `Intl.Locale` is missing, the fallback is the parsed
     * input itself — the result is never worse than {@link LocaleKitInstance.parse}.
     *
     * @example
     * ```ts
     * LocaleKit.maximize('ko')?.region;    // 'KR' on modern engines · null on IE 9–11
     * LocaleKit.maximize('zh-TW')?.script; // 'Hant'
     * LocaleKit.maximize('not a locale');  // null
     * ```
     */
    maximize(tag: string | null | undefined): LocaleSubtags | null;

    /**
     * Picks the best of the locales you actually ship for this user.
     *
     * @param supported - The tags your app can serve, in your own order of preference.
     * @param fallback - Returned when nothing matches. Defaults to `null`.
     * @returns The matching entry of `supported`, exactly as you wrote it.
     *
     * @remarks
     * Walks {@link LocaleKitInstance.languages} in order and, for each, its fallback chain
     * from most to least specific. An exact match wins; failing that, a supported tag that
     * merely refines the request is taken — asking for `en` will accept `en-US` rather than
     * skipping to a language the user ranked lower.
     *
     * @example
     * ```ts
     * LocaleKit.lookup(['en', 'ko', 'ja'], 'en'); // 'ko' for a Korean user
     * ```
     */
    lookup(supported: readonly string[] | null | undefined, fallback?: string | null): string | null;

    /**
     * Discards a {@link LocaleKitInstance.languages} override and re-reads the environment.
     */
    reset(): void;
}

/**
 * CLDR likely subtags for every two-letter language, as fixed-width records:
 * two characters of language, four of script, two of region. Read by index
 * arithmetic rather than parsed, so no object is built on engines that need it.
 *
 * @remarks
 * Two letters only. The three-letter set is 7,422 records against these 186, and
 * a browser locale practically never carries one — those keep the parsed tag,
 * which is what this module returned everywhere before the table existed. Left
 * out for the same reason: `eo` / `ia` / `io` / `vo`, whose likely region is the
 * world (`001`) rather than a country, and which would break the fixed width.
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
    "ieLatnEEigLatnNGiiYiiiCNikLatnUSinLatnIDisLatnISitLatnITiuCansCA" +
    "iwHebrILjaJpanJPjiHebrUAjvLatnIDjwLatnIDkaGeorGEkgLatnCDkiLatnKE" +
    "kjLatnNAkkCyrlKZklLatnGLkmKhmrKHknKndaINkoKoreKRkrLatnNGksArabIN" +
    "kuLatnTRkvCyrlRUkwLatnGBkyCyrlKGlaLatnVAlbLatnLUlgLatnUGliLatnNL" +
    "lnLatnCDloLaooLAltLatnLTluLatnCDlvLatnLVmgLatnMGmhLatnMHmiLatnNZ" +
    "mkCyrlMKmlMlymINmnCyrlMNmoLatnROmrDevaINmsLatnMYmtLatnMTmyMymrMM" +
    "naLatnNRnbLatnNOndLatnZWneDevaNPngLatnNAnlLatnNLnnLatnNOnoLatnNO" +
    "nrLatnZAnvLatnUSnyLatnMWocLatnFRojCansCAomLatnETorOryaINosCyrlGE" +
    "paGuruINpiSinhINplLatnPLpsArabAFptLatnBRquLatnPErmLatnCHrnLatnBI" +
    "roLatnROruCyrlRUrwLatnRWsaDevaINscLatnITsdArabPKseLatnNOsgLatnCF" +
    "shLatnRSsiSinhLKskLatnSKslLatnSIsmLatnWSsnLatnZWsoLatnSOsqLatnAL" +
    "srCyrlRSssLatnZAstLatnZAsuLatnIDsvLatnSEswLatnTZtaTamlINteTeluIN" +
    "tgCyrlTJthThaiTHtiEthiETtkLatnTMtlLatnPHtnLatnZAtoLatnTOtrLatnTR" +
    "tsLatnZAttCyrlRUtwLatnGHtyLatnPFugArabCNukCyrlUAurArabPKuzLatnUZ" +
    "veLatnZAviLatnVNwaLatnBEwoLatnSNxhLatnZAyiHebrUAyoLatnNGzaLatnCN" +
    "zhHansCNzuLatnZA";

const LIKELY_SUBTAGS_RECORD: number = 8;

const RTL_LANGUAGES: string[] = ['ae', 'ar', 'arc', 'bcc', 'bqi', 'ckb', 'dv', 'fa', 'glk', 'he', 'iw', 'ji', 'ku', 'mzn', 'nqo', 'pnb', 'ps', 'sd', 'ug', 'ur', 'yi'];
const RTL_SCRIPTS: string[] = ['Adlm', 'Arab', 'Aran', 'Hebr', 'Mand', 'Mend', 'Nkoo', 'Rohg', 'Samr', 'Syrc', 'Thaa', 'Yezi'];

const LANGUAGE_PATTERN: RegExp = /^[A-Za-z]{2,8}$/;
const SCRIPT_PATTERN: RegExp = /^[A-Za-z]{4}$/;
const REGION_PATTERN: RegExp = /^(?:[A-Za-z]{2}|[0-9]{3})$/;
const VARIANT_PATTERN: RegExp = /^(?:[A-Za-z0-9]{5,8}|[0-9][A-Za-z0-9]{3})$/;
const SINGLETON_PATTERN: RegExp = /^[A-Za-z0-9]$/;
const EXTENSION_PATTERN: RegExp = /^[A-Za-z0-9]{1,8}$/;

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

function getIntlLocaleConstructor(): IntlLocaleConstructor | undefined {
    if (typeof Intl === 'undefined') return undefined;

    const constructor: unknown = (Intl as unknown as { Locale?: unknown }).Locale;

    return typeof constructor === 'function' ? constructor as IntlLocaleConstructor : undefined;
}

/**
 * Parses a BCP-47 language tag into its subtags, normalizing case as it goes.
 *
 * @remarks
 * Walks the subtags positionally rather than matching one large expression, because the
 * meaning of a subtag depends on what came before it — a four-letter subtag is a script,
 * and the two-letter region that may follow it is therefore not always the second one.
 *
 * Accepts POSIX-flavoured input (`ko_KR.UTF-8@euro`, `C`, `POSIX`) by normalizing the
 * separator and dropping the charset/modifier suffixes. Returns `null` for anything that
 * is not a well-formed tag, which is what keeps malformed `navigator.languages` entries
 * out of {@link LocaleKitInstance.languages}. Irregular legacy tags (`i-klingon`) and
 * private-use-only tags (`x-foo`) are rejected for the same reason.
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

function isRTL(subtags: LocaleSubtags): boolean {
    if (subtags.script !== null) return contains(RTL_SCRIPTS, subtags.script);

    return contains(RTL_LANGUAGES, subtags.language);
}

/**
 * Builds the fallback chain for a tag, most specific first.
 *
 * @remarks
 * Truncates one subtag at a time, which is the lookup behaviour described by RFC 4647.
 * Extensions are dropped up front, so the chain always starts from the base name.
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
 * Fills in the likely script and region for a tag (`'ko'` → `'ko-Kore-KR'`).
 *
 * @remarks
 * Uses `Intl.Locale.prototype.maximize()` (CLDR likely-subtags) where the runtime
 * supports it. The engine's answer is re-parsed through {@link parseTag} so casing and
 * shape stay consistent with the rest of the module, whatever the engine returns.
 *
 * Where the runtime cannot maximize — `Intl` is absent below IE 11, and `Intl.Locale`
 * only exists on roughly 2020+ engines — the plainly parsed tag is returned instead, so
 * the result is never worse than {@link parseTag}. `null` only for malformed input.
 */
/**
 * The likely script and region for a two-letter language, or `null` when the
 * table does not carry it.
 *
 * @remarks
 * Records are compared position by position rather than searched: a lowercase
 * pair also occurs inside a script subtag (`at` sits in `Latn`), so scanning for
 * the key would match in the middle of a record.
 */
function lookupLikelySubtags(language: string): { script: string; region: string } | null {
    if (language.length !== 2) return null;

    const first: string = language.charAt(0);
    const second: string = language.charAt(1);

    for (let i: number = 0; i < LIKELY_SUBTAGS.length; i += LIKELY_SUBTAGS_RECORD) {
        if (LIKELY_SUBTAGS.charAt(i) !== first || LIKELY_SUBTAGS.charAt(i + 1) !== second) continue;

        return {script: LIKELY_SUBTAGS.substring(i + 2, i + 6), region: LIKELY_SUBTAGS.substring(i + 6, i + 8)};
    }

    return null;
}

function maximizeTag(tag: string | null | undefined): LocaleSubtags | null {
    const parsed: LocaleSubtags | null = parseTag(tag);

    if (parsed === null) return null;
    if (parsed.script !== null && parsed.region !== null) return parsed;

    const IntlLocale: IntlLocaleConstructor | undefined = getIntlLocaleConstructor();

    if (typeof IntlLocale !== 'undefined') {
        try {
            const intlLocale: IntlLocale = new IntlLocale(parsed.baseName);

            if (typeof intlLocale.maximize === 'function') {
                const reparsed: LocaleSubtags | null = parseTag(intlLocale.maximize().toString());

                if (reparsed !== null) return reparsed;
            }
        } catch (_: unknown) {
        }
    }

    // The engine's answer always wins; this only speaks where there was none.
    const likely: { script: string; region: string } | null = lookupLikelySubtags(parsed.language);

    if (likely === null) return parsed;

    const rebuilt: LocaleSubtags | null = parseTag(joinSubtags(parsed, likely.script, likely.region));

    return rebuilt === null ? parsed : rebuilt;
}

/**
 * The tag with its missing script and region filled in, keeping the variants and
 * extensions the original carried.
 */
function joinSubtags(parsed: LocaleSubtags, script: string, region: string): string {
    const segments: string[] = [parsed.language, parsed.script === null ? script : parsed.script, parsed.region === null ? region : parsed.region];

    for (let i: number = 0; i < parsed.variants.length; i++) segments.push(parsed.variants[i]);
    for (let i: number = 0; i < parsed.extensions.length; i++) segments.push(parsed.extensions[i]);

    return segments.join('-');
}

function toLookupKey(tag: string): string {
    const parsed: LocaleSubtags | null = parseTag(tag);

    return (parsed === null ? tag : parsed.baseName).toLowerCase();
}

function lookupTag(supported: readonly string[] | null | undefined, preferred: readonly string[], fallback: string | null): string | null {
    if (supported === null || typeof supported === 'undefined' || typeof supported.length !== 'number') return fallback;

    const keys: string[] = [];

    for (let i: number = 0; i < supported.length; i++) keys.push(toLookupKey(supported[i]));

    for (let i: number = 0; i < preferred.length; i++) {
        const chain: readonly string[] = expandTag(preferred[i]);

        for (let j: number = 0; j < chain.length; j++) {
            const candidate: string = chain[j].toLowerCase();
            const prefix: string = candidate + '-';

            for (let k: number = 0; k < keys.length; k++) {
                if (keys[k] === candidate) return supported[k];
            }

            for (let k: number = 0; k < keys.length; k++) {
                if (keys[k].indexOf(prefix) === 0) return supported[k];
            }
        }
    }

    return fallback;
}

/**
 * Resolves text direction, preferring the engine's own answer over the built-in tables.
 *
 * @remarks
 * Three tiers: `getTextInfo` / `textInfo` where the engine ships them (2022+); the
 * likely script from {@link maximizeTag} against the script table where only
 * `Intl.Locale` exists (~2020–2022 engines, and any engine for script-less tags);
 * and finally the built-in language table (IE 9–11 and every other fallback).
 */
function resolveDirection(primary: LocaleSubtags | null): boolean {
    if (primary === null) return false;

    const IntlLocale: IntlLocaleConstructor | undefined = getIntlLocaleConstructor();

    if (typeof IntlLocale !== 'undefined') {
        try {
            const intlLocale: IntlLocale = new IntlLocale(primary.tag);

            if (typeof intlLocale.getTextInfo === 'function') return intlLocale.getTextInfo().direction === 'rtl';
            if (typeof intlLocale.textInfo !== 'undefined') return intlLocale.textInfo.direction === 'rtl';
        } catch (_: unknown) {
        }
    }

    if (primary.script === null) {
        // The language table answers first: a language it lists as RTL stays RTL
        // even where CLDR's likely script is Latin, which is the case for `ku`.
        if (isRTL(primary)) return true;

        const maximized: LocaleSubtags | null = maximizeTag(primary.baseName);

        if (maximized !== null && maximized.script !== null) return contains(RTL_SCRIPTS, maximized.script);
    }

    return isRTL(primary);
}

let subtags: LocaleSubtags | null = null;
let language: string | null = null;
let languages: readonly string[] = freeze([] as string[]);
let fallbacks: readonly string[] = freeze([] as string[]);
let timezone: string | null = null;
let offset: number = 0;
let rtl: boolean = false;

/**
 * Rebuilds every language-derived field from a list of candidate tags.
 *
 * @remarks
 * Candidates are taken in the order given — that order *is* the preference order.
 * Malformed tags are dropped, and duplicates are collapsed on the base name so that
 * `en-US` and `en-US-u-ca-buddhist` count once while `en` and `en-US` both survive.
 *
 * Nothing here is maximized on purpose: these fields report what was detected, and
 * likely-subtags guessing belongs to the comparison layer ({@link resolveDirection},
 * {@link LocaleKitInstance.maximize}) — keeping the detected fields deterministic
 * across engines, IE 9 included.
 */
function resolveLanguages(candidates: readonly (string | null | undefined)[]): void {
    const resolved: string[] = [];
    let primary: LocaleSubtags | null = null;

    for (let i: number = 0; i < candidates.length; i++) {
        const parsed: LocaleSubtags | null = parseTag(candidates[i]);

        if (parsed === null) continue;
        if (contains(resolved, parsed.baseName)) continue;

        if (primary === null) primary = parsed;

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

const ENVIRONMENT_LANGUAGES: (string | null | undefined)[] = collectEnvironmentLanguages();

resolveLanguages(ENVIRONMENT_LANGUAGES);

if (typeof Intl !== 'undefined') {
    try {
        timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch (_: unknown) {
    }
}

try {
    offset = new Date().getTimezoneOffset() * -1;
} catch (_: unknown) {
}

const LocaleKit: LocaleKitInstance = {
    version: packageJSON.version,

    get language(): string | null {
        return language;
    },

    get languages(): readonly string[] {
        return languages;
    },

    set languages(value: readonly string[] | string) {
        resolveLanguages(typeof value === 'string' ? [value] : value);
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
        resolveLanguages(ENVIRONMENT_LANGUAGES);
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
