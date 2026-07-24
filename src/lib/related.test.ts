import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getRelated, type RelatedCandidate } from './related.ts';

// Minimal factory: only the fields getRelated cares about.
function post(slug: string, date: string, tags: string[] = []): RelatedCandidate {
  return { slug, date: new Date(date), tags };
}

test('ranks by shared-tag count, highest first', () => {
  const current = post('a', '2020-01-01', ['vim', 'sql', 'cli']);
  const pool = [
    post('b', '2019-01-01', ['vim', 'sql']), // 2 shared
    post('c', '2019-01-01', ['vim']), // 1 shared
    post('d', '2019-01-01', ['sql', 'cli']), // 2 shared
  ];
  const out = getRelated(current, pool, 3);
  // b and d tie at 2; both rank above c.
  assert.deepEqual(
    out.slice(0, 2).map((p) => p.slug).sort(),
    ['b', 'd'],
  );
  assert.equal(out[2].slug, 'c');
});

test('breaks ties by most-recent date', () => {
  const current = post('a', '2020-01-01', ['vim']);
  const pool = [
    post('older', '2015-01-01', ['vim']),
    post('newer', '2018-01-01', ['vim']),
  ];
  const out = getRelated(current, pool, 2);
  assert.deepEqual(out.map((p) => p.slug), ['newer', 'older']);
});

test('never includes the current post', () => {
  const current = post('a', '2020-01-01', ['vim']);
  const pool = [current, post('b', '2019-01-01', ['vim'])];
  const out = getRelated(current, pool, 3);
  assert.ok(!out.some((p) => p.slug === 'a'));
});

test('backfills with most-recent posts when tag matches fall short', () => {
  const current = post('a', '2020-01-01', ['obscure']);
  const pool = [
    post('match', '2010-01-01', ['obscure']), // 1 shared, but old
    post('recent1', '2019-01-01', ['unrelated']),
    post('recent2', '2018-01-01', ['unrelated']),
  ];
  const out = getRelated(current, pool, 3);
  assert.equal(out.length, 3);
  // The real match ranks first; recents backfill by date.
  assert.equal(out[0].slug, 'match');
  assert.deepEqual(out.slice(1).map((p) => p.slug), ['recent1', 'recent2']);
});

test('no tags on current post → pure most-recent fallback', () => {
  const current = post('a', '2020-01-01', []);
  const pool = [
    post('new', '2019-01-01', ['vim']),
    post('mid', '2017-01-01', ['sql']),
    post('old', '2015-01-01', ['cli']),
  ];
  const out = getRelated(current, pool, 2);
  assert.deepEqual(out.map((p) => p.slug), ['new', 'mid']);
});

test('does not duplicate a post across match and backfill', () => {
  const current = post('a', '2020-01-01', ['vim']);
  const pool = [
    post('b', '2019-01-01', ['vim']), // matches AND is most-recent
    post('c', '2018-01-01', ['unrelated']),
  ];
  const out = getRelated(current, pool, 3);
  const slugs = out.map((p) => p.slug);
  assert.equal(new Set(slugs).size, slugs.length, 'no duplicates');
  assert.deepEqual(slugs, ['b', 'c']);
});

test('empty pool → empty result', () => {
  const current = post('a', '2020-01-01', ['vim']);
  assert.deepEqual(getRelated(current, [], 3), []);
});

test('respects the limit', () => {
  const current = post('a', '2020-01-01', ['vim']);
  const pool = [
    post('b', '2019-01-01', ['vim']),
    post('c', '2018-01-01', ['vim']),
    post('d', '2017-01-01', ['vim']),
    post('e', '2016-01-01', ['vim']),
  ];
  assert.equal(getRelated(current, pool, 3).length, 3);
});
