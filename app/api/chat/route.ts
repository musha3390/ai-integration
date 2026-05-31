import Groq from "groq-sdk";
import { fileReader } from "../tools/fileReader";

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

/*
|--------------------------------------------------------------------------
| TOOLS
|--------------------------------------------------------------------------
*/

const tools = {
  calculator: async ({ expression }: { expression: string }) => {
    // VERY IMPORTANT:
    // Never use eval in production.
    // This is ONLY for learning.

    const result = Function(`return (${expression})`)();

    return String(result);
  },

  getTime: async () => {
    return new Date().toLocaleString();
  },

  fileReader,
};

/*
|--------------------------------------------------------------------------
| TOOL PROMPT
|--------------------------------------------------------------------------
*/

const SYSTEM_PROMPT = `
You are a streaming AI assistant.

You have access to tools.

Available tools:

1. calculator
Arguments:
{
  "expression": "10 * 20"
}

2. getTime
Arguments:
{}

3. fileReader
Arguments:
fileName: package.json

IMPORTANT RULES:

1. NEVER solve calculations yourself.

2. ALWAYS use tools when required.

3. Tool calls MUST use this EXACT XML format:

for calculator 
<tool_call>
{
  "tool":"calculator",
  "args":{
    "expression":"10 * 20"
  }
}
</tool_call>

for fileReader 
<tool_call>
{
  "tool":"fileReader",
  "args": "fileName"
}
</tool_call>

4. Do not explain tool calls.

5. Do not mix normal text with tool calls.

6. If no tool is required answer normally.

7. Format your answers using markdown.

Use:
- Headings
- Bullet lists
- Tables when useful
- Code blocks for code
- Short paragraphs
- Clear sections
- numbered lists

Keep responses well structured.
`;

/*
|--------------------------------------------------------------------------
| TOOL EXECUTOR
|--------------------------------------------------------------------------
*/

async function executeTool(toolName: string, args: any) {
  const tool = tools[toolName as keyof typeof tools];

  if (!tool) {
    throw new Error(`Unknown tool: ${toolName}`);
  }

  // TOOL TIMEOUT
  return Promise.race([
    tool(args as never),

    new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error("Tool timeout"));
      }, 5000);
    }),
  ]);
}

/*
|--------------------------------------------------------------------------
| MAIN ROUTE
|--------------------------------------------------------------------------
*/

export async function POST(request: Request) {
  try {
    const { mess } = await request.json();

    const completion = await groq.chat.completions.create({
      model: "groq/compound-mini",

      stream: true,

      messages: [
        {
          role: "system",
          content: SYSTEM_PROMPT,
        },

        ...mess,
      ],
    });

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        try {
          /*
            |--------------------------------------------------------------
            | BUFFER
            |--------------------------------------------------------------
            */

          let buffer = "";

          /*
            |--------------------------------------------------------------
            | STREAM FIRST MODEL RESPONSE
            |--------------------------------------------------------------
            */

          for await (const chunk of completion) {
            const content = chunk.choices[0]?.delta?.content || "";

            buffer += content;

            console.log("BUFFER:", buffer);

            /*
              |------------------------------------------------------------
              | CHECK TOOL CALL
              |------------------------------------------------------------
              */

            const toolCallStart = buffer.includes("<tool_call>");

            const toolCallEnd = buffer.includes("</tool_call>");

            /*
              |------------------------------------------------------------
              | NORMAL STREAMING
              |------------------------------------------------------------
              */

            if (!toolCallStart) {
              controller.enqueue(encoder.encode(content));

              continue;
            }

            /*
              |------------------------------------------------------------
              | TOOL CALL COMPLETE
              |------------------------------------------------------------
              */

            if (toolCallStart && toolCallEnd) {
              console.log("TOOL CALL DETECTED");

              /*
                |----------------------------------------------------------
                | EXTRACT TOOL JSON
                |----------------------------------------------------------
                */

              const toolJson = buffer
                .replace("<tool_call>", "")
                .replace("</tool_call>", "")
                .trim();

              console.log("TOOL JSON:", toolJson);

              const parsed = JSON.parse(toolJson);

              const toolName = parsed.tool;

              const args = parsed.args;

              console.log("TOOL:", toolName);

              console.log("ARGS:", args);

              /*
                |----------------------------------------------------------
                | EXECUTE TOOL
                |----------------------------------------------------------
                */

              const toolResult = await executeTool(toolName, args);

              console.log("TOOL RESULT:", toolResult);

              /*
                |----------------------------------------------------------
                | SECOND STREAMING CALL
                |----------------------------------------------------------
                */

              const secondCompletion = await groq.chat.completions.create({
                model: "groq/compound-mini",

                stream: true,

                messages: [
                  {
                    role: "system",

                    content: `You are a helpful assistant.Use the tool result to answer naturally.`,
                  },

                  ...mess,

                  {
                    role: "assistant",

                    content: buffer,
                  },

                  {
                    role: "user",

                    content: `Tool Result:${toolResult}`,
                  },
                ],
              });

              /*
                |----------------------------------------------------------
                | STREAM FINAL ANSWER
                |----------------------------------------------------------
                */

              for await (const secondChunk of secondCompletion) {
                const secondContent =
                  secondChunk.choices[0]?.delta?.content || "";

                controller.enqueue(encoder.encode(secondContent));
              }

              controller.close();

              return;
            }
          }

          controller.close();
        } catch (error) {
          console.error(error);

          controller.error(error);
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  } catch (error) {
    console.error(error);

    return Response.json(
      {
        error: "Something went wrong",
      },
      {
        status: 500,
      },
    );
  }
}
