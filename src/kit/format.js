// How numbers and worked formulas are written in a language. The browser and the build both use it, so a page's
// text and its live values agree.
const MINUS = '−';
// fill puts values into a string's {name} places. A string with one {x} takes a plain value.
export function fill(s, vars) {
  if (vars === undefined || vars === null || s === undefined) return s;
  return typeof vars === 'object' ? s.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m) : s.replace('{x}', () => vars);
}
// pluralOf gives the plural form a language takes for the count n, one or other in English, so a family picks the
// string for "1 centimetre" or "9 centimetres".
export const pluralOf = (lang, n) => new Intl.PluralRules(lang).select(n) === 'one' ? 'one' : 'other';
export function numbers(lang) {
  const nf = (min, max) => new Intl.NumberFormat(lang, { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: false });
  const grouped = new Intl.NumberFormat(lang, { maximumFractionDigits: 0, useGrouping: 'min2' });
  const comma = nf(1, 1).format(0.5).includes(',');
  // -0 is written as 0, and a negative number takes the real minus sign.
  const sign = s => /^-0([.,]0*)?$/.test(s) ? s.slice(1) : s.replace(/^-/, MINUS);
  return {
    comma,
    // fmt writes a number with up to max decimals, and fix with exactly n.
    fmt: (n, max = 2) => sign(nf(0, max).format(n)),
    fix: (n, digits) => sign(nf(digits, digits).format(n)),
    // int writes a count with the language's grouping of thousands from five digits on, so 1000 and 10,000.
    // fmt and fix write a measure, which has none.
    int: n => sign(grouped.format(n)),
    // A pair of coordinates takes a semicolon where the language writes decimals with a comma.
    pair: (a, b, max = 2) => `(${sign(nf(0, max).format(a))}${comma ? '; ' : ', '}${sign(nf(0, max).format(b))})`,
    // tex writes a number for KaTeX, which needs braces round a decimal comma and a plain minus.
    tex: (n, max = 2) => nf(0, max).format(n).replace(/^-0([.,]0*)?$/, '0').replace(',', '{,}'),
    // brace makes a number that is written already safe for KaTeX, which spaces a bare comma as punctuation.
    brace: s => s.replace(/,/g, '{,}'),
    // percent writes a share such as 0.25 as 25%, with the sign on the side the language puts it.
    percent: (n, max = 0) => new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: max }).format(n),
  };
}
// aligned sets the steps of a worked formula under one another at their equals signs. The first step is the name
// and each later step starts with its relation, such as "= 12".
export const aligned = ([what, ...rest], gap = '0.4em') => `\\begin{aligned} ${what} &${rest.join(` \\\\[${gap}] &`)} \\end{aligned}`;

// named gives the number name of a whole number from 0 to 99 in a language, such as "forty-two" or "kırk iki". A
// language without its names here takes the English ones.
const NAMES = {
  en: { ones: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'],
    tens: ['', 'ten', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'], join: '-', irregular: 20 },
  tr: { ones: ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'],
    tens: ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'], join: ' ', irregular: 10 },
};
export function named(lang) {
  const w = NAMES[String(lang).slice(0, 2)] ?? NAMES.en;
  return {
    name(n) {
      if (!Number.isInteger(n) || n < 0 || n > 99) throw new RangeError(`named gives the names of 0 to 99, and ${n} is outside them`);
      if (n < w.irregular) return w.ones[n];
      const t = Math.floor(n / 10), o = n % 10;
      return o ? `${w.tens[t]}${w.join}${w.ones[o]}` : w.tens[t];
    },
  };
}
