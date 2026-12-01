import { describe, expect, it } from 'vitest';
import { airportCodesMatch, searchDirectory, type DirectoryRecord } from './search';

const listings: DirectoryRecord[] = [
  {
    id: 'teb',
    company: 'Garden State Shine',
    name: 'Garden State Shine',
    home_airport: 'KTEB',
    city: 'Teterboro',
    region: 'NJ',
    airport_name: 'Teterboro Airport',
  },
  {
    id: 'shop-name',
    company: 'KTEB Specialists',
    name: 'KTEB Specialists',
    home_airport: 'KLAX',
    city: 'Los Angeles',
    region: 'CA',
    airport_name: 'Los Angeles International',
  },
  {
    id: 'chino',
    company: 'Chino Polish Kings',
    name: 'Chino Polish Kings',
    home_airport: 'KCNO',
    city: 'Chino',
    region: 'CA',
    airport_name: 'Chino Airport',
  },
  {
    id: 'osh',
    company: 'Wittman Ramp',
    name: 'Wittman Ramp',
    home_airport: 'KOSH',
    city: 'Oshkosh',
    region: 'WI',
    airport_name: 'Wittman Regional',
  },
  {
    id: 'fxe',
    company: 'Gold Coast Detail',
    name: 'Gold Coast Detail',
    home_airport: 'KFXE',
    city: 'Fort Lauderdale',
    region: 'FL',
    airport_name: 'Fort Lauderdale Executive',
  },
  {
    id: 'hpn',
    company: 'Westchester Air Shine',
    name: 'Westchester Air Shine',
    home_airport: 'HPN',
    city: 'White Plains',
    region: 'NY',
    airport_name: 'Westchester County',
  },
];

function ids(query: string, includeShopName = false): string[] {
  return searchDirectory(listings, query, { includeShopName }).map((item) => item.id);
}

describe('airport code ranking', () => {
  it('ranks an exact airport code ahead of a shop whose name contains that code', () => {
    expect(ids('KTEB', true)[0]).toBe('teb');
    expect(ids('KTEB', true)).toContain('shop-name');
  });

  it('treats the K-prefix form as the same exact code', () => {
    expect(airportCodesMatch('KTEB', 'TEB')).toBe(true);
    expect(airportCodesMatch('HPN', 'KHPN')).toBe(true);
    expect(ids('TEB')[0]).toBe('teb');
    expect(ids('KHPN')[0]).toBe('hpn');
  });

  it('still ranks the exact code first when the query is a one-character typo of the code', () => {
    // Not an exact match, so Fuse has to find KTEB. It must beat the shop name
    // that contains the exact letters "KTEB".
    const ranked = ids('KTEEB', true);
    expect(ranked[0]).toBe('teb');
  });
});

describe('typo-tolerant place and airport name search', () => {
  it('matches a misspelled city', () => {
    expect(ids('Teterborro')[0]).toBe('teb');
  });

  it('matches a misspelled airport name', () => {
    expect(ids('Chinoo Airprot')[0]).toBe('chino');
    expect(ids('Witman Regionl')[0]).toBe('osh');
  });

  it('matches a state name and a "city, state" query', () => {
    expect(ids('Floridda')).toContain('fxe');
    expect(ids('Chino, CA')[0]).toBe('chino');
  });

  it('returns no listings for a query that matches nothing', () => {
    expect(ids('zzzzqqqq')).toEqual([]);
    expect(ids('a')).toEqual([]);
  });
});

describe('shop name', () => {
  it('is searchable from the list filter and not from the airport search', () => {
    expect(ids('Polish Kings')).toEqual([]);
    expect(ids('Polish Kings', true)[0]).toBe('chino');
    expect(ids('Gold Coast', true)[0]).toBe('fxe');
  });
});
