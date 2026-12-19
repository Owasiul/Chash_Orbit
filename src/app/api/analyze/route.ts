import { generateText, Output } from "ai";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getNvidiaModel, NVIDIA_VISION_MODEL } from "@/lib/nvidia";
import { createRateLimiter, clientIp, tooManyRequests } from "@/lib/rate-limit";

const visionLimiter = createRateLimiter({ limit: 5, windowMs: 60 * 1000 });

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // decoded image size
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"] as const;

const requestSchema = z.object({
  // base64 inflates by 4/3; allow a little headroom for the data-URI prefix.
  imageBase64: z.string().min(1, "Image is required").max(Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 100, "Image is too large (max 8 MB)"),
  mimeType: z.string().optional(),
  cropHint: z.string().max(100).optional(),
  notes: z.string().max(1000).optional(),
  locale: z.enum(["en", "bn-BD"]).optional(),
});

const responseSchema = z.object({
  cropName: z.string().describe("Name of the crop"),
  isHealthy: z.boolean().describe("Whether the crop is healthy"),
  diseaseIdentified: z.string().describe("Name of the disease or 'None'"),
  confidencePercentage: z.number().min(0).max(100).describe("Confidence score between 0 and 100"),
  severityLevel: z.enum(["LOW", "MODERATE", "CRITICAL", "NONE"]),
  symptoms: z.array(z.string()).describe("Observed physical symptoms on leaves, stems, or fruits"),
  organicRemedy: z.string().describe("Eco-friendly / organic solutions"),
  chemicalTreatment: z.string().optional().describe("Recommended pesticides/fungicides if severe"),
  preventativeTips: z.array(z.string()),
});

export async function POST(req: Request) {
  try {
    if (!visionLimiter.check(clientIp(req))) return tooManyRequests();

    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }
    const { imageBase64, mimeType, cropHint, notes, locale } = parsed.data;

    const dataUriMatch = imageBase64.match(/^data:([^;]+);base64,/i);
    const imageData = imageBase64.replace(/^data:[^;]+;base64,/i, "");
    const mediaType = (mimeType || dataUriMatch?.[1] || "image/jpeg").toLowerCase();
    if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(mediaType)) {
      return NextResponse.json({ error: "Unsupported image type. Use JPEG, PNG, WebP or HEIC." }, { status: 400 });
    }
    const prompt = `Analyze this crop image.
Context:
- Crop hint: ${cropHint || "Unknown"}
- Farmer's notes: ${notes || "None provided"}${
      locale === "bn-BD"
        ? "\nWrite every text field (disease name, symptoms, remedies, tips) in simple Bengali (বাংলা) that a farmer can understand. Keep the JSON keys and severityLevel values in English."
        : "\nUse simple words a farmer can understand."
    }`;

// Generate structured diagnosis using vision model.
    const { output: diagnosis } = await generateText({
      model: getNvidiaModel(NVIDIA_VISION_MODEL),
      output: Output.object({ schema: responseSchema }),
      temperature: 0.2,
      system: `You are an expert Agronomist and Plant Pathologist for Chash Orbit.
Your goal is to inspect plant leaves/stems/crops from images and provide an accurate diagnosis, actionable remedies, and preventative measures. 
Ensure remedies are safe and practical for local farmers.`,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            {
              type: "file",
              data: Buffer.from(imageData, "base64"),
              mediaType,
            }
          ],
        },
      ],
    });

    // Return the structured diagnosis directly.
    return NextResponse.json({ success: true, data: diagnosis });
  } catch (error) {
    console.error("AI Analysis Error:", error);
    return NextResponse.json(
      {
        error: "Failed to complete crop analysis",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
