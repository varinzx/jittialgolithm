const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/ai-command") {
      if (request.method === "OPTIONS") return new Response(null, { headers: JSON_HEADERS });
      return handleAiCommand(request, env);
    }

    return env.ASSETS.fetch(request);
  }
};

async function handleAiCommand(request, env) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  if (!env.GEMINI_API_KEY) {
    return json({ error: "GEMINI_API_KEY is not configured" }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const prompt = String(body.prompt || "").trim();
  if (!prompt) return json({ error: "Missing prompt" }, 400);

  const model = env.GEMINI_MODEL || "gemini-3.1-flash-lite";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.GEMINI_API_KEY}`;
  const systemPrompt = [
    "You are an architectural planning assistant for a Thai plan-to-3D web app.",
    "Return only valid compact JSON.",
    "Interpret the user's Thai command into building design metadata.",
    "Do not claim engineering accuracy, legal compliance, or permits.",
    "Keep Thai text concise and understandable for construction/project owners.",
    "The JSON must contain: aiEnabled, buildingType, floors, wantsPool, title, summary, steps, workflow."
  ].join(" ");

  const geminiPayload = {
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `${systemPrompt}\n\nUser command:\n${prompt}\n\nDetected plan JSON:\n${JSON.stringify(body.plan || null)}`
          }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.35,
      response_mime_type: "application/json"
    }
  };

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(geminiPayload)
  });

  if (!response.ok) {
    const message = await response.text();
    return json({ error: message.slice(0, 500) }, response.status);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("") || "{}";
  const parsed = parseAiJson(text, prompt);
  return json(parsed);
}

function parseAiJson(text, prompt) {
  try {
    const cleaned = String(text).replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(cleaned);
    return normalizeAiPlan(parsed);
  } catch {
    return makeFallbackAiPlan(prompt);
  }
}

function normalizeAiPlan(value) {
  const buildingType = ["villa", "hotel", "mixed-use"].includes(value.buildingType)
    ? value.buildingType
    : "mixed-use";
  const floors = clamp(Number(value.floors || 1), 1, 6);
  const steps = Array.isArray(value.steps) ? value.steps.slice(0, 8).map(String) : [];
  const workflow = Array.isArray(value.workflow) ? value.workflow.slice(0, 8).map(String) : [];

  return {
    aiEnabled: true,
    buildingType,
    floors,
    wantsPool: Boolean(value.wantsPool),
    title: String(value.title || "AI จัดแบบอาคาร"),
    summary: String(value.summary || "ระบบตีความคำสั่งและอัปเดตโมเดล 3D แล้ว"),
    steps: steps.length ? steps : ["อ่านคำสั่ง", "กำหนดรูปแบบอาคาร", "สร้างโมเดล 3D"],
    workflow: workflow.length ? workflow : ["parse command", "create layout", "render 3D"]
  };
}

function makeFallbackAiPlan(prompt) {
  const buildingType = /บ้าน|villa|พูล|pool/i.test(prompt)
    ? "villa"
    : /โรงแรม|hotel|รีสอร์ท|resort/i.test(prompt)
      ? "hotel"
      : "mixed-use";
  const floors = clamp(Number((prompt.match(/([0-9]+)\s*(ชั้น|floor)/i) || [])[1] || 1), 1, 6);
  const wantsPool = /สระ|pool/i.test(prompt);

  return {
    aiEnabled: false,
    buildingType,
    floors,
    wantsPool,
    title: `AI fallback: ${buildingType}`,
    summary: `ตีความคำสั่งเป็น ${buildingType} ${floors} ชั้น${wantsPool ? " พร้อมสระ" : ""}`,
    steps: [
      `อ่านคำสั่ง: ${prompt.slice(0, 90)}`,
      `กำหนดประเภทอาคารเป็น ${buildingType}`,
      `กำหนดจำนวนชั้น ${floors}`,
      wantsPool ? "เพิ่มโซนสระ" : "เพิ่มโซนทางเดิน/พื้นที่ใช้งาน",
      "อัปเดตโมเดล 3D"
    ],
    workflow: [
      "parse user command",
      `buildingType = ${buildingType}`,
      `floors = ${floors}`,
      wantsPool ? "add pool zone" : "add circulation zone",
      "render plan-to-building 3D"
    ]
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: JSON_HEADERS
  });
}
