import { z } from 'zod';
import type { ClassroomRoom, LessonStep, ShoppableItem } from '@/lib/types';
import { fetchYoutubeMetadata } from '@/lib/youtube';

const GEMINI_TIMEOUT_MS = 3000;
const DEFAULT_DURATION_SEC = 320;
const STEP_RANGES: ReadonlyArray<readonly [number, number]> = [
  [0, 60],
  [60, 145],
  [145, 230],
  [230, 320],
];

type DetectedCategory = 'Cooking' | 'Coding' | 'Camera Gear' | 'Fitness' | 'General';

interface TemplateBlueprint {
  category: DetectedCategory;
  steps: Array<{
    title: string;
    summary: string;
    quiz: {
      question: string;
      options: [string, string, string];
      correctIndex: number;
      explanation: string;
    };
  }>;
  items: Array<{
    name: string;
    brand: string;
    priceUsd: number;
    category: string;
    isSponsored: boolean;
    sponsorCpaUsd: number;
    offsetPct: number;
  }>;
}

const CATEGORY_PATTERNS: ReadonlyArray<{
  category: Exclude<DetectedCategory, 'General'>;
  pattern: RegExp;
}> = [
  {
    category: 'Cooking',
    pattern: /\b(cook|cooking|recipe|kitchen|wok|pan|bake|baking|knife|chef|stir[- ]?fry|coffee|espresso|roast|pasta|bread)\b/i,
  },
  {
    category: 'Coding',
    pattern: /\b(code|coding|dev|developer|react|next\.?js|typescript|javascript|python|programming|desk|keyboard|setup|api|terminal)\b/i,
  },
  {
    category: 'Camera Gear',
    pattern: /\b(camera|cinema|light|lighting|lens|film|video|shoot|studio|softbox|grading|audio|mic|microphone)\b/i,
  },
  {
    category: 'Fitness',
    pattern: /\b(workout|fitness|gym|kettlebell|mobility|stretch|run|running|strength|yoga|training|warmup)\b/i,
  },
];

const TEMPLATES: Record<DetectedCategory, TemplateBlueprint> = {
  Cooking: {
    category: 'Cooking',
    steps: [
      {
        title: 'Stage Ingredients & Heat',
        summary: 'Measure sauces, cut aromatics evenly, and preheat the cooking vessel before anything hits the pan.',
        quiz: {
          question: 'Why prepare every ingredient before turning the burner up?',
          options: [
            'High-heat cooking leaves no time to chop mid-cook',
            'Cold pans absorb flavor faster than hot pans',
            'Chopped herbs lose aroma unless soaked in ice water',
          ],
          correctIndex: 0,
          explanation: 'Full mise en place keeps timing calm and stops early ingredients from scorching.',
        },
      },
      {
        title: 'Build the Flavor Base',
        summary: 'Layer oil and aromatics briefly until fragrant while keeping constant motion around the base.',
        quiz: {
          question: 'What signals that aromatics are ready for the main ingredients?',
          options: [
            'Deep black smoke rising off the garlic',
            'Bright fragrance with lightly golden edges',
            'Complete silence in the pan',
          ],
          correctIndex: 1,
          explanation: 'Pulling forward right as aroma blooms avoids bitter burnt garlic notes.',
        },
      },
      {
        title: 'Sear for Texture',
        summary: 'Give proteins and vegetables room on the surface so moisture escapes and edges caramelize.',
        quiz: {
          question: 'What helps ingredients brown cleanly instead of steaming?',
          options: [
            'Stacking them tightly in the center',
            'Keeping a single even layer with brief pauses before tossing',
            'Covering the pan immediately with a heavy lid',
          ],
          correctIndex: 1,
          explanation: 'Dry direct contact with hot metal drives rapid Maillard browning.',
        },
      },
      {
        title: 'Season, Gloss & Plate',
        summary: 'Finish with acidity or sauce off peak flame, taste once, and serve while textures stay crisp.',
        quiz: {
          question: 'When should delicate finishing sauces or fresh herbs be added?',
          options: [
            'At the very start before preheating',
            'During the final seconds so flavors stay vibrant',
            'Only after refrigeration overnight',
          ],
          correctIndex: 1,
          explanation: 'Adding bright finishes last preserves crispness, color, and volatile aroma.',
        },
      },
    ],
    items: [
      {
        name: 'Pre-Seasoned Carbon Steel Skillet',
        brand: 'HearthForge',
        priceUsd: 54,
        category: 'Cookware',
        isSponsored: true,
        sponsorCpaUsd: 6.5,
        offsetPct: 0.4,
      },
      {
        name: 'End-Grain Prep Board',
        brand: 'Mori Woodwork',
        priceUsd: 38,
        category: 'Prep Tools',
        isSponsored: false,
        sponsorCpaUsd: 0,
        offsetPct: 0.35,
      },
      {
        name: 'Instant-Read Pocket Thermometer',
        brand: 'TempLine',
        priceUsd: 24,
        category: 'Utensils',
        isSponsored: false,
        sponsorCpaUsd: 0,
        offsetPct: 0.45,
      },
      {
        name: 'Cold-Pressed Finishing Oil',
        brand: 'Harbor Pantry',
        priceUsd: 18,
        category: 'Pantry',
        isSponsored: false,
        sponsorCpaUsd: 0,
        offsetPct: 0.4,
      },
    ],
  },
  Coding: {
    category: 'Coding',
    steps: [
      {
        title: 'Define the Workspace Layout',
        summary: 'Position display height, chair support, and reference windows so your posture stays relaxed.',
        quiz: {
          question: 'What is the easiest check for healthy monitor placement?',
          options: [
            'Top edge near eye level about an arm’s length away',
            'Looking down steeply at your lap all afternoon',
            'Pushing the screen flush against the ceiling shelf',
          ],
          correctIndex: 0,
          explanation: 'Eye-level alignment keeps focus effortless without straining your upper back.',
        },
      },
      {
        title: 'Dial In Input Flow',
        summary: 'Tune shortcuts, keyboard angle, and pointing precision to stay in flow across edits and terminals.',
        quiz: {
          question: 'Why keep wrists neutral while typing code?',
          options: [
            'It improves Wi-Fi latency',
            'It lowers tendon strain across long focused blocks',
            'It automatically formats TypeScript files',
          ],
          correctIndex: 1,
          explanation: 'Flat neutral wrists reduce repetitive stress during long build sessions.',
        },
      },
      {
        title: 'Balance Desk Illumination',
        summary: 'Eliminate monitor reflections with warm directed task lighting matched to ambient brightness.',
        quiz: {
          question: 'What desk lighting setup minimizes screen glare best?',
          options: [
            'Overhead bare bulb directly behind your chair',
            'An angled desk light aimed downward onto the work surface',
            'Working in total pitch darkness at maximum brightness',
          ],
          correctIndex: 1,
          explanation: 'Downward task light softens contrast without washing out dark editor themes.',
        },
      },
      {
        title: 'Tidy Power & Connectivity',
        summary: 'Consolidate charging and peripherals into a single hub so switching contexts stays frictionless.',
        quiz: {
          question: 'What is the main advantage of a single-cable desk dock?',
          options: [
            'Fast clean transitions between docked and mobile work',
            'Eliminating the need for version control',
            'Making monitors twice as thick',
          ],
          correctIndex: 0,
          explanation: 'Routing peripherals through one dock cuts cable clutter and setup friction.',
        },
      },
    ],
    items: [
      {
        name: 'Gas-Spring Monitor Mount',
        brand: 'BeamMount',
        priceUsd: 74,
        category: 'Ergonomics',
        isSponsored: false,
        sponsorCpaUsd: 0,
        offsetPct: 0.4,
      },
      {
        name: 'Compact Mechanical Dev Keyboard',
        brand: 'KeyLoop',
        priceUsd: 86,
        category: 'Input',
        isSponsored: true,
        sponsorCpaUsd: 8.5,
        offsetPct: 0.4,
      },
      {
        name: 'Glare-Free Task Light Bar',
        brand: 'LumenArc',
        priceUsd: 46,
        category: 'Lighting',
        isSponsored: false,
        sponsorCpaUsd: 0,
        offsetPct: 0.35,
      },
      {
        name: 'Braided 100W USB-C Hub Cable',
        brand: 'TidyGrid',
        priceUsd: 26,
        category: 'Accessories',
        isSponsored: false,
        sponsorCpaUsd: 0,
        offsetPct: 0.45,
      },
    ],
  },
  'Camera Gear': {
    category: 'Camera Gear',
    steps: [
      {
        title: 'Anchor the Key Light',
        summary: 'Establish one motivated main source off axis to define shape across your subject.',
        quiz: {
          question: 'Why start every scene with just one key light?',
          options: [
            'It lets you read shadow direction clearly before adding fill',
            'Cameras stop recording when two lights are powered',
            'Fill lights must always be brighter than the key',
          ],
          correctIndex: 0,
          explanation: 'Building one fixture at a time keeps contrast intentional instead of muddy.',
        },
      },
      {
        title: 'Soften & Wrap Highlights',
        summary: 'Match modifier size to subject distance for natural transitions along skin and edges.',
        quiz: {
          question: 'How do you soften harsh shadow lines quickly?',
          options: [
            'Switch to a larger diffuser positioned closer to the subject',
            'Remove the softbox completely',
            'Increase shutter speed sharply',
          ],
          correctIndex: 0,
          explanation: 'Bigger apparent light area wraps around features and eases shadow falloff.',
        },
      },
      {
        title: 'Trim Stray Bounce',
        summary: 'Flag excess spill off nearby walls and introduce negative fill for richer blacks.',
        quiz: {
          question: 'When is a matte black flag most useful?',
          options: [
            'When bright walls wash out shadow contrast',
            'When you want flatter front lighting',
            'When calibrating audio sync drift',
          ],
          correctIndex: 0,
          explanation: 'Absorbing ambient bounce lets you shape dramatic contrast even in small rooms.',
        },
      },
      {
        title: 'Separate with Backlight',
        summary: 'Introduce a restrained rim or practical accent to lift the subject off the background.',
        quiz: {
          question: 'What separates a dark jacket from a dark background best?',
          options: [
            'A subtle rim light skimming the shoulder edge',
            'Turning off every light in the room',
            'Zooming out until the frame is wide',
          ],
          correctIndex: 0,
          explanation: 'An edge accent creates crisp visual separation while keeping the mood intact.',
        },
      },
    ],
    items: [
      {
        name: 'Compact Bowens Softbox Dome',
        brand: 'CineSoft',
        priceUsd: 84,
        category: 'Modifiers',
        isSponsored: true,
        sponsorCpaUsd: 9.0,
        offsetPct: 0.4,
      },
      {
        name: 'Foldable Silk Diffusion Panel',
        brand: 'OpticBounce',
        priceUsd: 35,
        category: 'Diffusion',
        isSponsored: false,
        sponsorCpaUsd: 0,
        offsetPct: 0.45,
      },
      {
        name: 'Heavy-Duty Spring Clamp Kit',
        brand: 'StageGrip',
        priceUsd: 24,
        category: 'Grip',
        isSponsored: false,
        sponsorCpaUsd: 0,
        offsetPct: 0.35,
      },
      {
        name: 'Rechargeable Accent LED Tube',
        brand: 'PixelRail',
        priceUsd: 62,
        category: 'Lights',
        isSponsored: false,
        sponsorCpaUsd: 0,
        offsetPct: 0.4,
      },
    ],
  },
  Fitness: {
    category: 'Fitness',
    steps: [
      {
        title: 'Mobilize Key Joints',
        summary: 'Spend the opening minute priming hips, thoracic spine, and shoulders with controlled range.',
        quiz: {
          question: 'What is the main goal of an active warm-up?',
          options: [
            'Reach complete exhaustion before the first set',
            'Raise tissue temperature and groove target movement patterns',
            'Skip directly to maximum load without prep',
          ],
          correctIndex: 1,
          explanation: 'Focused prep improves movement control and lowers injury risk across working sets.',
        },
      },
      {
        title: 'Lock Bracing & Posture',
        summary: 'Set ribs over pelvis and breathe steadily before initiating any loaded hinge or press.',
        quiz: {
          question: 'Why brace your core prior to starting a lift?',
          options: [
            'It transfers force efficiently through a stable trunk',
            'It shortens the range of motion intentionally',
            'It removes the need for proper footwear',
          ],
          correctIndex: 0,
          explanation: 'Solid trunk stiffness protects the spine and keeps power moving into the target muscles.',
        },
      },
      {
        title: 'Control Tempo & Form',
        summary: 'Lower deliberately, pause cleanly at the bottom, and drive upward without losing alignment.',
        quiz: {
          question: 'What does a controlled eccentric lowering phase build?',
          options: [
            'Joint control and stronger tension through full range',
            'Unnecessary momentum from bouncing',
            'Shorter recovery breaks automatically',
          ],
          correctIndex: 0,
          explanation: 'Slowing the lowering portion sharpens technique and reinforces durable strength.',
        },
      },
      {
        title: 'Reset & Recover Cleanly',
        summary: 'Close with nasal breathing, light floor mobility, and hydration to bounce back faster.',
        quiz: {
          question: 'Which habit best supports post-session recovery?',
          options: [
            'Slow breathing, gentle stretching, and replenishing fluids',
            'Skipping water until the following morning',
            'Holding your breath while packing gear',
          ],
          correctIndex: 0,
          explanation: 'Down-regulating heart rate and rehydrating kicks off recovery right after training.',
        },
      },
    ],
    items: [
      {
        name: 'High-Density Mobility Mat',
        brand: 'FormFloor',
        priceUsd: 42,
        category: 'Recovery',
        isSponsored: false,
        sponsorCpaUsd: 0,
        offsetPct: 0.4,
      },
      {
        name: 'Loop Resistance Band Trio',
        brand: 'TempoFit',
        priceUsd: 19,
        category: 'Warm-Up',
        isSponsored: true,
        sponsorCpaUsd: 3.5,
        offsetPct: 0.35,
      },
      {
        name: 'Cast-Iron Training Kettlebell',
        brand: 'IronPeak',
        priceUsd: 68,
        category: 'Strength',
        isSponsored: false,
        sponsorCpaUsd: 0,
        offsetPct: 0.45,
      },
      {
        name: 'Insulated 32oz Training Bottle',
        brand: 'StrideLab',
        priceUsd: 28,
        category: 'Hydration',
        isSponsored: false,
        sponsorCpaUsd: 0,
        offsetPct: 0.4,
      },
    ],
  },
  General: {
    category: 'General',
    steps: [
      {
        title: 'Set Up the Fundamentals',
        summary: 'Gather the core tools and confirm your workspace layout before diving into the main technique.',
        quiz: {
          question: 'What saves the most time when following a hands-on tutorial?',
          options: [
            'Staging your core tools before pressing play',
            'Skipping ahead straight to the final result',
            'Improvising missing supplies mid-step',
          ],
          correctIndex: 0,
          explanation: 'Having essentials within reach keeps your attention on mastering each technique.',
        },
      },
      {
        title: 'Walk Through the Core Technique',
        summary: 'Break the primary motion into deliberate repeatable cues and check your starting alignment.',
        quiz: {
          question: 'Why practice the main step slowly on your first pass?',
          options: [
            'Slow reps make errors easy to spot and fix immediately',
            'Speed always improves accuracy on day one',
            'Skipping checkpoints ensures consistency',
          ],
          correctIndex: 0,
          explanation: 'Deliberate repetition locks in clean mechanics before you scale up speed.',
        },
      },
      {
        title: 'Refine Details & Avoid Traps',
        summary: 'Tune timing, spacing, and pressure so the output looks consistent from start to finish.',
        quiz: {
          question: 'What keeps results consistent across multiple attempts?',
          options: [
            'Checking one clear reference cue each round',
            'Changing three variables at once every try',
            'Ignoring small alignment drift',
          ],
          correctIndex: 0,
          explanation: 'Isolating one adjustment at a time makes improvements predictable and repeatable.',
        },
      },
      {
        title: 'Finish & Share Your Build',
        summary: 'Run a quick final review, tidy your setup, and compare your completed piece with the lesson goal.',
        quiz: {
          question: 'What is the best final habit before wrapping a lesson?',
          options: [
            'Compare the finished result against your initial checkpoint',
            'Delete your notes immediately',
            'Leave tools scattered for next time',
          ],
          correctIndex: 0,
          explanation: 'A quick review turns one tutorial run into reusable skill memory.',
        },
      },
    ],
    items: [
      {
        name: 'Starter Creator Workbench Mat',
        brand: 'CraftGrid',
        priceUsd: 34,
        category: 'Workspace',
        isSponsored: false,
        sponsorCpaUsd: 0,
        offsetPct: 0.4,
      },
      {
        name: 'Precision Utility Tool Roll',
        brand: 'FieldKit',
        priceUsd: 48,
        category: 'Essentials',
        isSponsored: true,
        sponsorCpaUsd: 5.5,
        offsetPct: 0.4,
      },
      {
        name: 'Compact Clip-On Fill Light',
        brand: 'LumenArc',
        priceUsd: 26,
        category: 'Accessories',
        isSponsored: false,
        sponsorCpaUsd: 0,
        offsetPct: 0.35,
      },
      {
        name: 'Heavyweight Field Notes Pad',
        brand: 'MonoPress',
        priceUsd: 16,
        category: 'Stationery',
        isSponsored: false,
        sponsorCpaUsd: 0,
        offsetPct: 0.45,
      },
    ],
  },
};

const AiResponseSchema = z.object({
  category: z.string().trim().min(1).max(40).optional(),
  steps: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(80),
        startSec: z.number().int().min(0),
        endSec: z.number().int().positive(),
        summary: z.string().trim().min(8).max(260),
        quiz: z.object({
          question: z.string().trim().min(5).max(200),
          options: z.array(z.string().trim().min(1).max(140)).length(3),
          correctIndex: z.number().int().min(0).max(2),
          explanation: z.string().trim().min(5).max(260),
        }),
      }),
    )
    .length(4),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(80),
        brand: z.string().trim().min(1).max(60),
        priceUsd: z.number().positive().max(500),
        timestampSec: z.number().int().min(0),
        stepIndex: z.number().int().min(0).max(3),
        category: z.string().trim().min(1).max(40),
        isSponsored: z.boolean().optional(),
        sponsorCpaUsd: z.number().min(0).max(100).optional(),
      }),
    )
    .length(4),
});

function slugify(value: string): string {
  const normalized = value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/g, '');
  return normalized.length > 0 ? normalized : 'lesson';
}

function detectCategory(title: string): DetectedCategory {
  for (const entry of CATEGORY_PATTERNS) {
    if (entry.pattern.test(title)) {
      return entry.category;
    }
  }
  return 'General';
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function buildFallbackData(
  category: DetectedCategory,
  prefix: string,
): { steps: LessonStep[]; items: ShoppableItem[]; category: string; durationSec: number } {
  const blueprint = TEMPLATES[category];
  const steps: LessonStep[] = blueprint.steps.map((step, index) => {
    const [startSec, endSec] = STEP_RANGES[index];
    return {
      id: `${prefix}-step-${index + 1}`,
      title: step.title,
      startSec,
      endSec,
      summary: step.summary,
      quiz: {
        question: step.quiz.question,
        options: [...step.quiz.options],
        correctIndex: step.quiz.correctIndex,
        explanation: step.quiz.explanation,
      },
    };
  });

  const items: ShoppableItem[] = blueprint.items.map((item, index) => {
    const step = steps[index];
    const timestampSec = Math.round(step.startSec + (step.endSec - step.startSec) * item.offsetPct);
    return {
      id: `${prefix}-item-${index + 1}`,
      name: item.name,
      brand: item.brand,
      priceUsd: item.priceUsd,
      timestampSec,
      stepId: step.id,
      affiliateUrl: `https://tubeshelf.example/shop/${slugify(item.brand)}-${slugify(item.name)}`,
      category: item.category,
      isSponsored: item.isSponsored,
      sponsorCpaUsd: item.sponsorCpaUsd,
      clicks: 0,
      purchases: 0,
    };
  });

  return {
    steps,
    items,
    category: blueprint.category,
    durationSec: DEFAULT_DURATION_SEC,
  };
}

async function tryGeminiExtraction(
  title: string,
  authorName: string,
  fallbackCategory: DetectedCategory,
  prefix: string,
): Promise<{ steps: LessonStep[]; items: ShoppableItem[]; category: string; durationSec: number } | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }

  const prompt = [
    `Create a structured shoppable lesson plan for the YouTube tutorial titled "${title}" by "${authorName}".`,
    'Return strict JSON with keys: category (string), steps (array of exactly 4 objects), items (array of exactly 4 objects).',
    'Use timestamp ranges [0,60], [60,145], [145,230], [230,320] for the 4 steps.',
    'Each step has: title, startSec, endSec, summary, quiz { question, options (exactly 3 strings), correctIndex (0-2), explanation }.',
    'Each item has: name, brand, priceUsd (14-89), timestampSec (within its step range), stepIndex (0-3), category, isSponsored (boolean), sponsorCpaUsd (number).',
    'Include at least one item with isSponsored=true.',
  ].join(' ');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    });

    if (!response.ok) {
      return null;
    }

    const payload: unknown = await response.json();
    if (!payload || typeof payload !== 'object') {
      return null;
    }

    const candidates = (payload as { candidates?: unknown }).candidates;
    if (!Array.isArray(candidates) || candidates.length === 0) {
      return null;
    }

    const text = (
      candidates[0] as { content?: { parts?: Array<{ text?: unknown }> } }
    )?.content?.parts?.[0]?.text;
    if (typeof text !== 'string' || text.trim().length === 0) {
      return null;
    }

    const rawJson: unknown = JSON.parse(text);
    const parsed = AiResponseSchema.safeParse(rawJson);
    if (!parsed.success) {
      return null;
    }

    const validSteps = parsed.data.steps.every((step) => step.endSec > step.startSec);
    if (!validSteps) {
      return null;
    }

    const steps: LessonStep[] = parsed.data.steps.map((step, index) => ({
      id: `${prefix}-step-${index + 1}`,
      title: step.title,
      startSec: step.startSec,
      endSec: step.endSec,
      summary: step.summary,
      quiz: {
        question: step.quiz.question,
        options: step.quiz.options,
        correctIndex: step.quiz.correctIndex,
        explanation: step.quiz.explanation,
      },
    }));

    const items: ShoppableItem[] = parsed.data.items.map((item, index) => {
      const targetStep = steps[item.stepIndex];
      const isSponsored = Boolean(item.isSponsored);
      return {
        id: `${prefix}-item-${index + 1}`,
        name: item.name,
        brand: item.brand,
        priceUsd: round2(item.priceUsd),
        timestampSec: clamp(item.timestampSec, targetStep.startSec, targetStep.endSec),
        stepId: targetStep.id,
        affiliateUrl: `https://tubeshelf.example/shop/${slugify(item.brand)}-${slugify(item.name)}`,
        category: item.category,
        isSponsored,
        sponsorCpaUsd: isSponsored ? round2(item.sponsorCpaUsd ?? 5) : 0,
        clicks: 0,
        purchases: 0,
      };
    });

    const durationSec = Math.max(DEFAULT_DURATION_SEC, ...steps.map((step) => step.endSec));
    return {
      steps,
      items,
      category: parsed.data.category ?? fallbackCategory,
      durationSec,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateClassroomFromVideo(
  youtubeId: string,
  youtubeUrl: string,
): Promise<ClassroomRoom> {
  const metadata = await fetchYoutubeMetadata(youtubeId);
  const shortId = youtubeId.slice(0, 4).toLowerCase();
  const slug = `${slugify(metadata.title)}-${shortId}`;
  const prefix = `gen-${shortId}`;
  const detectedCategory = detectCategory(metadata.title);

  const generated =
    (await tryGeminiExtraction(metadata.title, metadata.authorName, detectedCategory, prefix)) ??
    buildFallbackData(detectedCategory, prefix);

  return {
    id: `room-${youtubeId}`,
    slug,
    youtubeId,
    youtubeUrl,
    title: metadata.title,
    creatorName: metadata.authorName,
    category: generated.category,
    thumbnailUrl: metadata.thumbnailUrl,
    durationSec: generated.durationSec,
    steps: generated.steps,
    items: generated.items,
    earningsUsd: 0,
    totalOrders: 0,
    activeLearners: 1,
    createdAt: new Date().toISOString(),
  };
}
