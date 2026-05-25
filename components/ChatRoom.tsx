'use client';
import React, {useRef, useState } from 'react';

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

 const stopGeneration = ()=> {
  controllerRef.current?.abort();
 }

 const handleSubmit = async (e: React.FormEvent) => {
   e.preventDefault();
   if (!prompt.trim()) return;

   setLoading(true);
   setResponse("");
   let mess = [...messages, {role: "user", content: `${prompt}`}];
   setMessages([...mess, {
      role: "assistant",
      content: "",
    },]);

    const controller = new AbortController();

    controllerRef.current = controller;

   try {
     const res = await fetch("/api/chat", {
       method: "POST",
       headers: { "Content-Type": "application/json" },
       body: JSON.stringify({mess}),
       signal: controller.signal,
     });

    if(!res.body){
      throw new Error("no response body");
    }


    const decoder = new TextDecoder();
    const reader = res.body.getReader();


    while(true){
       const {done, value} = await reader.read();
       
       if(done) break;

       const chunk = decoder.decode(value);

       setMessages((pre: Message[]): Message[] => {
           pre[pre.length - 1].content = pre[pre.length - 1].content+chunk;
           return [...pre];
       });

    }
    //  setResponse('')
   } catch (err) {
     setResponse("Something went wrong. Please try again.");
   } finally {
     setLoading(false);
     setPrompt("")
    
   }
 };

 return (
   <main className="p-8 bg-gray-600 max-w-2xl mx-auto flex flex-col gap-4">
     <h1 className="text-2xl bg-gray-200 p-5 font-bold">
       Next.js OpenAI Integration
     </h1>
     {messages.length > 0 && (
       <div className="p-4 h-210 overflow-auto  rounded bg-gray-50 text-gray-900">
         {messages?.map((mess) => {
           return (
             <>
               {mess.role == "user" ? (
                 <div className="flex justify-end mb-10">
                   <span className="px-5 py-1.5 max-w-1/2 bg-gray-200 rounded-3xl">
                     {mess.content}
                   </span>
                 </div>
               ) : (
                 <div className="flex justify-start mb-10">
                   <span className="px-5 py-1.5 bg-gray-200 rounded-3xl">
                     {mess.content}
                   </span>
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

