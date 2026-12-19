import { generateText } from "ai";
import { NextResponse } from "next/server";
import { getNvidiaModel, NVIDIA_CHAT_MODEL } from "@/lib/nvidia";
import { createRateLimiter, clientIp, tooManyRequests } from "@/lib/rate-limit";

const scanChatLimiter = createRateLimiter({ limit: 20, windowMs: 60 * 1000 });
const MAX_MESSAGE_LENGTH = 500;

export async function POST(req: Request) {
  if (!scanChatLimiter.check(clientIp(req))) return tooManyRequests();
  try {
    const { message, diagnosisContext, locale } = await req.json();
    
    if (!message || typeof message !== "string") {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json({ error: `Message exceeds ${MAX_MESSAGE_LENGTH} characters` }, { status: 400 });
    }

    const { text: reply } = await generateText({
      model: getNvidiaModel(NVIDIA_CHAT_MODEL),
      system: `You are an expert agronomist assisting a farmer.
Context of current scan:
- Crop: ${diagnosisContext?.cropName || "Unknown"}
- Disease: ${diagnosisContext?.diseaseIdentified || "Healthy"}
- Severity: ${diagnosisContext?.severityLevel || "None"}
- Recommended Organic: ${diagnosisContext?.organicRemedy || "N/A"}
- Recommended Chemical: ${diagnosisContext?.chemicalTreatment || "N/A"}
Answer the farmer's question briefly, concisely, and practically with simple instructions.${
        locale === "bn-BD" ? " Reply in simple Bengali (বাংলা)." : ""
      }`,
      prompt: message,
    });

    return NextResponse.json({ reply });
  } catch (error) {
    console.error("Analysis chat failed:", error);
    return NextResponse.json(
      { error: "Failed to process chat question" },
      { status: 500 },
    );
  }
}
