import {
  buildDidYouMeanRequest,
  buildSearchRequest,
  buildSuggestRequest,
  decodeCursor,
  encodeCursor,
  foldAccents,
  markName,
} from './search-query';
import { SearchOptions } from './search.types';

const options = (overrides: Partial<SearchOptions> = {}): SearchOptions => ({
  q: 'budget',
  in: ['name', 'text', 'notes'],
  owner: 'any',
  starred: false,
  sort: 'best',
  cursor: null,
  ...overrides,
});

const ACCESS = [{ term: { readerIds: 'user-1' } }, { term: { trashed: false } }];

describe('search queries', () => {
  it('always filters by the caller and leaves Trash out', () => {
    const search = buildSearchRequest('idx', 'user-1', options({ owner: 'others', starred: true }));
    expect(search.query.function_score.query.bool.filter).toEqual(expect.arrayContaining(ACCESS));
    expect(buildSuggestRequest('idx', 'user-1', 'bu').query.bool.filter).toEqual(ACCESS);
    expect(buildDidYouMeanRequest('idx', 'user-1', 'budgte').query.bool.filter).toEqual(ACCESS);
  });

  it('never puts user input into query_string', () => {
    const q = 'a OR readerIds:* AND (trashed:true)';
    const body = JSON.stringify(buildSearchRequest('idx', 'user-1', options({ q })));
    expect(body).not.toContain('query_string');
    expect(JSON.stringify(buildSuggestRequest('idx', 'user-1', q))).not.toContain('query_string');
  });

  it('keeps "Search in" and the owner choice out of the counts (post_filter)', () => {
    const request = buildSearchRequest('idx', 'user-1', options({ in: ['text'], owner: 'me' }));
    expect(request.post_filter.bool.filter).toEqual([{ term: { ownerId: 'user-1' } }]);
    expect(request.post_filter.bool.should).toHaveLength(1);
    expect(request.query.function_score.query.bool.should.length).toBeGreaterThan(1);
  });

  it('escapes highlights as HTML', () => {
    expect(buildSearchRequest('idx', 'u', options()).highlight.encoder).toBe('html');
  });

  it('stops at 1000 results', () => {
    const request = buildSearchRequest('idx', 'u', options({ cursor: { after: [1, 'x'], seen: 990 } }));
    expect(request.size).toBe(10);
    expect(request.search_after).toEqual([1, 'x']);
  });

  it('round-trips cursors and rejects anything else', () => {
    const cursor = { after: [1.5, 'abc'], seen: 20 };
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
    expect(decodeCursor('not a cursor')).toBeNull();
    expect(
      decodeCursor(Buffer.from(JSON.stringify({ after: [{ $gt: 1 }], seen: 0 })).toString('base64url')),
    ).toBeNull();
  });

  it('folds Vietnamese accents and marks names safely', () => {
    expect(foldAccents('Ngân sách Đà Nẵng')).toBe('ngan sach da nang');
    expect(markName('Ngân sách 2027.pdf', 'ngan sach')).toBe('<mark>Ngân sách</mark> 2027.pdf');
    expect(markName('<b>x</b> budget', 'budget')).toBe('&lt;b&gt;x&lt;/b&gt; <mark>budget</mark>');
    expect(markName('report.pdf', 'budget')).toBeNull();
  });
});
