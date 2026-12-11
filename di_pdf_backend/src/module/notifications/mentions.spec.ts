import { findMentions } from './mentions';

const people = [
  { id: 'linh', fullName: 'Linh', avatar: null },
  { id: 'linhTran', fullName: 'Linh Tran', avatar: null },
  { id: 'vu', fullName: 'Vũ Lê', avatar: null },
];

describe('findMentions', () => {
  it('finds "@Full Name" of people who can open the file, ignoring case', () => {
    expect(findMentions('Thanks @vũ lê, see page 2', people)).toEqual(['vu']);
  });

  it('prefers the longer name and does not match it twice', () => {
    expect(findMentions('@Linh Tran please check', people)).toEqual(['linhTran']);
    expect(findMentions('@Linh and @Linh Tran', people).sort()).toEqual(['linh', 'linhTran']);
  });

  it('needs the name to end there', () => {
    expect(findMentions('@Linhx hello', people)).toEqual([]);
  });

  it('ignores text without mentions and unknown names', () => {
    expect(findMentions('no mention', people)).toEqual([]);
    expect(findMentions('@Nobody', people)).toEqual([]);
    expect(findMentions(null, people)).toEqual([]);
  });
});
