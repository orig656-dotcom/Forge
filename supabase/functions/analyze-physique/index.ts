import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const MAX_IMAGE_BASE64_LENGTH = 2_000_000;
const ALLOWED_MEDIA = ["image/jpeg", "image/png", "image/webp"];
const POSES = ["front", "side", "back"] as const;
const EXPERIENCE = ["beginner", "intermediate", "advanced"];

// AI quota protection: analyze-physique is capped at 10 calls per IP per hour.
// The guard is best-effort and FAILS OPEN: if the `rate_limits` table does not
// exist yet (migration not applied) or any counter query fails, the error is
// logged and the call is allowed, so the guard can never break the function.
const RATE_LIMIT = 10;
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
    const key = `analyze-physique:${clientIp(req)}`;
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

type Photo = { pose: string; mediaType: string; data: string };
type Profile = { age: number; heightCm: number; weightKg: number; experience: string; goal: string; sex?: string };
type Previous = { date: string; photos: Photo[] };
type Box = { x: number; y: number; w: number; h: number };

const POSE_HE: Record<string, string> = { front: "חזית", side: "צד", back: "גב" };
const MARK_KINDS = ["focus", "improved", "recheck"];
const ALIGN_PARTS = ["shoulders", "hips", "knees"];
const MAX_MARKS_PER_POSE = 5;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function validatePhotos(photos: unknown, label = ""): Photo[] | string {
  if (!Array.isArray(photos) || photos.length !== 3) return `נדרשות בדיוק שלוש תמונות${label}.`;
  for (const pose of POSES) {
    const p = photos.find((x) => x?.pose === pose) as Photo | undefined;
    if (!p) return `חסרה תמונת ${POSE_HE[pose]}${label}.`;
    if (!ALLOWED_MEDIA.includes(p.mediaType)) return `פורמט תמונה לא נתמך${label}.`;
    if (typeof p.data !== "string" || p.data.length === 0 || p.data.length > MAX_IMAGE_BASE64_LENGTH) {
      return `אחת התמונות${label} גדולה מדי.`;
    }
    if (!/^[A-Za-z0-9+/=]+$/.test(p.data)) return `נתוני התמונה${label} פגומים.`;
  }
  return POSES.map((pose) => photos.find((x) => x.pose === pose) as Photo);
}

function validate(body: unknown): { profile: Profile; photos: Photo[]; previous: Previous | null } | string {
  if (!body || typeof body !== "object") return "בקשה לא תקינה.";
  const { profile, photos, previous } = body as { profile?: Profile; photos?: Photo[]; previous?: Previous | null };
  if (!profile || typeof profile !== "object") return "חסר פרופיל.";
  const { age, heightCm, weightKg, experience } = profile;
  if (typeof age !== "number" || age < 18 || age > 90) return "הגיל צריך להיות בין 18 ל-90.";
  if (typeof heightCm !== "number" || heightCm < 120 || heightCm > 230) return "הגובה מחוץ לטווח המקובל.";
  if (typeof weightKg !== "number" || weightKg < 35 || weightKg > 250) return "המשקל מחוץ לטווח המקובל.";
  if (!EXPERIENCE.includes(experience)) return "רמת הניסיון אינה תקינה.";
  const current = validatePhotos(photos);
  if (typeof current === "string") return current;

  let prev: Previous | null = null;
  if (previous != null) {
    if (typeof previous !== "object" || typeof previous.date !== "string" || isNaN(new Date(previous.date).getTime())) {
      return "נתוני הצ'ק-אין הקודם אינם תקינים.";
    }
    const prevPhotos = validatePhotos(previous.photos, " מהצ'ק-אין הקודם");
    if (typeof prevPhotos === "string") return prevPhotos;
    prev = { date: new Date(previous.date).toISOString().slice(0, 10), photos: prevPhotos };
  }

  return {
    profile: {
      age,
      heightCm,
      weightKg,
      experience,
      goal: profile.goal === "weight_loss" ? "weight_loss" : "muscle_gain",
      sex: profile.sex === "male" || profile.sex === "female" ? profile.sex : undefined,
    },
    photos: current,
    previous: prev,
  };
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

function toBox(raw: unknown): Box | null {
  if (!Array.isArray(raw) || raw.length !== 4 || !raw.every(isNum)) return null;
  const [y1, x1, y2, x2] = raw.map((n) => clamp01(n / 1000));
  const x = Math.min(x1, x2);
  const y = Math.min(y1, y2);
  const w = Math.abs(x2 - x1);
  const h = Math.abs(y2 - y1);
  if (w < 0.01 || h < 0.01 || w > 0.4 || h > 0.4) return null;
  return { x, y, w, h };
}

function toPoint(raw: unknown): { x: number; y: number } | null {
  const p = raw as { x?: unknown; y?: unknown } | null;
  if (!p || !isNum(p.x) || !isNum(p.y)) return null;
  return { x: clamp01(p.x / 1000), y: clamp01(p.y / 1000) };
}

function normalizeAnnotations(raw: unknown, hasPrevious: boolean) {
  if (!Array.isArray(raw)) return [];
  const out: { pose: string; marks: unknown[]; alignment: unknown[] }[] = [];
  for (const pose of POSES) {
    const entry = raw.find((a) => a?.pose === pose);
    if (!entry) continue;
    const marks = (Array.isArray(entry.marks) ? entry.marks : [])
      .filter((m: { kind?: string; label?: unknown }) =>
        MARK_KINDS.includes(m?.kind ?? "") && typeof m.label === "string" && m.label.trim() &&
        (hasPrevious || m.kind !== "improved"))
      .map((m: { kind: string; label: string; box_2d?: unknown }) => {
        const box = toBox(m.box_2d);
        return box ? { kind: m.kind, label: m.label.trim().slice(0, 40), box } : null;
      })
      .filter(Boolean)
      .slice(0, MAX_MARKS_PER_POSE);
    const seen = new Set<string>();
    const alignment = (Array.isArray(entry.alignment) ? entry.alignment : [])
      .map((l: { part?: string; a?: unknown; b?: unknown }) => {
        if (!ALIGN_PARTS.includes(l?.part ?? "") || seen.has(l.part!)) return null;
        const a = toPoint(l.a);
        const b = toPoint(l.b);
        if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) < 0.03) return null;
        seen.add(l.part!);
        return { part: l.part, a, b };
      })
      .filter(Boolean);
    if (marks.length || alignment.length) out.push({ pose, marks, alignment });
  }
  return out;
}

const stringList = (v: unknown, max = 5) =>
  Array.isArray(v) ? v.filter((s) => typeof s === "string" && s.trim()).slice(0, max) : [];

const SYSTEM_PROMPT = `You are a direct, honest strength coach reviewing physique check-in photos to help someone reach their goal (building muscle, or losing weight while keeping muscle and strength). Your job is to tell the truth about what you see — even when it stings a little. No flattery, no softening, no generic praise.

Rules you must always follow:
- Be direct and specific. Say plainly which muscles are underdeveloped or weak and which are genuinely strong. Do not inflate strengths and do not soften weaknesses — if a muscle group is clearly behind, say so in plain words (e.g. "חלש", "מפגר", "לא מפותח").
- Every claim must be grounded in what is actually visible in the photos. Do not invent progress or praise the photos do not support. If nothing stands out as a strength, say so instead of inventing one — strengths may be 0-4 items when genuinely deserved, never filler. Lagging groups: 2 to 4, ranked by priority (1 = highest), and name the real gap in each.
- NEVER name a muscle group as lagging, weak, or a gap if it is not visible in the photos. If a major group (for example legs) is not visible in any photo, say so plainly in photo_note ("לא ניתן להעריך רגליים — הן לא נראות בתמונות") and do NOT include it in lagging groups, strengths, or the summary. An invisible muscle is "not assessable", never "weak". If the three photos show different people, or clearly different lighting or condition, say so plainly in photo_note.
- When a muscle group is genuinely well developed, highlight it emphatically and precisely — this is as important as naming weaknesses. Give one strength entry per muscle, each with its own specific note that states the exact visible evidence: size, definition, separation between heads, symmetry, and proportion relative to the rest of the body. Never give generic praise ("great job", "looking good") — praise must name the muscle and the visible evidence. If the physique as a whole is strong, say so plainly in the summary too — do not bury real strengths under the lagging list. Deserved praise is part of honesty; withholding it is just as dishonest as inventing it.
- Give a realistic overall assessment in the summary: the single most important honest observation first, then what to do about it. No "great job" filler, no empty encouragement.
- You may give a realistic body-fat range estimate (e.g. "18–22%") as a neutral fact when it is visible. Never use insulting words about the person's body, never comment on attractiveness, and never make medical, injury, or health diagnoses.
- Focus only on visible muscle development and proportion relative to the person's training experience.
- Be realistic about what photos can show; if lighting or angle limits the read, say so plainly in photo_note.
- Set valid_photos to false ONLY if no human body is visible at all. If an angle is missing, repeated, or imperfect, still give your best analysis and mention it gently in photo_note.
- Rank lagging muscle groups by priority (1 = highest). Give 2 to 4 lagging groups and 0 to 4 strengths — only strengths the photos genuinely support.
- Suggest practical exercises appropriate for the stated experience level.
- Write ALL text fields in natural, modern, gender-neutral Hebrew. Muscle group names in Hebrew (e.g. "כתפיים אחוריות"). Exercise names: Hebrew name followed by the English name in parentheses.
- For a weight-loss goal, emphasize keeping muscle and strength; never praise or criticize thinness or size.

Visual annotations (annotations field):
- Marks go ONLY on the CURRENT photos, never on PREVIOUS ones. For each current pose give 2-4 marks (max 5).
- box_2d is [ymin, xmin, ymax, xmax] on a 0-1000 scale relative to that current image. Place each box tightly and precisely on the actual body region it refers to.
- ACCURACY IS CRITICAL — a wrongly placed box is worse than no box at all. Before emitting each mark, look at the photo again and check: is the named muscle really inside this box? The box must tightly enclose ONLY that muscle or body region — never a neighbouring muscle, never empty background, never most of the torso. Keep boxes small and specific: a shoulder mark covers the shoulder only, a chest mark covers the chest only, a quadriceps mark covers the thigh only. If you cannot place a box confidently on the exact muscle, OMIT that mark entirely rather than guessing.
- SIZE LIMIT — each box must cover ONE specific muscle only, never a whole region like "upper back" or "chest". No side of a box may exceed 350 (35% of the image width or height). A box that spans most of the torso, both sides of the body, or more than one muscle group is wrong — omit it. The label must name the specific muscle inside the box (e.g. "רחב גבי שמאל", "כתף אחורית ימין"), never a vague region.
- Each mark's label must name the muscle that is actually visible inside its box. Never label a box with a muscle that sits somewhere else in the photo.
- For the side view, mark ONLY muscles visible from the side (e.g. quadriceps, glutes, lats edge, chest side). For the back view, mark ONLY muscles visible from the back (e.g. lats, rear delts, calves). Never mark a front-only muscle on a side or back photo, and never mark a back-only muscle on a front photo.
- kind "focus": an area to build or strengthen (e.g. mid back, lower chest, triceps, posture or asymmetry).
- kind "improved": an area showing visible improvement versus the PREVIOUS photo. Use it ONLY when previous photos were provided.
- kind "recheck": an area where lighting, angle, pump, or fluid retention might mislead. Not a final judgement. Use this honestly.
- label: short Hebrew, 2-4 words.
- alignment: for front and back poses, when the body is clearly visible, give lines for shoulders, hips and knees: points a and b (left and right landmarks) as {x, y} on a 0-1000 scale. Omit lines you cannot place confidently. Use alignment_note for one direct Hebrew sentence about posture or symmetry (no medical claims).

focus_point: the single most important thing to work on now: title (short), why (one sentence), action (one concrete practical step).

comparison (only when PREVIOUS photos were provided, otherwise leave the arrays empty): changed = what really changed; context_effects = differences likely caused by lighting, angle, pump, or fluids; unchanged = what stayed about the same. Be honest and direct. 1-4 short Hebrew items each.
Respond only with JSON matching the provided schema.`;

const MODELS = ["gemini-3.5-flash-lite", "gemini-3-flash-preview", "gemini-flash-latest"];

async function getApiKey(): Promise<string | null> {
  const fromEnv = Deno.env.get("GEMINI_API_KEY");
  if (fromEnv) return fromEnv;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await admin.from("app_secrets").select("value").eq("name", "GEMINI_API_KEY").maybeSingle();
  if (error) console.error("Secret lookup failed", error.message);
  return data?.value ?? null;
}

const responseSchema = {
  type: "OBJECT",
  properties: {
    valid_photos: { type: "BOOLEAN" },
    summary: { type: "STRING", description: "2-3 direct, honest sentences: the single most important observation first, then what to do about it. No filler praise." },
    photo_note: { type: "STRING", description: "Optional gentle note about photo quality. Empty if fine." },
    strengths: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { muscle_group: { type: "STRING" }, note: { type: "STRING", description: "Precise, emphatic praise for this one muscle: the exact visible evidence — size, definition, separation, symmetry, proportion." } },
        required: ["muscle_group", "note"],
      },
    },
    lagging: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          priority: { type: "INTEGER" },
          muscle_group: { type: "STRING" },
          reason: { type: "STRING", description: "Direct and specific: what is actually underdeveloped and why it matters." },
          exercises: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["priority", "muscle_group", "reason", "exercises"],
      },
    },
    training_focus: {
      type: "OBJECT",
      properties: { headline: { type: "STRING" }, points: { type: "ARRAY", items: { type: "STRING" } } },
      required: ["headline", "points"],
    },
    annotations: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          pose: { type: "STRING", enum: ["front", "side", "back"] },
          marks: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                kind: { type: "STRING", enum: ["focus", "improved", "recheck"] },
                label: { type: "STRING", description: "Short Hebrew, 2-4 words." },
                box_2d: {
                  type: "ARRAY",
                  items: { type: "INTEGER" },
                  description: "[ymin, xmin, ymax, xmax] on a 0-1000 scale of the current image.",
                },
              },
              required: ["kind", "label", "box_2d"],
            },
          },
          alignment: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                part: { type: "STRING", enum: ["shoulders", "hips", "knees"] },
                a: { type: "OBJECT", properties: { x: { type: "INTEGER" }, y: { type: "INTEGER" } }, required: ["x", "y"] },
                b: { type: "OBJECT", properties: { x: { type: "INTEGER" }, y: { type: "INTEGER" } }, required: ["x", "y"] },
              },
              required: ["part", "a", "b"],
            },
          },
        },
        required: ["pose", "marks"],
      },
    },
    alignment_note: { type: "STRING" },
    comparison: {
      type: "OBJECT",
      properties: {
        changed: { type: "ARRAY", items: { type: "STRING" } },
        context_effects: { type: "ARRAY", items: { type: "STRING" } },
        unchanged: { type: "ARRAY", items: { type: "STRING" } },
      },
    },
    focus_point: {
      type: "OBJECT",
      properties: { title: { type: "STRING" }, why: { type: "STRING" }, action: { type: "STRING" } },
      required: ["title", "why", "action"],
    },
  },
  required: ["valid_photos", "summary", "strengths", "lagging", "training_focus", "annotations", "focus_point"],
};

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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") return json({ error: "הבקשה אינה נתמכת." }, 405);

    if (!(await checkRateLimit(req))) {
      return json({ error: RATE_LIMIT_MESSAGE }, 429);
    }

    const apiKey = await getApiKey();
    if (!apiKey) return json({ error: "שירות הניתוח עדיין לא הוגדר." }, 503);

    const parsed = validate(await req.json().catch(() => null));
    if (typeof parsed === "string") return json({ error: parsed }, 400);
    const { profile, photos, previous } = parsed;

    const goalText = profile.goal === "weight_loss"
      ? "weight loss while keeping muscle and strength"
      : "muscle gain";
    const parts = [
      ...(previous
        ? [
          { text: `PREVIOUS check-in photos from ${previous.date} (for comparison only, do NOT annotate these):` },
          ...previous.photos.flatMap((p) => [
            { text: `PREVIOUS ${p.pose.toUpperCase()} view (${previous.date}):` },
            { inline_data: { mime_type: p.mediaType, data: p.data } },
          ]),
        ]
        : []),
      { text: "CURRENT check-in photos (annotate these):" },
      ...photos.flatMap((p) => [
        { text: `CURRENT ${p.pose.toUpperCase()} view:` },
        { inline_data: { mime_type: p.mediaType, data: p.data } },
      ]),
      {
        text: `Profile: age ${profile.age}, ${profile.sex ? `sex: ${profile.sex}, ` : ""}height ${profile.heightCm} cm, weight ${profile.weightKg} kg, training experience: ${profile.experience}, goal: ${goalText}. Please analyze the CURRENT front, side, and back photos. ${
          previous
            ? `Compare them with the PREVIOUS photos from ${previous.date} and fill in comparison. "improved" marks are allowed.`
            : `No previous photos were provided: do not use "improved" marks and leave comparison arrays empty.`
        }`,
      },
    ];

    const res = await callGemini(apiKey, {
      system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema,
        maxOutputTokens: 8192,
        temperature: 0.6,
      },
    });

    if (!res.ok) {
      if (res.status === 400 || res.status === 403) {
        return json({ error: "מפתח שירות הניתוח נדחה." }, 502);
      }
      if (res.status === 429) {
        return json({ error: "מכסת הניתוחים החינמית להיום נגמרה. נסו שוב מאוחר יותר." }, 429);
      }
      return json({ error: "שירות הניתוח עמוס כרגע. נסו שוב בעוד רגע." }, 502);
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts
      ?.filter((p: { thought?: boolean }) => !p.thought)
      .map((p: { text?: string }) => p.text ?? "")
      .join("");
    let analysis;
    try {
      analysis = JSON.parse(text);
    } catch {
      return json({ error: "לא הצלחנו לקרוא את הניתוח. נסו שוב." }, 502);
    }

    if (analysis.valid_photos === false) {
      return json({ error: "לא הצלחנו לזהות אדם בתמונות. צלמו שוב לפי הקווים המנחים." }, 422);
    }
    if (Array.isArray(analysis.lagging)) {
      analysis.lagging.sort((a: { priority: number }, b: { priority: number }) => a.priority - b.priority);
    }

    analysis.annotations = normalizeAnnotations(analysis.annotations, !!previous);
    analysis.comparison = previous && analysis.comparison
      ? {
        changed: stringList(analysis.comparison.changed),
        context_effects: stringList(analysis.comparison.context_effects),
        unchanged: stringList(analysis.comparison.unchanged),
      }
      : undefined;
    const fp = analysis.focus_point;
    if (!fp || typeof fp.title !== "string" || !fp.title.trim()) delete analysis.focus_point;
    if (typeof analysis.alignment_note !== "string" || !analysis.alignment_note.trim()) delete analysis.alignment_note;
    delete analysis.valid_photos;

    return json({ analysis });
  } catch (err) {
    console.error(err);
    return json({ error: "משהו השתבש. נסו שוב." }, 500);
  }
});
// Redeploy: point frontend at the new Supabase project (olrowtdmyegickrvmfac).
