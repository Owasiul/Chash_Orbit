import { surfaceAt } from '@/lib/geo/water';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { fetchEnvironment, NasaDataUnavailableError, type Environment } from '@/lib/nasa/environment';
import { analyze, computeRisks, type FarmerInputs, type FarmerPriorities } from '@/lib/decision/engine';
import {
  inferSoilType,
  seedCrops,
  getCropByName,
  type IrrigationType,
  type SoilType,
} from '@/lib/crops';
import { translateMessage, type Locale } from '@/lib/i18n';
import { createRateLimiter, clientIp, tooManyRequests } from '@/lib/rate-limit';

// Each analysis fans out to several NASA APIs; cap it per client.
const analyzeLimiter = createRateLimiter({ limit: 20, windowMs: 60 * 1000 });

// ── Request / response types ─────────────────────────────────────────────────
interface AnalyzeBody {
  latitude: number;
  longitude: number;
  locationName?: string;
  country?: string;
  area?: number;
  areaUnit?: 'acres' | 'hectares';
  currentCrop?: string | null;
  locale?: Locale;
  desiredCrops: string[];
  irrigation: IrrigationType | 'rainfed' | 'limited' | 'reliable';
  soilType?: SoilType;
  priorities: FarmerPriorities;
  polygon?: [number, number][];
}

function requestLocale(req: Request): Locale {
  return req.headers.get('accept-language')?.toLowerCase().startsWith('bn')
    ? 'bn-BD'
    : 'en';
}

function bad(msg: string, status = 400, locale: Locale = 'en') {
  return NextResponse.json({ error: translateMessage(locale, msg) }, { status });
}

export async function POST(req: Request) {
  let body: AnalyzeBody;
  let locale = requestLocale(req);
  if (!analyzeLimiter.check(clientIp(req))) return tooManyRequests(locale);
  try {
    body = (await req.json()) as AnalyzeBody;
    if (body.locale === 'bn-BD') locale = 'bn-BD';
  } catch {
    return bad('Invalid JSON body.', 400, locale);
  }

  // Validate
  const { latitude, longitude, desiredCrops, priorities, irrigation } = body;
  if (typeof latitude !== 'number' || typeof longitude !== 'number') return bad('latitude and longitude are required.', 400, locale);
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
    return bad('latitude must be within ±90 and longitude within ±180.', 400, locale);
  }
  if (!Array.isArray(desiredCrops) || desiredCrops.length === 0) return bad('desiredCrops must be a non-empty array.', 400, locale);
  if (desiredCrops.length > 20 || !desiredCrops.every(c => typeof c === 'string')) return bad('desiredCrops must be at most 20 crop names.', 400, locale);
  if (!priorities || typeof priorities.soil !== 'number' || typeof priorities.water !== 'number' || typeof priorities.climate !== 'number' || typeof priorities.income !== 'number') {
    return bad('priorities (soil, water, climate, income) are required.', 400, locale);
  }
  const pVals = [priorities.soil, priorities.water, priorities.climate, priorities.income];
  if (!pVals.every(v => Number.isFinite(v) && v >= 0 && v <= 100) || pVals.reduce((x, y) => x + y, 0) === 0) {
    return bad('priorities must each be between 0 and 100, and not all zero.', 400, locale);
  }
  if (body.area !== undefined && body.area !== null && (typeof body.area !== 'number' || !Number.isFinite(body.area) || body.area <= 0)) {
    return bad('area must be a positive number.', 400, locale);
  }
  if (body.polygon !== undefined && body.polygon !== null && (!Array.isArray(body.polygon) || body.polygon.length > 500)) {
    return bad('polygon must be an array of at most 500 points.', 400, locale);
  }
  if (!['rainfed', 'limited', 'reliable'].includes(irrigation)) return bad('irrigation must be rainfed | limited | reliable.', 400, locale);

  // Ensure crop library is seeded (idempotent).
  try {
    if ((await db.crop.count()) === 0) await seedCrops(db);
  } catch {
    // ignore seed failure — we still have the static library
  }

  const soilType: SoilType = body.soilType ?? 'unknown';
  const resolvedSoil = soilType === 'unknown' ? inferSoilType(latitude, longitude) : soilType;

  const inputs: FarmerInputs = {
    latitude,
    longitude,
    area: body.area,
    areaUnit: body.areaUnit,
    currentCrop: body.currentCrop ?? null,
    desiredCrops,
    irrigation,
    soilType,
    priorities,
    polygon: body.polygon,
  };

  // ── Step 1: Find-or-create the Farm record (best-effort persistence) ──
  let farm;
  try {
    farm = await db.farm.upsert({
      where: { latitude_longitude: { latitude, longitude } },
      create: {
        name: body.locationName || `Field at ${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,
        latitude,
        longitude,
        locationName: body.locationName || '',
        country: body.country || null,
        area: body.area ?? null,
        areaUnit: body.areaUnit ?? 'acres',
        soilType: resolvedSoil,
        irrigationType: irrigation,
        currentCrop: body.currentCrop ?? null,
      },
      update: {
        locationName: body.locationName ?? undefined,
        country: body.country ?? undefined,
        area: body.area ?? undefined,
        areaUnit: body.areaUnit ?? undefined,
        soilType: resolvedSoil,
        irrigationType: irrigation,
        currentCrop: body.currentCrop ?? null,
      },
    });
  } catch (e) {
    console.warn('Database unavailable or failed to persist farm, using ephemeral session:', e);
    const now = new Date();
    farm = {
      id: `ephemeral-${latitude.toFixed(4)}-${longitude.toFixed(4)}`,
      name: body.locationName || `Field at ${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,
      latitude,
      longitude,
      locationName: body.locationName || '',
      country: body.country || null,
      area: body.area ?? null,
      areaUnit: body.areaUnit ?? 'acres',
      soilType: resolvedSoil,
      irrigationType: irrigation,
      currentCrop: body.currentCrop ?? null,
      createdAt: now,
      updatedAt: now,
    };
  }

  // ── Step 2: Save farmer preferences (replace existing) ─────────────────
  await db.farmerPreference.upsert({
    where: { farmId: farm.id },
    create: {
      farmId: farm.id,
      soilHealthWeight: priorities.soil,
      waterWeight: priorities.water,
      climateWeight: priorities.climate,
      incomeWeight: priorities.income,
    },
    update: {
      soilHealthWeight: priorities.soil,
      waterWeight: priorities.water,
      climateWeight: priorities.climate,
      incomeWeight: priorities.income,
    },
  }).catch(() => { /* best-effort */ });

  // ── Step 3: Save farmer crops (replace existing) ───────────────────────
  await db.farmerCrop.deleteMany({ where: { farmId: farm.id } }).catch(() => {});
  for (const cropName of desiredCrops) {
    const crop = await db.crop.findUnique({ where: { name: cropName } }).catch(() => null);
    if (crop) {
      await db.farmerCrop.create({
        data: {
          farmId: farm.id,
          cropId: crop.id,
          cropRole: 'considering',
        },
      }).catch(() => { /* ignore dupes */ });
    }
  }

  // ── Step 4: Fetch NASA environment ─────────────────────────────────────
  const currentCrop = body.currentCrop ? getCropByName(body.currentCrop) : null;
  const cropWaterMm = currentCrop?.waterMm ?? 500;
  const currentCropIsLegume = currentCrop?.nitrogenEffect === 'fixer';

  let env: Environment;
  try {
    env = await fetchEnvironment(latitude, longitude, cropWaterMm, currentCropIsLegume, body.polygon);
  } catch (error) {
    if (error instanceof NasaDataUnavailableError) return bad(error.message, 503, locale);
    throw error;
  }

  // ── Step 5: Run decision engine ────────────────────────────────────────
  const result = analyze(inputs, env);
  const surface = surfaceAt(latitude, longitude);
  if (surface !== 'land') {
    result.viability = {
      farmable: false,
      reason: surface === 'sea'
        ? 'This location is in the sea or ocean, so it cannot be farmed.'
        : 'This location is on a lake, so it cannot be farmed.',
    };
    result.recommendations = [];
  }

  // ── Step 6: Persist field observation (normalized) ─────────────────────
  try {
    await db.fieldObservation.create({
      data: {
        farmId: farm.id,
        temperature: env.temperature.current,
        rainfall: env.rainfall.annualRainfall,
        soilMoisture: env.soilMoisture.currentPct,
        ndvi: env.vegetation.ndvi,
        heatRisk: result.risks.heatRisk,
        droughtRisk: result.risks.droughtRisk,
        floodRisk: result.risks.floodRisk,
        soilMoistureDeficit: result.risks.soilMoistureDeficit,
        source: env.overallSource,
        observationDate: new Date(),
      },
    });
  } catch {
    // best-effort
  }

  // ── Step 7: Persist the rotation plan + years (replace existing) ────────
  try {
    await db.rotationPlan.deleteMany({ where: { farmId: farm.id } });
    const plan = await db.rotationPlan.create({
      data: {
        farmId: farm.id,
        name: result.rotationPlan.name,
        overallScore: result.rotationPlan.overallScore,
        soilScore: result.rotationPlan.soilScore,
        waterScore: result.rotationPlan.waterScore,
        climateScore: result.rotationPlan.climateScore,
        incomeScore: result.rotationPlan.incomeScore,
      },
    });
    for (const y of result.rotationPlan.years) {
      const cropRow = await db.crop.findUnique({ where: { name: y.crop } }).catch(() => null);
      if (cropRow) {
        await db.rotationYear.create({
          data: {
            rotationPlanId: plan.id,
            year: y.year,
            cropId: cropRow.id,
            coverCrop: y.coverCrop,
            irrigationLevel: y.irrigationLevel,
            score: y.score,
            reason: y.reason,
          },
        });
      }
    }
  } catch {
    // best-effort
  }

  // ── Step 8: Return the complete analysis ────────────────────────────────
  return NextResponse.json({
    farmId: farm.id,
    field: {
      farmId: farm.id,
      id: farm.id,
      name: farm.name,
      locationName: farm.locationName,
      country: farm.country,
      latitude: farm.latitude,
      longitude: farm.longitude,
      area: farm.area,
      areaUnit: farm.areaUnit,
      soilType: resolvedSoil,
      soilInferred: soilType === 'unknown',
      irrigationType: farm.irrigationType,
      currentCrop: farm.currentCrop,
      desiredCrops,
      priorities,
      createdAt: farm.createdAt,
      updatedAt: farm.updatedAt,
    },
    environment: {
      temperature: env.temperature,
      rainfall: env.rainfall,
      soilMoisture: env.soilMoisture,
      vegetation: env.vegetation,
      overallSource: env.overallSource,
      overallAttribution: env.overallAttribution,
      rawPower: env.rawPower, // daily series for the Signals temperature chart
      extras: env.extras ?? null,
      // Omitted (undefined) when unavailable; the Signals panel then says so.
      topography: env.topography,
      ecostress: env.ecostress,
    },
    viability: result.viability,
    risks: result.risks,
    cropCompatibility: result.cropCompatibility,
    recommendations: result.recommendations,
    rotationPlan: result.rotationPlan,
    sources: buildSourceList(env),
  });
}

// Rainfall and soil moisture use codes like NASA_POWER / DERIVED; the UI badge
// expects live | cached | derived. NASA_POWER data takes the POWER fetch status.
function badgeSource(code: string, overall: 'live' | 'cached' | 'demo', measured = true): 'live' | 'cached' | 'derived' | 'demo' {
  if (code === 'live' || code === 'cached' || code === 'derived' || code === 'demo') return code;
  if (code === 'NASA_POWER' || code === 'NASA_GPM_IMERG' || code === 'NASA_SMAP') {
    return measured ? (overall === 'demo' ? 'derived' : overall) : 'derived';
  }
  return 'derived';
}

function buildSourceList(env: Environment) {
  const overall = env.overallSource;
  return [
    {
      name: 'Temperature',
      source: env.temperature.source,
      attribution: env.temperature.attribution,
      resolution: env.temperature.resolution ?? '0.5° × 0.5° (~50 km MERRA-2)',
    },
    {
      name: 'Rainfall',
      source: badgeSource(String(env.rainfall.source), overall),
      attribution: env.rainfall.attribution,
      resolution: env.rainfall.resolution ?? '0.5° × 0.5° (~50 km MERRA-2 / GPM)',
    },
    {
      name: 'Soil moisture',
      source: badgeSource(String(env.soilMoisture.source), overall, !!env.soilMoisture.measured),
      attribution: env.soilMoisture.attribution,
      resolution: env.soilMoisture.resolution ?? '0.5° (~50 km derived water balance)',
    },
    {
      name: 'Vegetation (NDVI)',
      source: env.vegetation.source,
      attribution: env.vegetation.attribution,
      resolution: env.vegetation.resolution ?? '250 m (NASA MODIS Terra MOD13Q1)',
    },
  ];
}
