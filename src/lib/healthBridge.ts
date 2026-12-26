import type { HealthWorkout, HealthWeightSample } from '@/lib/health';

/**
 * Safe bridge to Apple Health (HealthKit) via the Capacitor community plugin.
 *
 * The plugin (`@capacitor-community/health`) is loaded ONLY through a dynamic
 * import inside try/catch, and only on a native iOS build. When the package
 * is not installed, the platform is not iOS, or any plugin call fails, every
 * function here degrades gracefully to `false` / `null` — the UI never
 * crashes and the web build never bundles the plugin.
 *
 * The plugin's method names follow its documented API
 * (`isAvailable`, `requestAuthorization`, `queryAggregated`, `saveWorkout`).
 * Because the exact response shapes vary between plugin versions, every call
 * is feature-checked (`typeof plugin.method === 'function'`) and every
 * response is parsed tolerantly — an unexpected shape is treated as
 * "unavailable", never as a crash.
 *
 * Privacy: importing weight NEVER writes to Forge's weight log by itself.
 * `importLatestWeight` only returns the sample; the settings UI asks the
 * user to confirm before saving it.
 */

export type HealthPlatform = 'ios' | 'android' | 'web';

/** Dynamic import that TypeScript/Vite cannot resolve statically on purpose:
 * the package may not be installed, and a static import would break the web
 * build. A non-literal specifier keeps the import type `any` and lets the
 * try/catch below handle "module not found" at runtime. */
async function loadHealthPlugin(): Promise<unknown | null> {
  try {
    const specifier = '@capacitor-community/health';
    const mod = (await import(/* @vite-ignore */ specifier)) as Record<string, unknown>;
    const plugin = mod.Health ?? mod.default ?? mod;
    return typeof plugin === 'object' && plugin !== null ? plugin : null;
  } catch {
    return null;
  }
}

async function loadCapacitorCore(): Promise<Record<string, unknown> | null> {
  try {
    const specifier = '@capacitor/core';
    const mod = (await import(/* @vite-ignore */ specifier)) as Record<string, unknown>;
    return mod;
  } catch {
    return null;
  }
}

/** 'ios' / 'android' when running inside the Capacitor native shell, else 'web'. */
export async function getHealthPlatform(): Promise<HealthPlatform> {
  try {
    const core = await loadCapacitorCore();
    const Capacitor = core?.Capacitor as { getPlatform?: () => string } | undefined;
    const platform = Capacitor?.getPlatform?.();
    if (platform === 'ios') return 'ios';
    if (platform === 'android') return 'android';
  } catch {
    // Fall through to 'web'.
  }
  return 'web';
}

let cachedPlugin: unknown | null | undefined;

/** The loaded plugin instance, or null when unavailable (cached after first check). */
async function getPlugin(): Promise<Record<string, unknown> | null> {
  if (cachedPlugin !== undefined) return cachedPlugin as Record<string, unknown> | null;
  if ((await getHealthPlatform()) !== 'ios') {
    cachedPlugin = null;
    return null;
  }
  const plugin = await loadHealthPlugin();
  cachedPlugin = plugin as Record<string, unknown> | null;
  return cachedPlugin as Record<string, unknown> | null;
}

/** True only on a native iOS build where the Health plugin loads and reports available. */
export async function isHealthAvailable(): Promise<boolean> {
  try {
    const plugin = await getPlugin();
    if (!plugin || typeof plugin.isAvailable !== 'function') return false;
    const result = (await (plugin.isAvailable as () => unknown)()) as { available?: boolean } | boolean | undefined;
    if (typeof result === 'boolean') return result;
    return result?.available === true;
  } catch {
    return false;
  }
}

/** Ask iOS for HealthKit read (weight, workouts) + write (weight, workouts) permission. */
export async function requestPermissions(): Promise<boolean> {
  try {
    const plugin = await getPlugin();
    if (!plugin || typeof plugin.requestAuthorization !== 'function') return false;
    const result = (await (plugin.requestAuthorization as (opts: unknown) => unknown)({
      read: ['weight', 'workout'],
      write: ['weight', 'workout'],
    })) as { authorized?: boolean; status?: string } | boolean | undefined;
    if (typeof result === 'boolean') return result;
    if (result?.authorized === true) return true;
    if (typeof result?.status === 'string') return result.status === 'authorized' || result.status === 'granted';
    // Some plugin versions resolve with no payload on success.
    return result !== undefined && result !== null;
  } catch {
    return false;
  }
}

function pickSamples(payload: unknown): HealthWeightSample[] {
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as Record<string, unknown>;
  const candidates = [obj.samples, obj.aggregatedData, obj.data, obj.results, obj.values];
  const list = candidates.find((c) => Array.isArray(c)) as unknown[] | undefined;
  if (!list) return [];
  const samples: HealthWeightSample[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const value = typeof row.value === 'number' ? row.value : typeof row.quantity === 'number' ? row.quantity : NaN;
    const date = typeof row.startDate === 'string' ? row.startDate : typeof row.date === 'string' ? row.date : null;
    if (Number.isFinite(value) && value > 0 && date) samples.push({ value, date });
  }
  return samples;
}

/**
 * Read the latest body-mass sample from HealthKit (last 30 days).
 * Returns the sample only — the caller (UI) must confirm before saving it
 * into Forge's weight log.
 */
export async function importLatestWeight(): Promise<{ kg: number; date: string } | null> {
  try {
    const plugin = await getPlugin();
    if (!plugin || typeof plugin.queryAggregated !== 'function') return null;
    const now = new Date();
    const from = new Date(now.getTime() - 30 * 86_400_000);
    const payload = await (plugin.queryAggregated as (opts: unknown) => unknown)({
      dataType: 'weight',
      startDate: from.toISOString(),
      endDate: now.toISOString(),
    });
    const samples = pickSamples(payload).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const latest = samples[0];
    if (!latest) return null;
    return { kg: Math.round(latest.value * 10) / 10, date: latest.date };
  } catch {
    return null;
  }
}

/** Save one workout to HealthKit. Returns false when the plugin is unavailable or the save fails. */
export async function exportWorkout(workout: HealthWorkout): Promise<boolean> {
  try {
    const plugin = await getPlugin();
    if (!plugin || typeof plugin.saveWorkout !== 'function') return false;
    await (plugin.saveWorkout as (opts: unknown) => unknown)({
      activityType: workout.activityType,
      startDate: workout.startDate,
      endDate: workout.endDate,
      ...(typeof workout.totalEnergyBurned === 'number'
        ? { energy: workout.totalEnergyBurned, energyUnit: 'kcal' }
        : {}),
    });
    return true;
  } catch {
    return false;
  }
}
