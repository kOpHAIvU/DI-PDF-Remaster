import type { FilePerson } from '~/services/types';

/** Longest "@query" the picker follows; past it the "@" is taken as plain text. */
const MAX_QUERY = 40;

/** The "@query" being typed just before the caret, or null. A name can hold spaces; a new line or "@" ends it. */
export function mentionQueryAt(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf('@');
  if (at === -1) return null;
  // "@" must start a word, so an email address doesn't open the picker.
  if (at > 0 && !/\s/.test(before.charAt(at - 1))) return null;
  const query = before.slice(at + 1);
  if (query.length > MAX_QUERY || /[\n@]/.test(query) || query.startsWith(' ')) return null;
  return { start: at, query };
}

/** People whose name contains the query (case and accents ignored), best matches (name starts with it) first. */
export function matchPeople(people: FilePerson[], query: string, limit = 6): FilePerson[] {
  const fold = (value: string) =>
    value
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  const wanted = fold(query.trim());
  return people
    .map((person) => ({ person, index: fold(person.fullName).indexOf(wanted) }))
    .filter(({ index }) => index !== -1)
    .sort((a, b) => a.index - b.index || a.person.fullName.localeCompare(b.person.fullName))
    .slice(0, limit)
    .map(({ person }) => person);
}

/** Replaces "@query" with "@Full Name " and returns the new text and caret. */
export function insertMention(text: string, start: number, caret: number, person: FilePerson) {
  const mention = `@${person.fullName} `;
  return { text: text.slice(0, start) + mention + text.slice(caret), caret: start + mention.length };
}
