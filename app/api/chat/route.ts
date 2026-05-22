import { NextResponse } from "next/server";
import Groq from "groq-sdk";

// Initialize Groq with your API key automatically loaded from process.env
const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

export async function POST(request: Request) {
  try {
    const { mess } = await request.json();

    if (!mess) {
      return NextResponse.json(
        { error: "Prompt is required" },
        { status: 400 },
      );
    }

    // Call Groq's chat completions endpoint
    const response = await groq.chat.completions.create({
      model: "groq/compound-mini", // A fast, high-performance free model
      messages: [
        { role: "system", content: "You are a helpful assistant." },
        ...mess
      ],
    });

    // Extract the message text exactly like OpenAI did
    const aiMessage = response.choices[0]?.message?.content || "";
    return NextResponse.json({ text: aiMessage });
  } catch (error: any) {
    console.error("Groq API Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch response" },
      { status: 500 },
    );
  }
}
