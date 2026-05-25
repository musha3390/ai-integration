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
    const completion = await groq.chat.completions.create({
      model: "groq/compound-mini", // A fast, high-performance free model
      messages: [
        { role: "system", content: "You are a helpful assistant." },
        ...mess
      ],
      stream: true,
    });

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller){

       try {
         for await (const chunk of completion) {
           const content = chunk.choices[0]?.delta.content || "";
           controller.enqueue(encoder.encode(content));
         }

         controller.close();
       } catch (error) {
        controller.error(error);
       }
      }
     
    })
    // Extract the message text exactly like OpenAI did
    return new Response(stream,{
      headers:{
        "Content-Type": "text/plain; charset=utf8",
      }
    })
  } catch (error: any) {
    console.error("Groq API Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch response" },
      { status: 500 },
    );
  }
}
