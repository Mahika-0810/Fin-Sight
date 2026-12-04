'use strict';
process.env.NODE_ENV = 'test';
const { toCsv, csvCell, parseCsv } = require('../utils/csv');

describe('csvCell', () => {
  it('quotes commas, quotes and newlines', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('line1\nline2')).toBe('"line1\nline2"');
  });
  it('neutralises spreadsheet formulas in text', () => {
    expect(csvCell('=HYPERLINK("http://evil")')).toBe('"\'=HYPERLINK(""http://evil"")"');
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell('-cmd')).toBe("'-cmd");
  });
  it('leaves numbers and empty values alone', () => {
    expect(csvCell(450.5)).toBe('450.5');
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
  });
});

describe('toCsv', () => {
  it('writes a header and CRLF rows, and parses back to the same data', () => {
    const rows = [{ date: '2026-11-01', type: 'expense', amount: 99.5, category: 'Dining', description: 'Lunch, with "friends"' }];
    const text = toCsv(['date', 'type', 'amount', 'category', 'description'], rows);
    expect(text.startsWith('date,type,amount,category,description\r\n')).toBe(true);
    const parsed = parseCsv(text);
    expect(parsed).toHaveLength(2);
    expect(parsed[1]).toEqual(['2026-11-01', 'expense', '99.5', 'Dining', 'Lunch, with "friends"']);
  });
  it('writes only the header for no rows', () => {
    expect(toCsv(['a', 'b'], [])).toBe('a,b\r\n');
  });
});
