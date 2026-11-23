// Timing conventions, chosen from the competitor + fatwa comparison (see plan).
// Every value can be overridden with a `vars` entry in wrangler.jsonc.
export type Conventions = {
  maghribOffsetMin: number;        // added to astronomical sunset (0 = pure sunset, like Tribune/AlAdhan)
  ishraqAfterSunriseMin: number;   // Ishraq starts this long after sunrise
  forbiddenAfterSunriseMin: number;// no prayer from sunrise until +N min
  zawalBeforeDhuhrMin: number;     // no prayer from Dhuhr-N until Dhuhr (istiwa buffer)
  forbiddenBeforeSunsetMin: number;// no prayer (except today's Asr) from sunset-N until sunset
  hijriOffsetDays: number;         // shift Umm al-Qura date to match Ruet-e-Hilal if needed
};

export type RuntimeSettings = Partial<Record<
  'SITE_URL' | 'MAGHRIB_OFFSET_MIN' | 'ISHRAQ_AFTER_SUNRISE_MIN' |
  'FORBIDDEN_AFTER_SUNRISE_MIN' | 'ZAWAL_BEFORE_DHUHR_MIN' |
  'FORBIDDEN_BEFORE_SUNSET_MIN' | 'HIJRI_OFFSET_DAYS' | 'RAMADAN_START' |
  'RAMADAN_EID' | 'EVENT_DATES' | 'NOW_OVERRIDE' | 'FORCE_THEME' | 'FORCE_STATIC' |
  'CACHE_MAX', string
>>;

export const clock = (settings: RuntimeSettings) => () => settings.NOW_OVERRIDE ? new Date(settings.NOW_OVERRIDE) : new Date();

export const cacheMax = (settings: RuntimeSettings) => {
  const max = Number(settings.CACHE_MAX);
  return Number.isSafeInteger(max) && max > 0 ? max : 5000;
};

export const DEFAULT_CONVENTIONS: Conventions = {
  maghribOffsetMin: 0,
  ishraqAfterSunriseMin: 20,
  forbiddenAfterSunriseMin: 15,
  zawalBeforeDhuhrMin: 5,
  forbiddenBeforeSunsetMin: 20,
  hijriOffsetDays: 0,
};

const int = (v: unknown, fallback: number, min: number, max: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
};

export function conventionsFromEnv(vars: object): Conventions {
  const env = vars as Record<string, unknown>;
  const d = DEFAULT_CONVENTIONS;
  return {
    maghribOffsetMin: int(env.MAGHRIB_OFFSET_MIN, d.maghribOffsetMin, 0, 10),
    ishraqAfterSunriseMin: int(env.ISHRAQ_AFTER_SUNRISE_MIN, d.ishraqAfterSunriseMin, 5, 30),
    forbiddenAfterSunriseMin: int(env.FORBIDDEN_AFTER_SUNRISE_MIN, d.forbiddenAfterSunriseMin, 5, 30),
    zawalBeforeDhuhrMin: int(env.ZAWAL_BEFORE_DHUHR_MIN, d.zawalBeforeDhuhrMin, 1, 20),
    forbiddenBeforeSunsetMin: int(env.FORBIDDEN_BEFORE_SUNSET_MIN, d.forbiddenBeforeSunsetMin, 5, 30),
    hijriOffsetDays: int(env.HIJRI_OFFSET_DAYS, d.hijriOffsetDays, -2, 2),
  };
}
