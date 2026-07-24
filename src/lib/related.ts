/**
 * Related-posts ranking. Pure and dependency-free so it can be unit-tested
 * without Astro. The blog route maps CollectionEntry<'blog'> into
 * RelatedCandidate before calling getRelated().
 */
export interface RelatedCandidate {
  slug: string;
  date: Date;
  tags: string[];
}

/** Most-recent first. */
function byDateDesc(a: RelatedCandidate, b: RelatedCandidate): number {
  return b.date.getTime() - a.date.getTime();
}

/**
 * Pick up to `limit` posts related to `current`, ranked by number of shared
 * tags (desc), ties broken by recency. When fewer than `limit` posts share a
 * tag, backfill with the most-recent remaining posts so the block is always
 * full (or as full as the pool allows). Never returns `current` or duplicates.
 */
export function getRelated(
  current: RelatedCandidate,
  pool: RelatedCandidate[],
  limit = 3,
): RelatedCandidate[] {
  const currentTags = new Set(current.tags);
  const others = pool.filter((p) => p.slug !== current.slug);

  const scored = others
    .map((p) => ({
      post: p,
      score: p.tags.reduce((n, t) => n + (currentTags.has(t) ? 1 : 0), 0),
    }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || byDateDesc(a.post, b.post))
    .map((s) => s.post);

  const picked = scored.slice(0, limit);

  if (picked.length < limit) {
    const chosen = new Set(picked.map((p) => p.slug));
    const backfill = others
      .filter((p) => !chosen.has(p.slug))
      .sort(byDateDesc)
      .slice(0, limit - picked.length);
    picked.push(...backfill);
  }

  return picked;
}
