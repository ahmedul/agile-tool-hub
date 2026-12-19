import codes from "./codes.json";
export const base = "/games/world-skill-battle";
export const path = (locale: string) => base + (locale === "de" ? "/de" : "");
export const flag = (code: string) => "/wsb/flags/" + code + ".svg";
export const favorites = [
  "US",
  "BR",
  "DE",
  "IN",
  "JP",
  "GB",
  "FR",
  "CA",
  "KR",
  "AU",
];
/** Picker order for an empty search: the chosen flag, popular flags, then A–Z. */
export function pickerOrder(selected: string, locale: string) {
  const top = [...new Set([selected, ...favorites].filter(Boolean))];
  return {
    list: [
      ...top,
      ...searchCountries("", locale).filter((c) => !top.includes(c)),
    ],
    split: top.length,
  };
}
const names = new Map<string, Intl.DisplayNames>();
export function country(code: string, locale: string) {
  if (!names.has(locale))
    names.set(locale, new Intl.DisplayNames(locale, { type: "region" }));
  return names.get(locale)?.of(code) ?? code;
}
function normal(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();
}
export function searchCountries(query: string, locale: string) {
  const match = normal(query);
  return codes
    .filter(
      (code) =>
        code.toLowerCase() === match ||
        normal(country(code, locale)).includes(match) ||
        normal(country(code, "en")).includes(match),
    )
    .sort(
      (a, b) =>
        Number(b.toLowerCase() === match) - Number(a.toLowerCase() === match) ||
        country(a, locale).localeCompare(country(b, locale), locale),
    );
}
