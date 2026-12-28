import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  collection,
  doc,
  endAt,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  startAt,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import {
  formatDistanceFa,
  getGeohashSearchPrefixes,
  haversineDistanceKm,
} from './src/lib/geohash.ts';
import { SAMPLE_B_NEARBY_CARDS } from './src/lib/nearbySampleB.ts';
import type {
  GuildType,
  NearbyCardItem,
  NearbyReportReason,
  NearbySortId,
  TemplateId,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const fbApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(fbApp, firebaseConfig.firestoreDatabaseId);

const ALLOWED_GUILDS = new Set<GuildType>([
  'personal',
  'restaurant',
  'clinic',
  'shop',
  'salon',
  'lawyer',
  'freelancer',
  'realestate',
  'auto',
  'bakery',
  'pharmacy',
  'gold',
  'construction',
  'academy',
  'fitness',
  'electronics',
  'photography',
  'travel',
  'other',
]);

const ALLOWED_REASONS = new Set<NearbyReportReason>([
  'wrong_location',
  'closed_business',
  'wrong_contact',
  'spam',
]);

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value) return value;
  return '2026-12-01T00:00:00.000Z';
}

interface RawNearbyRecord {
  id: string;
  slug: string;
  guild: GuildType;
  templateId: TemplateId;
  fullName: string;
  jobTitle: string;
  companyName: string;
  bio?: string;
  phone: string;
  website?: string;
  address?: string;
  workingHours?: string;
  logoDataUrl?: string;
  avatarDataUrl?: string;
  socials: NearbyCardItem['socials'];
  maps: NearbyCardItem['maps'];
  lat: number;
  lng: number;
  floatingLocation?: boolean;
  locationUpdatedAt?: string;
  geohash: string;
  updatedAt: string;
  ownerId?: string;
  source: 'firestore' | 'sample-b';
}

async function fetchFirestoreByGeohashPrefixes(
  prefixes: string[]
): Promise<RawNearbyRecord[]> {
  const seen = new Map<string, RawNearbyRecord>();

  await Promise.all(
    prefixes.map(async (prefix) => {
      try {
        const q = query(
          collection(db, 'nearbyDirectory'),
          orderBy('geohash'),
          startAt(prefix),
          endAt(`${prefix}\uf8ff`),
          limit(100)
        );
        const snap = await getDocs(q);
        snap.forEach((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          if (d.nearbyVisible === false) return;
          const lat = Number(d.lat);
          const lng = Number(d.lng);
          const geohash = String(d.geohash || '');
          if (!Number.isFinite(lat) || !Number.isFinite(lng) || !geohash) return;

          seen.set(docSnap.id, {
            id: docSnap.id,
            slug: String(d.slug || docSnap.id),
            guild: (ALLOWED_GUILDS.has(d.guild as GuildType)
              ? d.guild
              : 'other') as GuildType,
            templateId: String(d.templateId || 'classic') as TemplateId,
            fullName: String(d.fullName || ''),
            jobTitle: String(d.jobTitle || ''),
            companyName: String(d.companyName || ''),
            bio: typeof d.bio === 'string' ? d.bio : undefined,
            phone: String(d.phone || ''),
            website: typeof d.website === 'string' ? d.website : undefined,
            address: typeof d.address === 'string' ? d.address : undefined,
            workingHours:
              typeof d.workingHours === 'string' ? d.workingHours : undefined,
            logoDataUrl:
              typeof d.logoDataUrl === 'string' ? d.logoDataUrl : undefined,
            avatarDataUrl:
              typeof d.avatarDataUrl === 'string' ? d.avatarDataUrl : undefined,
            socials: (d.socials as NearbyCardItem['socials']) || {},
            maps: (d.maps as NearbyCardItem['maps']) || {},
            lat,
            lng,
            floatingLocation:
              typeof d.floatingLocation === 'boolean'
                ? d.floatingLocation
                : d.guild === 'personal',
            locationUpdatedAt:
              typeof d.locationUpdatedAt === 'string'
                ? d.locationUpdatedAt
                : undefined,
            geohash,
            updatedAt: toIsoString(d.updatedAt),
            ownerId: typeof d.ownerId === 'string' ? d.ownerId : undefined,
            source: d.isSampleB ? 'sample-b' : 'firestore',
          });
        });
      } catch (err) {
        console.warn('Firestore nearby geohash prefix query fallback:', err);
      }
    })
  );

  return Array.from(seen.values());
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      nearbyEngine: 'firestore-geohash',
      hasNeshanKey: Boolean(process.env.NESHAN_API_KEY),
    });
  });

  /**
   * Transient server-side Geohash search over Firestore nearbyDirectory + Sample B.
   * Searcher coordinates are processed strictly in-memory and never stored or logged.
   */
  app.post('/api/nearby/search', async (req, res) => {
    const body = (req.body || {}) as {
      lat?: unknown;
      lng?: unknown;
      radiusKm?: unknown;
      guild?: unknown;
      sort?: unknown;
      excludeIds?: unknown;
      excludeOwnerId?: unknown;
    };

    const lat = Number(body.lat);
    const lng = Number(body.lng);
    const rawRadius = Number(body.radiusKm ?? 5);
    const radiusKm = Number.isFinite(rawRadius)
      ? Math.min(50, Math.max(0.05, rawRadius))
      : 5;

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      res.status(400).json({ error: 'مختصات جغرافیایی نامعتبر است.' });
      return;
    }

    const guildFilter =
      typeof body.guild === 'string' && ALLOWED_GUILDS.has(body.guild as GuildType)
        ? (body.guild as GuildType)
        : 'all';

    const sortMode: NearbySortId =
      body.sort === 'newest' || body.sort === 'name' ? body.sort : 'distance';

    const excludeSet = new Set<string>(
      Array.isArray(body.excludeIds)
        ? body.excludeIds.filter((v): v is string => typeof v === 'string').slice(0, 100)
        : []
    );

    const excludeOwnerId =
      typeof body.excludeOwnerId === 'string'
        ? body.excludeOwnerId.trim().slice(0, 128)
        : '';

    const geohashPrefixes = getGeohashSearchPrefixes(lat, lng, radiusKm);
    const firestoreRecords = await fetchFirestoreByGeohashPrefixes(geohashPrefixes);

    const mergedMap = new Map<string, RawNearbyRecord>();
    for (const rec of firestoreRecords) {
      mergedMap.set(rec.id, rec);
    }

    // Merge Sample B records matching the geohash prefixes if not already materialized in Firestore
    for (const sample of SAMPLE_B_NEARBY_CARDS) {
      if (mergedMap.has(sample.id)) continue;
      if (!geohashPrefixes.some((prefix) => sample.geohash.startsWith(prefix))) {
        continue;
      }
      mergedMap.set(sample.id, {
        id: sample.id,
        slug: sample.slug,
        guild: sample.guild,
        templateId: sample.templateId,
        fullName: sample.fullName,
        jobTitle: sample.jobTitle,
        companyName: sample.companyName,
        bio: sample.bio,
        phone: sample.phone,
        address: sample.address,
        workingHours: sample.workingHours,
        socials: sample.socials,
        maps: sample.maps,
        lat: sample.lat,
        lng: sample.lng,
        geohash: sample.geohash,
        updatedAt: sample.updatedAt,
        source: 'sample-b',
      });
    }

    const candidates = Array.from(mergedMap.values());
    const matched: NearbyCardItem[] = [];

    for (const item of candidates) {
      if (excludeSet.has(item.id)) continue;
      if (excludeOwnerId && item.source !== 'sample-b' && item.ownerId === excludeOwnerId) {
        continue;
      }
      if (guildFilter !== 'all' && item.guild !== guildFilter) continue;

      const distanceKm = haversineDistanceKm(lat, lng, item.lat, item.lng);
      if (distanceKm > radiusKm) continue;

      matched.push({
        id: item.id,
        slug: item.slug,
        guild: item.guild,
        templateId: item.templateId,
        fullName: item.fullName,
        jobTitle: item.jobTitle,
        companyName: item.companyName,
        bio: item.bio,
        phone: item.phone,
        website: item.website,
        address: item.address,
        workingHours: item.workingHours,
        logoDataUrl: item.logoDataUrl,
        avatarDataUrl: item.avatarDataUrl,
        socials: item.socials,
        maps: item.maps,
        location: { lat: item.lat, lng: item.lng },
        floatingLocation: item.floatingLocation,
        locationUpdatedAt: item.locationUpdatedAt,
        geohash: item.geohash,
        distanceKm,
        distanceLabelFa: formatDistanceFa(distanceKm),
        updatedAt: item.updatedAt,
        source: item.source,
      });
    }

    matched.sort((a, b) => {
      if (sortMode === 'newest') {
        return b.updatedAt.localeCompare(a.updatedAt);
      }
      if (sortMode === 'name') {
        return a.fullName.localeCompare(b.fullName, 'fa');
      }
      return a.distanceKm - b.distanceKm;
    });

    res.json({
      items: matched,
      meta: {
        engine: 'firestore-geohash',
        geohashPrefixes,
        radiusKm,
        totalScanned: candidates.length,
        returnedCount: matched.length,
        hasNeshanKey: Boolean(process.env.NESHAN_API_KEY),
      },
    });
  });

  app.post('/api/nearby/report', (req, res) => {
    const body = (req.body || {}) as { cardId?: unknown; reason?: unknown };
    if (
      typeof body.cardId !== 'string' ||
      !body.cardId ||
      typeof body.reason !== 'string' ||
      !ALLOWED_REASONS.has(body.reason as NearbyReportReason)
    ) {
      res.status(400).json({ error: 'اطلاعات گزارش معتبر نیست.' });
      return;
    }

    res.json({
      ok: true,
      reportId: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    });
  });

  // Public server-side card lookup relay for /c/{slug} when client Firestore WebChannel is throttled
  app.get('/api/cards/public', async (req, res) => {
    const rawSlug = String(req.query.slug || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '');
    if (!rawSlug || rawSlug.length < 3 || rawSlug.length > 80) {
      res.status(400).json({ error: 'نامک کارت معتبر نیست.' });
      return;
    }

    try {
      const slugSnap = await getDoc(doc(db, 'slugs', rawSlug));
      if (!slugSnap.exists()) {
        res.status(404).json({ card: null });
        return;
      }
      const cardId = String(slugSnap.data().cardId || '');
      if (!cardId) {
        res.status(404).json({ card: null });
        return;
      }
      const cardSnap = await getDoc(doc(db, 'cards', cardId));
      if (!cardSnap.exists()) {
        res.status(404).json({ card: null });
        return;
      }
      const data = cardSnap.data() as Record<string, unknown>;
      res.json({
        card: {
          ...data,
          id: cardSnap.id,
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        },
      });
    } catch {
      res.status(502).json({ error: 'خطا در دریافت اطلاعات کارت از سرور.' });
    }
  });

  // Unified places search (Neshan if configured, with automatic OpenStreetMap Nominatim fallback)
  app.get('/api/places/search', async (req, res) => {
    const term = String(req.query.term || '').trim().slice(0, 120);
    const lat = Number(req.query.lat ?? 35.6997);
    const lng = Number(req.query.lng ?? 51.338);
    if (!term) {
      res.json({ items: [] });
      return;
    }
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      res.status(400).json({ error: 'مختصات جغرافیایی نامعتبر است.' });
      return;
    }

    const coordMatch = term.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,،\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (coordMatch) {
      const parsedLat = Number(coordMatch[1]);
      const parsedLng = Number(coordMatch[2]);
      if (
        Number.isFinite(parsedLat) &&
        Number.isFinite(parsedLng) &&
        parsedLat >= -90 &&
        parsedLat <= 90 &&
        parsedLng >= -180 &&
        parsedLng <= 180
      ) {
        res.json({
          items: [
            {
              title: `مختصات (${parsedLat.toFixed(4)}, ${parsedLng.toFixed(4)})`,
              address: 'مختصات جغرافیایی واردشده',
              lat: parsedLat,
              lng: parsedLng,
              source: 'coords',
            },
          ],
        });
        return;
      }
    }

    const apiKey = process.env.NESHAN_API_KEY;
    if (apiKey) {
      try {
        const url = `https://api.neshan.org/v1/search?term=${encodeURIComponent(
          term
        )}&lat=${lat}&lng=${lng}`;
        const upstream = await fetch(url, {
          headers: { 'Api-Key': apiKey },
        });
        if (upstream.ok) {
          const json = (await upstream.json()) as {
            items?: { title?: string; address?: string; location?: { y: number; x: number } }[];
          };
          const mapped = (json.items || [])
            .filter(
              (item) =>
                item.location &&
                Number.isFinite(item.location.y) &&
                Number.isFinite(item.location.x)
            )
            .slice(0, 6)
            .map((item) => ({
              title: String(item.title || term),
              address: String(item.address || ''),
              lat: Number(item.location!.y),
              lng: Number(item.location!.x),
              source: 'neshan',
            }));
          if (mapped.length > 0) {
            res.json({ items: mapped });
            return;
          }
        }
      } catch {
        // Fall through to Nominatim
      }
    }

    try {
      const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&accept-language=fa&limit=6&countrycodes=ir&q=${encodeURIComponent(
        term
      )}`;
      const upstream = await fetch(nominatimUrl, {
        headers: {
          'User-Agent': 'DigiVcardApp/1.0',
          Accept: 'application/json',
        },
      });
      if (!upstream.ok) {
        res.json({ items: [] });
        return;
      }
      const rows = (await upstream.json()) as {
        display_name?: string;
        name?: string;
        lat?: string;
        lon?: string;
      }[];
      const mapped = (Array.isArray(rows) ? rows : [])
        .map((row) => {
          const pLat = Number(row.lat);
          const pLng = Number(row.lon);
          const full = String(row.display_name || row.name || term);
          const parts = full.split('،').map((s) => s.trim()).filter(Boolean);
          const title = String(row.name || parts[0] || term);
          const address = parts.slice(0, 3).join('، ');
          return {
            title,
            address,
            lat: pLat,
            lng: pLng,
            source: 'osm',
          };
        })
        .filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lng));
      res.json({ items: mapped });
    } catch {
      res.json({ items: [] });
    }
  });

  // Optional Neshan API server-side proxy when NESHAN_API_KEY is configured in environment
  app.get('/api/neshan/search', async (req, res) => {
    const apiKey = process.env.NESHAN_API_KEY;
    if (!apiKey) {
      res.status(503).json({ error: 'NESHAN_API_KEY تنظیم نشده است.' });
      return;
    }
    const term = String(req.query.term || '').trim().slice(0, 120);
    const lat = Number(req.query.lat ?? 35.6997);
    const lng = Number(req.query.lng ?? 51.338);
    if (!term) {
      res.json({ items: [] });
      return;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'مختصات جغرافیایی نامعتبر است.' });
      return;
    }
    try {
      const url = `https://api.neshan.org/v1/search?term=${encodeURIComponent(
        term
      )}&lat=${lat}&lng=${lng}`;
      const upstream = await fetch(url, {
        headers: { 'Api-Key': apiKey },
      });
      const json = await upstream.json();
      res.status(upstream.status).json(json);
    } catch {
      res.status(502).json({ error: 'خطا در ارتباط با سرویس نشان.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = resolvePort();
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

function resolvePort(): number {
  const portFlagIdx = process.argv.findIndex((arg) => arg === '--port' || arg === '-p');
  if (portFlagIdx !== -1 && process.argv[portFlagIdx + 1]) {
    const cliPort = Number(process.argv[portFlagIdx + 1]);
    if (Number.isInteger(cliPort) && cliPort > 0 && cliPort <= 65535) {
      return cliPort;
    }
  }
  const portEq = process.argv.find((arg) => arg.startsWith('--port='));
  if (portEq) {
    const cliPort = Number(portEq.split('=')[1]);
    if (Number.isInteger(cliPort) && cliPort > 0 && cliPort <= 65535) {
      return cliPort;
    }
  }
  return Number(process.env.PORT || 3000);
}

startServer().catch((err) => {
  console.error('Server startup error:', err);
  process.exit(1);
});
