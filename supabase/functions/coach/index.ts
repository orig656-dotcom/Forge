import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const MODELS = ["gemini-3.5-flash-lite", "gemini-3-flash-preview", "gemini-flash-latest"];
const EXPERIENCE = ["beginner", "intermediate", "advanced"];
const ENVIRONMENTS = ["gym", "calisthenics", "home_dumbbells", "park", "running", "field", "combat"];
const SPLITS = ["ab", "ppl", "push_pull", "upper_lower", "full_body", "bro"];
const MAX_CONTEXT_LENGTH = 1500;
const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 2000;

// AI quota protection: coach is capped at 30 calls per IP per hour.
// The guard is best-effort and FAILS OPEN: if the `rate_limits` table does not
// exist yet (migration not applied) or any counter query fails, the error is
// logged and the call is allowed, so the guard can never break the function.
const RATE_LIMIT = 30;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MESSAGE = "חרגתם ממכסת השימוש לשעה הקרובה — נסו שוב מאוחר יותר";

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  return "unknown";
}

async function checkRateLimit(req: Request): Promise<boolean> {
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const key = `coach:${clientIp(req)}`;
    const now = Date.now();
    const { data, error } = await admin.from("rate_limits").select("count, window_start").eq("key", key).maybeSingle();
    if (error) throw error;
    if (!data || new Date(data.window_start).getTime() < now - RATE_LIMIT_WINDOW_MS) {
      const { error: upsertError } = await admin
        .from("rate_limits")
        .upsert({ key, count: 1, window_start: new Date(now).toISOString() }, { onConflict: "key" });
      if (upsertError) throw upsertError;
      return true;
    }
    if (data.count >= RATE_LIMIT) return false;
    const { error: updateError } = await admin.from("rate_limits").update({ count: data.count + 1 }).eq("key", key);
    if (updateError) throw updateError;
    return true;
  } catch (err) {
    console.error("Rate limit check failed (fail-open)", err);
    return true;
  }
}

type Profile = { age: number; heightCm: number; weightKg: number; experience: string; goal: "muscle_gain" | "weight_loss"; sex?: "male" | "female" };
type ChatMessage = { role: "user" | "model"; content: string };
type WorkoutPrefs = {
  environments: string[];
  split: string;
  daysPerWeek: number;
  sessionMinutes: number;
  focus: string[];
  exclusions: string[];
  runDays: number;
  combatDays: number;
  scope?: string;
};
type Variation = { avoid: string[]; variationSeed: number };

const SAFETY_RULES = `Always:
- Use warm, encouraging, motivating language. Never shame or criticize.
- Never mention body fat percentage, BMI, or judge the person's weight or appearance.
- Never diagnose medical conditions or prescribe for illness, injury, pregnancy, or eating disorders; gently suggest a doctor or registered dietitian when relevant.
- Reply in Hebrew unless the user clearly writes in another language. Use natural, modern, gender-neutral Hebrew.
- "Forge" is the app's name, not the user's name. Do not address the user by name.`;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function validProfile(p: unknown): Profile | null {
  const x = p as Profile;
  if (!x || typeof x !== "object") return null;
  if (typeof x.age !== "number" || x.age < 18 || x.age > 90) return null;
  if (typeof x.heightCm !== "number" || x.heightCm < 120 || x.heightCm > 230) return null;
  if (typeof x.weightKg !== "number" || x.weightKg < 35 || x.weightKg > 250) return null;
  if (!EXPERIENCE.includes(x.experience)) return null;
  const goal = x.goal === "weight_loss" ? "weight_loss" : "muscle_gain";
  const sex = x.sex === "male" || x.sex === "female" ? x.sex : undefined;
  return { age: x.age, heightCm: x.heightCm, weightKg: x.weightKg, experience: x.experience, goal, sex };
}

function validMessages(m: unknown): ChatMessage[] | null {
  if (!Array.isArray(m) || m.length === 0 || m.length > MAX_MESSAGES) return null;
  const out: ChatMessage[] = [];
  for (const msg of m) {
    if (!msg || (msg.role !== "user" && msg.role !== "model")) return null;
    if (typeof msg.content !== "string" || !msg.content.trim() || msg.content.length > MAX_MESSAGE_LENGTH * 3) return null;
    out.push({ role: msg.role, content: msg.content.slice(0, MAX_MESSAGE_LENGTH * 3) });
  }
  if (out[out.length - 1].role !== "user" || out[out.length - 1].content.length > MAX_MESSAGE_LENGTH) return null;
  return out;
}

function stringList(v: unknown, maxItems: number, maxLen: number): string[] | null {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > maxItems) return null;
  if (!v.every((f) => typeof f === "string" && f.trim().length > 0 && f.length <= maxLen)) return null;
  return v.map((f: string) => f.trim());
}

const smallInt = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 4;

function validPrefs(p: unknown): WorkoutPrefs | null {
  const x = p as WorkoutPrefs;
  if (!x || typeof x !== "object") return null;
  if (!Array.isArray(x.environments) || x.environments.length === 0 || x.environments.length > ENVIRONMENTS.length) return null;
  if (!x.environments.every((e) => ENVIRONMENTS.includes(e))) return null;
  if (!SPLITS.includes(x.split)) return null;
  if (!Number.isInteger(x.daysPerWeek) || x.daysPerWeek < 2 || x.daysPerWeek > 6) return null;
  if (![30, 45, 60, 75, 90].includes(x.sessionMinutes)) return null;
  const focus = stringList(x.focus, 6, 40);
  const exclusions = stringList(x.exclusions, 10, 40);
  if (!focus || !exclusions) return null;
  if (!smallInt(x.runDays) || !smallInt(x.combatDays)) return null;
  const scope = x.scope === "upper" || x.scope === "lower" ? x.scope : "full";
  return {
    environments: Array.from(new Set(x.environments)),
    split: x.split,
    daysPerWeek: x.daysPerWeek,
    sessionMinutes: x.sessionMinutes,
    focus,
    exclusions,
    runDays: x.runDays,
    combatDays: x.combatDays,
    scope,
  };
}

function validVariation(body: Record<string, unknown>): Variation | null {
  const avoid = stringList(body.avoid, 40, 80);
  if (!avoid) return null;
  if (body.variationSeed !== undefined && !Number.isInteger(body.variationSeed)) return null;
  const seed = Number.isInteger(body.variationSeed) ? (body.variationSeed as number) : Math.floor(Math.random() * 1_000_000);
  return { avoid, variationSeed: seed };
}

function validContext(c: unknown): string {
  return typeof c === "string" ? c.trim().slice(0, MAX_CONTEXT_LENGTH) : "";
}

async function getApiKey(): Promise<string | null> {
  const fromEnv = Deno.env.get("GEMINI_API_KEY");
  if (fromEnv) return fromEnv;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await admin.from("app_secrets").select("value").eq("name", "GEMINI_API_KEY").maybeSingle();
  if (error) console.error("Secret lookup failed", error.message);
  return data?.value ?? null;
}

async function callGemini(apiKey: string, body: unknown): Promise<Response> {
  let last: Response | null = null;
  for (const model of MODELS) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) return res;
    console.error("Gemini error", model, res.status, await res.text());
    last = res;
    if (res.status !== 404 && res.status !== 429 && res.status !== 503) break;
  }
  return last!;
}

function errorFor(status: number) {
  if (status === 429) return json({ error: "המכסה היומית החינמית של הבינה המלאכותית נגמרה. נסו שוב מאוחר יותר." }, 429);
  if (status === 400 || status === 403) return json({ error: "מפתח שירות הבינה המלאכותית נדחה." }, 502);
  return json({ error: "המאמן עמוס כרגע. נסו שוב בעוד רגע." }, 502);
}

function extractText(data: unknown): string {
  const parts = (data as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] })
    ?.candidates?.[0]?.content?.parts ?? [];
  return parts.filter((p) => !p.thought).map((p) => p.text ?? "").join("").trim();
}

function profileLine(p: Profile) {
  const goal = p.goal === "weight_loss" ? "weight loss while preserving muscle and strength" : "muscle gain";
  const sex = p.sex ? `, sex ${p.sex}` : "";
  return `User profile: age ${p.age}${sex}, height ${p.heightCm} cm, weight ${p.weightKg} kg, training experience ${p.experience}, goal ${goal}.`;
}

const ENV_POOLS: Record<string, string> = {
  gym: "commercial gym: machines, cables, barbells, racks, dumbbells, benches",
  calisthenics: "calisthenics: pull-up bar, parallel bars (dips), gymnastic rings, floor work",
  home_dumbbells: "home: dumbbells, kettlebells, adjustable bench",
  park: "public fitness park: pull-up stations, parallel bars, benches, stairs",
  running: "running: asphalt, beach/sand, trails, track intervals, hills",
  field: "field / improvised: weighted sandbag, rocks, benches, uneven changing terrain",
  combat: "combat gym: heavy bag, stance and footwork drills, combinations, fight conditioning",
};

const SPLIT_RULES: Record<string, string> = {
  ab: 'AB split: two alternating workouts. A = upper body (chest, back, shoulders, arms), B = legs, glutes and core. Name days "יום A – פלג גוף עליון" / "יום B – רגליים וליבה" and alternate A, B, A, B...',
  ppl: 'Push-Pull-Legs: rotate "דחיפה" (chest, shoulders, triceps), "משיכה" (back, rear delts, biceps), "רגליים" (quads, hamstrings, glutes, calves). If training days are not a multiple of 3, keep rotating the cycle across weeks (rolling split).',
  push_pull: 'Push-Pull: alternate "דחיפה" (chest, shoulders, triceps, quads) and "משיכה" (back, biceps, hamstrings, glutes).',
  upper_lower: 'Upper-Lower: alternate "פלג גוף עליון" and "פלג גוף תחתון"; when there are 2+ of each, make one heavier (strength) and one higher-volume, e.g. "פלג גוף עליון – כוח" / "פלג גוף עליון – נפח".',
  full_body: 'Full Body: every session trains the whole body; vary the main lifts and angles between sessions (e.g. "גוף מלא A", "גוף מלא B", "גוף מלא C").',
  bro: 'Bro Split: one major group per day – "חזה", "גב", "כתפיים", "רגליים", "ידיים". With fewer than 5 days combine sensibly (e.g. חזה וכתפיים, גב וידיים, רגליים); with 6 days add a lagging-muscle day.',
};

// Training scope ("מה לאמן?"): which part of the body the plan covers at all.
// Split rules are reinterpreted inside the chosen scope, never across it.
const SCOPE_RULES: Record<string, string> = {
  full: "Training scope is the FULL BODY: train upper and lower body in a balanced way.",
  upper:
    "Training scope is UPPER BODY ONLY: every day trains the upper body only (chest, back, shoulders, arms). Never prescribe any leg or glute exercise — no squats, deadlifts, leg press, lunges, leg curls/extensions or calf work. Reinterpret the split within the upper body: PPL becomes push/pull alternating, AB becomes push/pull, upper_lower becomes heavy/volume upper-body days, full_body becomes upper-body full sessions, bro becomes chest/back/shoulders/arms days.",
  lower:
    "Training scope is LOWER BODY ONLY: every day trains legs and glutes only (quads, hamstrings, glutes, calves, plus core work). Never prescribe any upper-body exercise. Reinterpret the split within the lower body: bro becomes quads/hamstrings/glutes/calves days, PPL becomes quad-dominant / hamstring-and-glute alternating days, AB becomes two different lower-body days, upper_lower becomes heavy/volume lower-body days, full_body becomes lower-body full sessions.",
};

function exerciseCount(minutes: number) {
  if (minutes <= 30) return "3 to 4";
  if (minutes <= 45) return "4 to 5";
  if (minutes <= 60) return "5 to 6";
  return "6 to 8";
}

const workoutSchema = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING" },
    overview: { type: "STRING", description: "2 encouraging sentences describing the plan." },
    progression: { type: "ARRAY", items: { type: "STRING" }, description: "How to progress week to week." },
    frequency_label: { type: "STRING", description: 'Short split label, e.g. "PPL × 2".' },
    rules: { type: "ARRAY", items: { type: "STRING" }, description: "Hebrew load-adjustment rules applied in this plan." },
    weeks: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          week: { type: "INTEGER" },
          theme: { type: "STRING" },
          days: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                name: { type: "STRING" },
                focus: { type: "STRING" },
                exercises: {
                  type: "ARRAY",
                  items: {
                    type: "OBJECT",
                    properties: {
                      name: { type: "STRING" },
                      sets: { type: "INTEGER" },
                      reps: { type: "STRING" },
                      rest: { type: "STRING" },
                      note: { type: "STRING" },
                      role: { type: "STRING", enum: ["main", "accessory"] },
                      alternatives: { type: "ARRAY", items: { type: "STRING" } },
                    },
                    required: ["name", "sets", "reps", "rest", "role", "alternatives"],
                  },
                },
              },
              required: ["name", "focus", "exercises"],
            },
          },
        },
        required: ["week", "theme", "days"],
      },
    },
  },
  required: ["title", "overview", "progression", "rules", "weeks"],
};

async function handleChat(apiKey: string, profile: Profile, messages: ChatMessage[], context: string) {
  const goalText = profile.goal === "weight_loss" ? "lose weight while keeping muscle and strength" : "build muscle";
  const contextBlock = context ? `\nCurrent nutrition targets and data (use these numbers):\n${context}\n` : "";
  const res = await callGemini(apiKey, {
    system_instruction: {
      parts: [{
        text: `You are Forge's friendly sports nutrition coach helping someone ${goalText}.
${profileLine(profile)}${contextBlock}
Build personalized meal plans, grocery lists, high-protein ideas, and practical tips. Give approximate daily calorie and protein targets when helpful, as ranges.
Format with short sections. Use "## " for section titles, "- " for bullets, and **bold** for key numbers. Keep replies focused and under 350 words unless a full multi-day plan is requested.
${SAFETY_RULES}`,
      }],
    },
    contents: messages.map((m) => ({ role: m.role, parts: [{ text: m.content }] })),
    generationConfig: { maxOutputTokens: 2048, temperature: 0.7 },
  });
  if (!res.ok) return errorFor(res.status);
  const reply = extractText(await res.json());
  if (!reply) return json({ error: "המאמן לא השיב. נסו שוב." }, 502);
  return json({ reply });
}

async function handleWorkout(apiKey: string, profile: Profile, prefs: WorkoutPrefs, variation: Variation) {
  const pool = prefs.environments.map((e) => `- ${ENV_POOLS[e]}`).join("\n");
  const strengthEnvs = prefs.environments.filter((e) => e !== "running" && e !== "combat");
  const goalRule = profile.goal === "weight_loss"
    ? "- Goal is weight loss: preserve muscle and strength with heavy-ish main lifts, moderate total volume, and short conditioning finishers. Never prescribe extreme volume."
    : "- Goal is muscle gain: hypertrophy-focused volume with progressive overload on main lifts.";
  const loadRules = [
    prefs.runDays > 0
      ? `- The user also runs ${prefs.runDays} day(s) per week: reduce leg volume and intensity on sessions adjacent to run days (avoid heavy squats/deadlifts and high-volume lunges the day before a run), and keep plyometrics minimal.`
      : "",
    prefs.combatDays > 0
      ? `- The user also does ${prefs.combatDays} combat/boxing session(s) per week: reduce upper-body pressing volume, grip-heavy work and shoulder fatigue on sessions adjacent to combat days; favour shoulder-health work (face pulls, rotator cuff) over heavy overhead pressing.`
      : "",
  ].filter(Boolean).join("\n");
  const res = await callGemini(apiKey, {
    system_instruction: {
      parts: [{
        text: `You are Forge's strength coach. Design a 4-week progressive program.
Structure:
- Exactly 4 weeks, each with exactly ${prefs.daysPerWeek} training days.
- ${SPLIT_RULES[prefs.split]}
- ${SCOPE_RULES[prefs.scope ?? "full"]}
- Each session fits about ${prefs.sessionMinutes} minutes: ${exerciseCount(prefs.sessionMinutes)} exercises.
- Each day starts with exactly one main compound exercise (role "main"), followed by accessories (role "accessory"). A second main lift is allowed only for 75+ minute sessions.
- Keep the same exercises in the same day slot across the 4 weeks and progress them with added sets, reps or load; week 4 may be a lighter consolidation week.
${goalRule}

Equipment pool (merge everything below into one pool; only use exercises possible with it):
${pool}
${strengthEnvs.length === 0 ? "- There is no strength equipment: build strength work from bodyweight and the running/combat setting (e.g. hill sprints, bag rounds as finishers)." : "- Running and combat settings, if present, contribute conditioning finishers only, not replacements for strength work."}

Alternatives:
- In week 1, every exercise gets 2 to 4 alternatives that hit the same muscles and movement pattern, are possible with the equipment pool, and respect the exclusions. Mix options from different environments in the pool when possible.
- In weeks 2-4 return an empty alternatives array (the app reuses the week 1 lists).

Variety (anti-clone rule):
- Variation seed: ${variation.variationSeed}. Use it, together with the profile, to choose among equally good exercise options so two different plans never look like clones.
${variation.avoid.length ? "- At least 40% of the exercises must be different from this list of exercises used in the previous plan (keep the best main lifts if needed, but vary angles, implements and accessories)." : "- Choose a varied, non-generic exercise selection."}

Exclusions (never prescribe these, nor list them as alternatives): ${prefs.exclusions.length ? prefs.exclusions.join("; ") : "none"}.

Load adjustments:
${loadRules || "- No extra running or combat days."}
- "rules" lists 2 to 5 short Hebrew sentences describing the load adjustments, exclusions and structure decisions you actually applied (e.g. how legs are managed around run days). Do not mention the variety rule; the app adds it.

Text:
- Write ALL text fields (title, overview, progression, rules, theme, day name, focus, note) in natural modern Hebrew.
- Exercise names and alternatives format: short Hebrew name, then the standard English name in parentheses, e.g. "חתירה בחזה נשען (Chest-Supported Row)". Use the exact same name every time an exercise repeats.
- reps is a string like "8-10"; rest is a Hebrew string like "90 שניות" or "2 דקות".
- frequency_label like "PPL × 2".
${SAFETY_RULES}
Respond only with JSON matching the schema.`,
      }],
    },
    contents: [{
      role: "user",
      parts: [{
        text: `${profileLine(profile)}
Training environments: ${prefs.environments.join(", ")}.
Split: ${prefs.split}, ${prefs.daysPerWeek} days per week, ${prefs.sessionMinutes} minutes per session.
Training scope: ${prefs.scope ?? "full"} (${prefs.scope === "upper" ? "upper body only — no leg or glute exercises at all" : prefs.scope === "lower" ? "lower body only — no upper-body exercises at all" : "full body"}).
Priority muscle groups: ${prefs.focus.length ? prefs.focus.join(", ") : "balanced full-body development"}.
Extra weekly running days: ${prefs.runDays}. Extra weekly combat days: ${prefs.combatDays}.${variation.avoid.length ? `\nPrevious plan exercises (avoid list): ${variation.avoid.join("; ")}` : ""}`,
      }],
    }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: workoutSchema,
      maxOutputTokens: 16384,
      temperature: 0.8,
    },
  });
  if (!res.ok) return errorFor(res.status);
  let plan;
  try {
    plan = JSON.parse(extractText(await res.json()));
  } catch {
    return json({ error: "לא הצלחנו לקרוא את התוכנית. נסו שוב." }, 502);
  }
  if (!Array.isArray(plan?.weeks) || plan.weeks.length === 0) {
    return json({ error: "התוכנית התקבלה חלקית. נסו שוב." }, 502);
  }
  return json({ plan });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") return json({ error: "הבקשה אינה נתמכת." }, 405);

    if (!(await checkRateLimit(req))) {
      return json({ error: RATE_LIMIT_MESSAGE }, 429);
    }

    const body = await req.json().catch(() => null);
    const profile = validProfile(body?.profile);
    if (!profile) return json({ error: "יש להשלים קודם את הפרופיל." }, 400);

    const apiKey = await getApiKey();
    if (!apiKey) return json({ error: "המאמן עדיין לא הוגדר." }, 503);

    if (body.mode === "chat") {
      const messages = validMessages(body.messages);
      if (!messages) return json({ error: "ההודעה ריקה או ארוכה מדי." }, 400);
      return await handleChat(apiKey, profile, messages, validContext(body.context));
    }
    if (body.mode === "workout") {
      const prefs = validPrefs(body.prefs);
      if (!prefs) return json({ error: "העדפות האימון אינן תקינות." }, 400);
      const variation = validVariation(body);
      if (!variation) return json({ error: "העדפות האימון אינן תקינות." }, 400);
      return await handleWorkout(apiKey, profile, prefs, variation);
    }
    return json({ error: "בקשה לא מוכרת." }, 400);
  } catch (err) {
    console.error(err);
    return json({ error: "משהו השתבש. נסו שוב." }, 500);
  }
});
