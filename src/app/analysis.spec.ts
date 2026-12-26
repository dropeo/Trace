import { bucket, countBy, perDay, rowsBy, top, topPaths } from './analysis';
import { demoAnalysis } from './demo';
import { Commit, parseTarget, yearRanges } from './github';

describe('parseTarget', () => {
  it('accepts user names and github links', () => {
    expect(parseTarget('dropeo')).toEqual({ owner: 'dropeo' });
    expect(parseTarget(' @dropeo ')).toEqual({ owner: 'dropeo' });
    expect(parseTarget('github.com/dropeo')).toEqual({ owner: 'dropeo' });
    expect(parseTarget('https://github.com/dropeo/Nexo')).toEqual({ owner: 'dropeo', repo: 'Nexo' });
    expect(parseTarget('https://www.github.com/angular/angular.git')).toEqual({ owner: 'angular', repo: 'angular' });
    expect(parseTarget('https://github.com/dropeo/Nexo/tree/main/src')).toEqual({ owner: 'dropeo', repo: 'Nexo' });
  });

  it('accepts the page of an organisation', () => {
    expect(parseTarget('https://github.com/orgs/angular')).toEqual({ owner: 'angular' });
    expect(parseTarget('github.com/orgs/angular/repositories')).toEqual({ owner: 'angular' });
  });

  it('accepts the SSH address of a repository', () => {
    expect(parseTarget('git@github.com:dropeo/Nexo.git')).toEqual({ owner: 'dropeo', repo: 'Nexo' });
    expect(parseTarget('ssh://git@github.com/dropeo/Nexo.git')).toEqual({ owner: 'dropeo', repo: 'Nexo' });
    expect(parseTarget('git@gitlab.com:dropeo/Nexo.git')).toBeNull();
    expect(parseTarget('git@github.com:dropeo/..')).toBeNull();
  });

  it('rejects anything that is not a GitHub user or repository', () => {
    for (const bad of ['', '   ', 'https://evil.com/dropeo', 'https://github.com.evil.com/x', 'gitlab.com/x', '-bad',
      'a--b', 'x'.repeat(40), 'https://github.com/dropeo/..', 'javascript:alert(1)', 'user/repo']) {
      expect(parseTarget(bad), bad).toBeNull();
    }
  });
});

describe('analysis', () => {
  const now = new Date(2026, 11, 10, 18);
  const c = (author: string, date: Date, paths: string[] = []): Commit => ({
    sha: Math.random().toString(16), repo: 'a/b', author, date, message: 'm', url: '',
    files: paths.map((path) => ({ path, additions: 1, deletions: 0 })),
  });

  it('counts commits per person, most first', () => {
    const list = [c('bia', now), c('ana', now), c('bia', now)];
    expect(countBy(list, (x) => x.author)).toEqual([{ label: 'bia', value: 2 }, { label: 'ana', value: 1 }]);
  });

  it('groups by local calendar day and keeps empty days', () => {
    const days = perDay([c('a', now), c('a', new Date(2026, 11, 10, 0, 5)), c('a', new Date(2026, 11, 8, 23, 59))], 3, now);
    expect(days.map((d) => d.count)).toEqual([1, 0, 2]);
  });

  it('merges days so a long history fits in 100 bars and keeps every commit', () => {
    const days = Array.from({ length: 250 }, (_, i) => ({ date: new Date(2026, 0, i + 1), count: i % 3 }));
    const bars = bucket(days);
    expect(bars.length).toBeLessThanOrEqual(100);
    expect(bars.reduce((s, d) => s + d.count, 0)).toBe(days.reduce((s, d) => s + d.count, 0));
    expect(bucket(days.slice(0, 30))).toHaveLength(30);
  });

  it('counts a file once per commit and rolls files up to folders', () => {
    const list = [c('a', now, ['src/x.ts', 'src/y.ts', 'README.md']), c('a', now, ['src/x.ts'])];
    expect(topPaths(list, 'file')[0]).toEqual({ label: 'src/x.ts', value: 2 });
    expect(topPaths(list, 'folder')).toEqual([{ label: 'src', value: 2 }, { label: '(raiz)', value: 1 }]);
  });

  it('demo has the newest 100 commits, none in the future, over several stacks', () => {
    const demo = demoAnalysis(now);
    expect(demo.commits).toHaveLength(100);
    expect(demo.commits.every((x) => x.date <= now)).toBe(true);
    expect(new Set(demo.commits.map((x) => demo.languages[x.repo])).size).toBeGreaterThan(1);
  });

  it('per person: commits and latest date, most active first', () => {
    const rows = rowsBy([c('ana', new Date(2026, 1, 1)), c('bia', now), c('ana', now)], (x) => x.author);
    expect(rows).toEqual([{ label: 'ana', commits: 2, last: now }, { label: 'bia', commits: 1, last: now }]);
  });

  it('folds small slices into one', () => {
    const bars = [5, 4, 3, 2, 1].map((value, i) => ({ label: 'l' + i, value }));
    expect(top(bars, 3, 'other').map((b) => [b.label, b.value])).toEqual([['l0', 5], ['l1', 4], ['other', 6]]);
    expect(top(bars, 9, 'other')).toBe(bars);
  });

  it('never shows two "other" slices', () => {
    const bars = [['other', 9], ['a', 5], ['b', 4], ['c', 3]].map(([label, value]) => ({ label: String(label), value: Number(value) }));
    expect(top(bars, 3, 'other').map((b) => [b.label, b.value])).toEqual([['a', 5], ['b', 4], ['other', 12]]);
  });

  it('splits history into at most 8 year bars, oldest years merged', () => {
    expect(yearRanges(new Date(2024, 5, 1), now)).toEqual([[2024, 2024], [2025, 2025], [2026, 2026]]);
    const long = yearRanges(new Date(2011, 5, 1), now);
    expect(long).toHaveLength(8);
    expect(long[0]).toEqual([2011, 2019]);
    expect(long[7]).toEqual([2026, 2026]);
  });

  it('uses UTC years, like the GitHub search it feeds', () => {
    expect(yearRanges(new Date('2025-12-31T23:30:00Z'), new Date('2026-12-31T23:30:00Z'))).toEqual([[2025, 2025], [2026, 2026]]);
    expect(yearRanges(new Date('2026-01-01T00:30:00Z'), new Date('2027-01-01T00:30:00Z'))).toEqual([[2026, 2026], [2027, 2027]]);
  });
});
