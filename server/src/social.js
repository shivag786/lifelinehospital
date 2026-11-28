import { query, one, parseJson } from './db.js';

/**
 * Instagram feed through the official Instagram API (Instagram Login, professional accounts).
 * The access token lives in the private `instagram` settings row: it is never sent to the website,
 * and the admin API only reports whether one is saved.
 *
 * - Posts are cached in memory for an hour (Instagram's image URLs are signed and expire, so not much longer).
 * - Long-lived tokens last 60 days; they are refreshed automatically once a week while the site is in use.
 * - If Instagram is unreachable the last good result is served, so the section never breaks the page.
 */
const GRAPH = 'https://graph.instagram.com';
const CACHE_MS = 60 * 60 * 1000;
const REFRESH_EVERY_MS = 7 * 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 6000;

const RETRY_AFTER_FAIL_MS = 10 * 60 * 1000;

let cache = null; // { at, token, limit, feed }
let failure = null; // { at, token }: after an error, don't call Instagram again on every page view

export const instagramSettings = async () => parseJson((await one("SELECT `value` FROM settings WHERE `key` = 'instagram'"))?.value, {});

async function saveInstagramSettings(value) {
  await query("INSERT INTO settings (`key`, `value`) VALUES ('instagram', ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)", [JSON.stringify(value)]);
}

export function clearInstagramCache() { cache = null; failure = null; }

async function graph(path, params) {
  const url = `${GRAPH}${path}?${new URLSearchParams(params)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) throw new Error(body.error?.message || `Instagram returned ${res.status}`);
  return body;
}

async function refreshTokenIfDue(ig) {
  const last = Date.parse(ig.token_refreshed_at || ig.token_saved_at || 0) || 0;
  if (Date.now() - last < REFRESH_EVERY_MS) return ig;
  try {
    const r = await graph('/refresh_access_token', { grant_type: 'ig_refresh_token', access_token: ig.access_token });
    const next = { ...ig, access_token: r.access_token, token_refreshed_at: new Date().toISOString(),
      token_expires_at: r.expires_in ? new Date(Date.now() + r.expires_in * 1000).toISOString() : ig.token_expires_at, last_error: '' };
    await saveInstagramSettings(next);
    return next;
  } catch (err) {
    // Not fatal: the current token may still work (e.g. it is less than 24 h old). Remember why for the admin.
    await saveInstagramSettings({ ...ig, last_error: `Token refresh failed: ${err.message}` });
    return ig;
  }
}

/** Fetch profile + latest posts directly from Instagram (no cache). Throws on any API error. */
export async function fetchInstagram(token, limit = 9) {
  const [profile, media] = await Promise.all([
    graph('/me', { fields: 'username,name,profile_picture_url,followers_count,media_count', access_token: token }),
    graph('/me/media', { fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp', limit: String(Math.min(limit, 24)), access_token: token })
  ]);
  return {
    profile: {
      username: profile.username, name: profile.name || '', picture: profile.profile_picture_url || '',
      followers: profile.followers_count ?? null, posts: profile.media_count ?? null
    },
    posts: (media.data || []).map((m) => ({
      id: m.id, type: m.media_type, permalink: m.permalink, timestamp: m.timestamp,
      image: m.media_type === 'VIDEO' ? m.thumbnail_url || '' : m.media_url,
      caption: (m.caption || '').slice(0, 220)
    })).filter((p) => p.image)
  };
}

/** Cached feed for the public site. Returns null when no token is set up (the section then shows a follow card). */
export async function instagramFeed(limit = 9) {
  let ig = await instagramSettings();
  if (!ig.access_token) return null;
  if (cache && cache.token === ig.access_token && cache.limit >= limit && Date.now() - cache.at < CACHE_MS) {
    return { ...cache.feed, posts: cache.feed.posts.slice(0, limit) };
  }
  const stale = () => (cache ? { ...cache.feed, posts: cache.feed.posts.slice(0, limit) } : null);
  if (failure && failure.token === ig.access_token && Date.now() - failure.at < RETRY_AFTER_FAIL_MS) return stale();
  try {
    ig = await refreshTokenIfDue(ig);
    const feed = await fetchInstagram(ig.access_token, Math.max(limit, 9));
    cache = { at: Date.now(), token: ig.access_token, limit: Math.max(limit, 9), feed };
    failure = null;
    if (ig.last_error) await saveInstagramSettings({ ...ig, last_error: '' });
    return { ...feed, posts: feed.posts.slice(0, limit) };
  } catch (err) {
    console.warn('[instagram]', err.message);
    failure = { at: Date.now(), token: ig.access_token };
    await saveInstagramSettings({ ...ig, last_error: err.message, last_error_at: new Date().toISOString() }).catch(() => {});
    return stale(); // last good posts, or null -> "Follow us" card
  }
}
