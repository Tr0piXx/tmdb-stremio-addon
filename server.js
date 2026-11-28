import 'dotenv/config';
import sdk from 'stremio-addon-sdk';

const { addonBuilder, serveHTTP } = sdk;
const token = process.env.TMDB_READ_ACCESS_TOKEN;
if (!token) {
  console.error('Missing TMDB_READ_ACCESS_TOKEN environment variable.');
  process.exit(1);
}
const TMDB_API = 'https://api.themoviedb.org/3';
const TMDB_IMAGES = 'https://image.tmdb.org/t/p';
const LANGUAGE = 'de-DE';
const genreCache = new Map();

const manifest = {
  id: 'community.tmdb.metadata',
  version: '1.0.2',
  name: 'TMDB Metadata (Deutsch)',
  description: 'Deutsche Film- und Serienmetadaten von TMDB: Kataloge, Suche, Poster und Details. Keine Videostreams.',
  resources: ['catalog', 'meta'],
  types: ['movie', 'series'],
  idPrefixes: ['tmdb:'],
  catalogs: [
    { type: 'movie', id: 'tmdb_popular_movies', name: 'TMDB: Beliebte Filme', extra: [{ name: 'search', isRequired: false }, { name: 'skip', isRequired: false }] },
    { type: 'movie', id: 'tmdb_top_movies', name: 'TMDB: Top Filme', extra: [{ name: 'search', isRequired: false }, { name: 'skip', isRequired: false }] },
    { type: 'series', id: 'tmdb_popular_series', name: 'TMDB: Beliebte Serien', extra: [{ name: 'search', isRequired: false }, { name: 'skip', isRequired: false }] },
    { type: 'series', id: 'tmdb_top_series', name: 'TMDB: Top Serien', extra: [{ name: 'search', isRequired: false }, { name: 'skip', isRequired: false }] }
  ],
  behaviorHints: { configurable: false, configurationRequired: false }
};

async function tmdb(path, params = {}) {
  const url = new URL(TMDB_API + path);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  const response = await fetch(url, {
    headers: { Authorization: 'Bearer ' + token, accept: 'application/json' },
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 250);
    throw new Error('TMDB request failed (' + response.status + '): ' + detail);
  }
  return response.json();
}

function imageUrl(path, size = 'w500') {
  return path ? TMDB_IMAGES + '/' + size + path : undefined;
}
function releaseYear(item) {
  const date = item.release_date || item.first_air_date;
  return date ? date.slice(0, 4) : undefined;
}
async function getGenres(kind) {
  if (!genreCache.has(kind)) {
    const promise = tmdb('/genre/' + kind + '/list', { language: LANGUAGE })
      .then(data => new Map((data.genres || []).map(genre => [genre.id, genre.name])))
      .catch(error => { genreCache.delete(kind); throw error; });
    genreCache.set(kind, promise);
  }
  return genreCache.get(kind);
}
function toPreview(item, type, genreMap) {
  const kind = type === 'movie' ? 'movie' : 'tv';
  const name = item.title || item.name || item.original_title || item.original_name || 'Unbekannt';
  return {
    id: 'tmdb:' + item.id, type, name,
    poster: imageUrl(item.poster_path), posterShape: 'poster',
    background: imageUrl(item.backdrop_path, 'w1280'),
    description: item.overview || undefined,
    releaseInfo: releaseYear(item),
    genres: Array.isArray(item.genre_ids) ? item.genre_ids.map(id => genreMap.get(id)).filter(Boolean) : undefined,
    links: [{ name: 'TMDB', category: 'TMDB', url: 'https://www.themoviedb.org/' + kind + '/' + item.id }]
  };
}

const builder = new addonBuilder(manifest);
builder.defineCatalogHandler(async ({ type, id, extra = {} }) => {
  const kind = type === 'movie' ? 'movie' : 'tv';
  let path;
  const page = Math.max(1, Math.floor(Number(extra.skip || 0) / 20) + 1);
  const params = { language: LANGUAGE, page };
  if (extra.search) {
    path = '/search/' + kind;
    params.query = extra.search;
    params.include_adult = false;
  } else if (id === 'tmdb_top_movies') path = '/movie/top_rated';
  else if (id === 'tmdb_top_series') path = '/tv/top_rated';
  else if (kind === 'movie') path = '/movie/popular';
  else path = '/tv/popular';

  const [data, genreMap] = await Promise.all([tmdb(path, params), getGenres(kind)]);
  return { metas: (data.results || []).map(item => toPreview(item, type, genreMap)) };
});

builder.defineMetaHandler(async ({ type, id }) => {
  const match = /^tmdb:(\d+)$/.exec(id || '');
  if (!match) return { meta: null };
  const numericId = match[1];
  const kind = type === 'series' ? 'tv' : 'movie';
  const data = await tmdb('/' + kind + '/' + numericId, {
    language: LANGUAGE, append_to_response: 'credits,external_ids'
  });
  const title = data.title || data.name || 'Unbekannt';
  const date = data.release_date || data.first_air_date;
  const cast = ((data.credits && data.credits.cast) || []).slice(0, 25).map(person => person.name).filter(Boolean);
  const directors = ((data.credits && data.credits.crew) || [])
    .filter(person => person.job === 'Director').map(person => person.name).filter(Boolean);
  const genres = (data.genres || []).map(genre => genre.name);
  const countries = (data.production_countries || []).map(country => country.name).filter(Boolean);
  return { meta: {
    id: 'tmdb:' + numericId, type, name: title,
    poster: imageUrl(data.poster_path), posterShape: 'poster',
    background: imageUrl(data.backdrop_path, 'w1280'),
    description: data.overview || undefined,
    releaseInfo: releaseYear(data),
    released: date ? date + 'T00:00:00.000Z' : undefined,
    genres, director: directors, cast,
    runtime: data.runtime ? data.runtime + 'm' : undefined,
    country: countries.join(', ') || undefined,
    language: data.original_language || undefined,
    links: [
      { name: 'TMDB', category: 'TMDB', url: 'https://www.themoviedb.org/' + kind + '/' + numericId },
      ...(data.vote_average ? [{
        name: 'TMDB-Bewertung: ' + Number(data.vote_average).toFixed(1) + '/10',
        category: 'Bewertung',
        url: 'https://www.themoviedb.org/' + kind + '/' + numericId
      }] : [])
    ]
  }};
});

const port = Number(process.env.PORT || 7000);
serveHTTP(builder.getInterface(), { port, cacheMaxAge: 3600 });
console.log('TMDB Stremio addon listening on port ' + port);
