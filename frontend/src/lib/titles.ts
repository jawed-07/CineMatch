/**
 * MovieLens title helpers (shared by server and client code).
 *
 * MovieLens stores titles like:
 *   "Shawshank Redemption, The (1994)"
 *   "City of Lost Children, The (Cité des enfants perdus, La) (1995)"
 *   "Seven (Se7en) (1995)"
 */

const TRAILING_ARTICLE = /^(.*),\s*(The|A|An|Les|La|Le|L'|Il|El|Das|Der|Die)$/i;

export function fixArticle(title: string): string {
  const match = title.trim().match(TRAILING_ARTICLE);
  if (!match) return title.trim();
  const article = match[2];
  const joiner = article.endsWith("'") ? "" : " ";
  return `${article}${joiner}${match[1].trim()}`;
}

export interface ParsedTitle {
  /** Display title with leading article restored, e.g. "The Shawshank Redemption". */
  display: string;
  /** Alternate / original-language title from the parentheses, if present. */
  alternate: string | null;
  year: number | null;
}

export function parseTitle(raw: string): ParsedTitle {
  let rest = raw.trim();
  let year: number | null = null;

  const yearMatch = rest.match(/\((\d{4})\)\s*$/);
  if (yearMatch) {
    year = Number.parseInt(yearMatch[1], 10);
    rest = rest.slice(0, yearMatch.index).trim();
  }

  let alternate: string | null = null;
  const altMatch = rest.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (altMatch && altMatch[1].trim().length > 0) {
    rest = altMatch[1].trim();
    alternate = fixArticle(altMatch[2].replace(/^a\.k\.a\.\s*/i, "").trim());
  }

  return { display: fixArticle(rest), alternate, year };
}

export function splitGenres(genres: string): string[] {
  return genres
    .split("|")
    .map((g) => g.trim())
    .filter(Boolean);
}

/** Lower-case, accent-free, punctuation-free form used for title matching. */
export function normalizeForMatch(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\b(the|a|an)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
