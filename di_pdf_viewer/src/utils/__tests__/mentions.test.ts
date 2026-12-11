import { describe, expect, it } from 'vitest';

import { insertMention, matchPeople, mentionQueryAt } from '~/utils/mentions';

const people = [
  { id: '1', fullName: 'Linh Tran', avatar: null },
  { id: '2', fullName: 'Vũ Lê', avatar: null },
  { id: '3', fullName: 'An Linh', avatar: null },
];

describe('mentions', () => {
  it('follows the "@query" before the caret', () => {
    expect(mentionQueryAt('Hi @Li', 6)).toEqual({ start: 3, query: 'Li' });
    expect(mentionQueryAt('Hi @Linh T', 10)).toEqual({ start: 3, query: 'Linh T' });
    expect(mentionQueryAt('@', 1)).toEqual({ start: 0, query: '' });
  });

  it('ignores email addresses, new lines and a space right after "@"', () => {
    expect(mentionQueryAt('mail a@b', 8)).toBeNull();
    expect(mentionQueryAt('@Linh\nnext', 10)).toBeNull();
    expect(mentionQueryAt('@ x', 3)).toBeNull();
    expect(mentionQueryAt('no at', 5)).toBeNull();
  });

  it('matches names ignoring case and accents, starts first', () => {
    expect(matchPeople(people, 'linh').map((p) => p.id)).toEqual(['1', '3']);
    expect(matchPeople(people, 'vu le').map((p) => p.id)).toEqual(['2']);
    expect(matchPeople(people, '').length).toBe(3);
  });

  it('writes "@Full Name " in place of the query', () => {
    expect(insertMention('Hi @Li thanks', 3, 6, people[0])).toEqual({ text: 'Hi @Linh Tran  thanks', caret: 14 });
  });
});
