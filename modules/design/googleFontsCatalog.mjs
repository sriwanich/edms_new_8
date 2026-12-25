import fs from 'node:fs';
import path from 'node:path';

const GOOGLE_METADATA_URL = 'https://fonts.google.com/metadata/fonts';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

// Offline fallback dataset (popular Thai + International Google Fonts)
const FALLBACK_GOOGLE_FONTS = [
  { family: 'Anuphan', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['100', '200', '300', '400', '500', '600', '700'], popularity: 1 },
  { family: 'Sarabun', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['100', '200', '300', '400', '500', '600', '700', '800', '400i', '700i'], popularity: 2 },
  { family: 'Prompt', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['100', '200', '300', '400', '500', '600', '700', '800', '900', '400i', '700i'], popularity: 3 },
  { family: 'Kanit', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['100', '200', '300', '400', '500', '600', '700', '800', '900', '400i', '700i'], popularity: 4 },
  { family: 'Noto Sans Thai', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['100', '200', '300', '400', '500', '600', '700', '800', '900'], popularity: 5 },
  { family: 'Noto Serif Thai', category: 'Serif', subsets: ['thai', 'latin'], variants: ['100', '200', '300', '400', '500', '600', '700', '800', '900'], popularity: 6 },
  { family: 'Mitr', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['200', '300', '400', '500', '600', '700'], popularity: 7 },
  { family: 'Chakra Petch', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['300', '400', '500', '600', '700', '400i', '700i'], popularity: 8 },
  { family: 'Bai Jamjuree', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['200', '300', '400', '500', '600', '700', '400i', '700i'], popularity: 9 },
  { family: 'IBM Plex Sans Thai', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['100', '200', '300', '400', '500', '600', '700'], popularity: 10 },
  { family: 'IBM Plex Sans Thai Looped', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['100', '200', '300', '400', '500', '600', '700'], popularity: 11 },
  { family: 'Mali', category: 'Handwriting', subsets: ['thai', 'latin'], variants: ['200', '300', '400', '500', '600', '700', '400i', '700i'], popularity: 12 },
  { family: 'Sriracha', category: 'Handwriting', subsets: ['thai', 'latin'], variants: ['400'], popularity: 13 },
  { family: 'Chonburi', category: 'Display', subsets: ['thai', 'latin'], variants: ['400'], popularity: 14 },
  { family: 'Pridi', category: 'Serif', subsets: ['thai', 'latin'], variants: ['200', '300', '400', '500', '600', '700'], popularity: 15 },
  { family: 'Taviraj', category: 'Serif', subsets: ['thai', 'latin'], variants: ['100', '200', '300', '400', '500', '600', '700', '800', '900', '400i', '700i'], popularity: 16 },
  { family: 'Trirong', category: 'Serif', subsets: ['thai', 'latin'], variants: ['100', '200', '300', '400', '500', '600', '700', '800', '900', '400i', '700i'], popularity: 17 },
  { family: 'Maitree', category: 'Serif', subsets: ['thai', 'latin'], variants: ['200', '300', '400', '500', '600', '700'], popularity: 18 },
  { family: 'Krub', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['200', '300', '400', '500', '600', '700', '400i', '700i'], popularity: 19 },
  { family: 'K2D', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['100', '200', '300', '400', '500', '600', '700', '800'], popularity: 20 },
  { family: 'Niramit', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['200', '300', '400', '500', '600', '700'], popularity: 21 },
  { family: 'Thasadith', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['400', '700', '400i', '700i'], popularity: 22 },
  { family: 'Fahkwang', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['200', '300', '400', '500', '600', '700'], popularity: 23 },
  { family: 'KoHo', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['200', '300', '400', '500', '600', '700'], popularity: 24 },
  { family: 'Kodchasan', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['200', '300', '400', '500', '600', '700'], popularity: 25 },
  { family: 'Athiti', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['200', '300', '400', '500', '600', '700'], popularity: 26 },
  { family: 'Itim', category: 'Handwriting', subsets: ['thai', 'latin'], variants: ['400'], popularity: 27 },
  { family: 'Charm', category: 'Handwriting', subsets: ['thai', 'latin'], variants: ['400', '700'], popularity: 28 },
  { family: 'Charmonman', category: 'Handwriting', subsets: ['thai', 'latin'], variants: ['400', '700'], popularity: 29 },
  { family: 'Pattaya', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['400'], popularity: 30 },
  { family: 'Srisakdi', category: 'Display', subsets: ['thai', 'latin'], variants: ['400', '700'], popularity: 31 },
  { family: 'Noto Looped Thai', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['400', '500', '600', '700'], popularity: 32 },
  { family: 'Noto Sans Thai Looped', category: 'Sans Serif', subsets: ['thai', 'latin'], variants: ['100', '200', '300', '400', '500', '600', '700', '800', '900'], popularity: 33 },
  { family: 'Playpen Sans Thai', category: 'Handwriting', subsets: ['thai', 'latin'], variants: ['300', '400', '500', '600', '700', '800'], popularity: 34 },
  { family: 'Plus Jakarta Sans', category: 'Sans Serif', subsets: ['latin'], variants: ['300', '400', '500', '600', '700', '800', '400i', '700i'], popularity: 35 },
  { family: 'Roboto', category: 'Sans Serif', subsets: ['latin'], variants: ['100', '300', '400', '500', '700', '900', '400i', '700i'], popularity: 36 },
  { family: 'Open Sans', category: 'Sans Serif', subsets: ['latin'], variants: ['300', '400', '500', '600', '700', '800', '400i', '700i'], popularity: 37 },
  { family: 'Montserrat', category: 'Sans Serif', subsets: ['latin'], variants: ['100', '200', '300', '400', '500', '600', '700', '800', '900', '400i', '700i'], popularity: 38 },
  { family: 'Poppins', category: 'Sans Serif', subsets: ['latin'], variants: ['100', '200', '300', '400', '500', '600', '700', '800', '900', '400i', '700i'], popularity: 39 },
  { family: 'Playfair Display', category: 'Serif', subsets: ['latin'], variants: ['400', '500', '600', '700', '800', '900', '400i', '700i'], popularity: 40 },
  { family: 'Merriweather', category: 'Serif', subsets: ['latin'], variants: ['300', '400', '700', '900', '400i', '700i'], popularity: 41 },
  { family: 'Lora', category: 'Serif', subsets: ['latin'], variants: ['400', '500', '600', '700', '400i', '700i'], popularity: 42 },
  { family: 'Oswald', category: 'Sans Serif', subsets: ['latin'], variants: ['200', '300', '400', '500', '600', '700'], popularity: 43 },
  { family: 'Bebas Neue', category: 'Display', subsets: ['latin'], variants: ['400'], popularity: 44 },
  { family: 'JetBrains Mono', category: 'Monospace', subsets: ['latin'], variants: ['100', '200', '300', '400', '500', '600', '700', '800', '400i', '700i'], popularity: 45 },
  { family: 'Fira Code', category: 'Monospace', subsets: ['latin'], variants: ['300', '400', '500', '600', '700'], popularity: 46 },
  { family: 'Dancing Script', category: 'Handwriting', subsets: ['latin'], variants: ['400', '500', '600', '700'], popularity: 47 },
  { family: 'Pacifico', category: 'Handwriting', subsets: ['latin'], variants: ['400'], popularity: 48 },
];

export function createGoogleFontsCatalog(cacheFilePath) {
  let memoryCatalog = null;
  let memorySource = 'fallback';
  let lastFetchedAt = 0;
  let inflightPromise = null;

  function normalizeEntry(item, idx = 0) {
    const subsets = Array.isArray(item.subsets)
      ? item.subsets.filter((s) => s && s !== 'menu')
      : [];
    const variants = Array.isArray(item.variants)
      ? item.variants
      : Object.keys(item.fonts || {});
    return {
      family: String(item.family || '').trim(),
      category: String(item.category || 'Sans Serif').trim() || 'Sans Serif',
      subsets,
      variants: variants.length > 0 ? variants : ['400'],
      popularity: Number.isFinite(Number(item.popularity)) ? Number(item.popularity) : idx + 1,
      designers: Array.isArray(item.designers) ? item.designers.slice(0, 3) : [],
      dateAdded: String(item.dateAdded || ''),
    };
  }

  function loadDiskCache() {
    if (!cacheFilePath) return null;
    try {
      if (!fs.existsSync(cacheFilePath)) return null;
      const raw = JSON.parse(fs.readFileSync(cacheFilePath, 'utf8'));
      if (Array.isArray(raw?.fonts) && raw.fonts.length > 100) {
        return {
          fonts: raw.fonts,
          fetchedAt: Number(raw.fetchedAt || 0),
        };
      }
    } catch {}
    return null;
  }

  function saveDiskCache(fonts, fetchedAt) {
    if (!cacheFilePath) return;
    try {
      fs.mkdirSync(path.dirname(cacheFilePath), { recursive: true });
      const tmp = `${cacheFilePath}.tmp_${process.pid}`;
      fs.writeFileSync(tmp, JSON.stringify({ fetchedAt, fonts }), 'utf8');
      fs.renameSync(tmp, cacheFilePath);
    } catch {}
  }

  async function refreshFromRemote() {
    if (inflightPromise) return inflightPromise;
    inflightPromise = (async () => {
      const apiKey = String(process.env.GOOGLE_FONTS_API_KEY || '').trim();
      if (apiKey) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 8000);
          const res = await fetch(
            `https://www.googleapis.com/webfonts/v1/webfonts?key=${encodeURIComponent(apiKey)}&sort=popularity`,
            { signal: controller.signal }
          );
          clearTimeout(timer);
          if (res.ok) {
            const data = await res.json();
            const items = Array.isArray(data?.items) ? data.items : [];
            if (items.length > 100) {
              const normalized = items.map((it, idx) =>
                normalizeEntry(
                  {
                    family: it.family,
                    category:
                      it.category === 'sans-serif'
                        ? 'Sans Serif'
                        : it.category === 'serif'
                          ? 'Serif'
                          : it.category === 'display'
                            ? 'Display'
                            : it.category === 'handwriting'
                              ? 'Handwriting'
                              : it.category === 'monospace'
                                ? 'Monospace'
                                : it.category,
                    subsets: it.subsets || [],
                    variants: (it.variants || []).map((v) =>
                      v === 'regular' ? '400' : v === 'italic' ? '400i' : v.replace('italic', 'i')
                    ),
                    popularity: idx + 1,
                    dateAdded: it.lastModified || '',
                  },
                  idx
                )
              );
              memoryCatalog = normalized;
              memorySource = 'live';
              lastFetchedAt = Date.now();
              saveDiskCache(normalized, lastFetchedAt);
              return normalized;
            }
          }
        } catch {}
      }

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 9000);
        const res = await fetch(GOOGLE_METADATA_URL, {
          signal: controller.signal,
          headers: { 'User-Agent': 'Mozilla/5.0 EDMS-Graphic-Studio/2.0' },
        });
        clearTimeout(timer);
        if (res.ok) {
          const txt = await res.text();
          const clean = txt.startsWith(")]}'") ? txt.slice(txt.indexOf('\n') + 1) : txt;
          const data = JSON.parse(clean);
          const list = Array.isArray(data?.familyMetadataList) ? data.familyMetadataList : [];
          if (list.length > 100) {
            const normalized = list
              .map((it, idx) => normalizeEntry(it, idx))
              .filter((f) => Boolean(f.family));
            memoryCatalog = normalized;
            memorySource = 'live';
            lastFetchedAt = Date.now();
            saveDiskCache(normalized, lastFetchedAt);
            return normalized;
          }
        }
      } catch {}

      return null;
    })();

    try {
      return await inflightPromise;
    } finally {
      inflightPromise = null;
    }
  }

  async function ensureCatalog(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && memoryCatalog && now - lastFetchedAt < CACHE_TTL_MS) {
      return { fonts: memoryCatalog, source: memorySource };
    }

    if (!forceRefresh && !memoryCatalog) {
      const disk = loadDiskCache();
      if (disk) {
        memoryCatalog = disk.fonts;
        memorySource = 'cache';
        lastFetchedAt = disk.fetchedAt;
        if (now - disk.fetchedAt < CACHE_TTL_MS) {
          return { fonts: memoryCatalog, source: memorySource };
        }
      }
    }

    const remote = await refreshFromRemote();
    if (remote && remote.length > 0) {
      return { fonts: remote, source: 'live' };
    }

    if (memoryCatalog && memoryCatalog.length > 0) {
      return { fonts: memoryCatalog, source: memorySource };
    }

    memoryCatalog = FALLBACK_GOOGLE_FONTS.map((f, i) => normalizeEntry(f, i));
    memorySource = 'fallback';
    lastFetchedAt = now;
    return { fonts: memoryCatalog, source: 'fallback' };
  }

  async function queryGoogleFonts(params = {}) {
    const {
      q = '',
      category = 'all',
      subset = 'all',
      sort = 'popularity',
      offset = 0,
      limit = 60,
      refresh = false,
    } = params;

    const { fonts: catalog, source } = await ensureCatalog(Boolean(refresh));
    const qNorm = String(q || '').trim().toLowerCase();
    const catNorm = String(category || 'all').trim().toLowerCase();
    const subNorm = String(subset || 'all').trim().toLowerCase();

    const filtered = catalog.filter((f) => {
      if (catNorm && catNorm !== 'all' && f.category.toLowerCase() !== catNorm) return false;
      if (subNorm && subNorm !== 'all' && !f.subsets.some((s) => s.toLowerCase() === subNorm)) return false;
      if (qNorm && !f.family.toLowerCase().includes(qNorm) && !f.category.toLowerCase().includes(qNorm)) {
        return false;
      }
      return true;
    });

    const sorted = [...filtered];
    if (sort === 'alpha') {
      sorted.sort((a, b) => a.family.localeCompare(b.family));
    } else if (sort === 'newest') {
      sorted.sort((a, b) => String(b.dateAdded || '').localeCompare(String(a.dateAdded || '')));
    } else {
      sorted.sort((a, b) => (a.popularity || 999999) - (b.popularity || 999999));
    }

    const safeOffset = Math.max(0, Number(offset) || 0);
    const safeLimit = Math.max(1, Math.min(200, Number(limit) || 60));
    const slice = sorted.slice(safeOffset, safeOffset + safeLimit);

    const categories = Array.from(new Set(catalog.map((f) => f.category))).sort();
    const thaiCount = catalog.filter((f) => f.subsets.includes('thai')).length;

    return {
      fonts: slice,
      total: sorted.length,
      catalogTotal: catalog.length,
      thaiCount,
      hasMore: safeOffset + slice.length < sorted.length,
      offset: safeOffset,
      limit: safeLimit,
      source,
      categories,
    };
  }

  async function findGoogleFont(family) {
    const clean = String(family || '').trim().toLowerCase();
    if (!clean) return null;
    const { fonts } = await ensureCatalog(false);
    return fonts.find((f) => f.family.toLowerCase() === clean) || null;
  }

  return {
    ensureCatalog,
    queryGoogleFonts,
    findGoogleFont,
  };
}
