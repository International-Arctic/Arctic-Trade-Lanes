/**
 * Display-currency hints shared by the homepage sprint selector (src/home/v2/atlV2.ts)
 * and the UGC /contribute price band (2026-12-08). SW_CUR is the list the FX endpoint
 * is known to answer for (ECB daily reference rates + CBR for RUB/AED); DEF_CUR is the
 * first-guess currency per content language, always overridable by ?cur= or localStorage.
 */
export const SW_CUR = ["EUR", "USD", "RUB", "NOK", "SEK", "DKK", "ISK", "CAD", "CNY", "JPY", "KRW", "INR", "GBP", "CHF", "PLN", "SGD", "AED", "TRY", "IDR"];
export const DEF_CUR: Record<string, string> = { en: "USD", ru: "RUB", zh: "CNY", ja: "JPY", ko: "KRW", el: "EUR", de: "EUR", nl: "EUR", fr: "EUR", es: "EUR", it: "EUR", pt: "EUR", tr: "TRY", ar: "AED", hi: "INR", vi: "USD", id: "IDR", da: "DKK", fi: "EUR", sv: "SEK", nb: "NOK", is: "ISK" };
