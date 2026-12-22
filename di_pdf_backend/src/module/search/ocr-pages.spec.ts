import { withOcrPages } from './ocr-pages';

describe('withOcrPages', () => {
  it('adds the recognised pages of a scan and marks the file ocr', () => {
    expect(withOcrPages({ pages: [], status: 'empty' }, [{ page: 2, text: 'b' }])).toEqual({
      pages: [{ page: 2, text: 'b' }],
      status: 'ocr',
    });
  });

  it("keeps a page's own text over the recognised one, in page order", () => {
    const merged = withOcrPages(
      {
        pages: [
          { page: 1, text: 'own' },
          { page: 3, text: 'own 3' },
        ],
        status: 'ok',
      },
      [
        { page: 1, text: 'ocr' },
        { page: 2, text: 'ocr 2' },
      ],
    );
    expect(merged).toEqual({
      pages: [
        { page: 1, text: 'own' },
        { page: 2, text: 'ocr 2' },
        { page: 3, text: 'own 3' },
      ],
      status: 'ocr',
    });
  });

  it('changes nothing when OCR added no page', () => {
    const extracted = { pages: [{ page: 1, text: 'own' }], status: 'ok' as const };
    expect(withOcrPages(extracted, [{ page: 1, text: 'ocr' }])).toBe(extracted);
    expect(withOcrPages(extracted, [])).toBe(extracted);
  });
});
