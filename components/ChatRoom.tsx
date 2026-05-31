"use client";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import ReactMarkdown from "react-markdown";
import React, { useRef, useState } from "react";

interface Message {
  role: string;
  content: string;
}

const ChatRoom = () => {
  const [prompt, setPrompt] = useState("");
  const [response, setResponse] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const controllerRef = useRef<AbortController | null>(null);

  const stopGeneration = () => {
    controllerRef.current?.abort();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    setLoading(true);
    setResponse("");
    let mess = [...messages, { role: "user", content: `${prompt}` }];
    setMessages([
      ...mess,
      {
        role: "assistant",
        content: "",
      },
    ]);

    const controller = new AbortController();

    controllerRef.current = controller;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mess }),
        signal: controller.signal,
      });

      if (!res.body) {
        throw new Error("no response body");
      }

      const decoder = new TextDecoder();
      const reader = res.body.getReader();

      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        const chunk = decoder.decode(value);

        setMessages((pre: Message[]): Message[] => {
          pre[pre.length - 1].content = pre[pre.length - 1].content + chunk;
          return [...pre];
        });
      }
      //  setResponse('')
    } catch (err) {
      setResponse("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
      setPrompt("");
    }
  };

  return (
    <main className="p-8 bg-gray-600 w-full max-w-4xl mx-auto bg-gray-600 flex flex-col gap-4">
      <h1 className="text-2xl bg-gray-200 p-5 font-bold">
        Next.js OpenAI Integration
      </h1>
      {messages.length > 0 && (
        <div className="p-4 h-210 overflow-auto bg-black rounde text-gray-900">
          {messages?.map((mess) => {
            return (
              <>
                {mess.role == "user" ? (
                  <div className="flex justify-end mb-10">
                    <span className="max-w-1/2 px-5 py-3 bg-[rgb(90,90,90)] text-white rounded-3xl">
                      <ReactMarkdown>{mess.content}</ReactMarkdown>
                    </span>
                  </div>
                ) : (
                  <div className="flex justify-start mb-10">
                    <div className="max-w-3xl px-5 py-3 text-white rounded-3xl">
                      <div className="prose max-w-none">
                        <ReactMarkdown
                          components={{
                            h1: ({ children }) => (
                              <h1 className="text-3xl font-bold mb-4">
                                {children}
                              </h1>
                            ),

                            h2: ({ children }) => (
                              <h2 className="text-2xl font-semibold mb-3 mt-6">
                                {children}
                              </h2>
                            ),

                            p: ({ children }) => (
                              <p className="mb-3 leading-7">{children}</p>
                            ),

                            ul: ({ children }) => (
                              <ul className="list-disc ml-6 mb-3">
                                {children}
                              </ul>
                            ),

                            code({ className, children }) {
                              const match = /language-(\w+)/.exec(
                                className || "",
                              );

                              return match ? (
                                <SyntaxHighlighter
                                  style={oneDark}
                                  language={match[1]}
                                  PreTag="div"
                                >
                                  {String(children).replace(/\n$/, "")}
                                </SyntaxHighlighter>
                              ) : (
                                <code className="bg-[rgb(58,58,58)] px-1 py-0.5 rounded">
                                  {children}
                                </code>
                              );
                            },

                            table: ({ children }) => (
                              <table className="border-collapse border border-gray-300 my-4">
                                {children}
                              </table>
                            ),

                            th: ({ children }) => (
                              <th className="border px-3 py-2 bg-[rgb(58,58,58)]">
                                {children}
                              </th>
                            ),

                            td: ({ children }) => (
                              <td className="border px-3 py-2">{children}</td>
                            ),
                          }}
                        >
                          {mess.content}
                        </ReactMarkdown>
                      </div>
                    </div>
                  </div>
                )}
              </>
            );
          })}
        </div>
      )}
      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask something..."
          className=" p-2 rounded w-full bg-gray-300 outline-none text-black h-24"
        />
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={loading}
            className="bg-blue-600 text-white p-2 rounded disabled:bg-blue-300"
          >
            {loading ? "Thinking..." : "Submit"}
          </button>

          {loading && (
            <button
              type="button"
              onClick={stopGeneration}
              className="bg-red-600 text-white p-2 rounded"
            >
              Stop Generating
            </button>
          )}
        </div>
      </form>
    </main>
  );
};

export default ChatRoom;
