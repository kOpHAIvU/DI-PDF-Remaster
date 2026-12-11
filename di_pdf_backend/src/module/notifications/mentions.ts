import { FilePerson } from './notifications.types';

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Ids of the people a note mentions: "@Full Name" for someone who can open the file (the note editor's picker writes
 * exactly that). Case doesn't matter; the name must end at a word boundary, so "@Linh" doesn't match "Linh Tran" and
 * "@Linh Tran" doesn't also match "Linh". Longer names are tried first.
 */
export function findMentions(text: string | null | undefined, people: FilePerson[]): string[] {
  if (!text || !text.includes('@')) return [];
  const found = new Set<string>();
  let rest = text;
  for (const person of [...people]
    .filter((p) => p.fullName.trim())
    .sort((a, b) => b.fullName.length - a.fullName.length)) {
    const pattern = new RegExp(`@${escape(person.fullName.trim())}(?![\\p{L}\\p{N}_])`, 'giu');
    if (rest.search(pattern) !== -1) {
      found.add(person.id);
      // So a shorter name inside a longer one isn't matched again.
      rest = rest.replace(pattern, ' ');
    }
  }
  return [...found];
}
