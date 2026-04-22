"use client";

import { useState, FormEvent } from "react";
import Image from "next/image";

interface Message {
  role: "user" | "assistant";
  content: string;
  imageUrl?: string;
  id: number;
}

export default function Home() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isPolishing, setIsPolishing] = useState(false);
  const [usePolish, setUsePolish] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [withdrawnIds, setWithdrawnIds] = useState<Set<number>>(new Set());
  const [messageIdCounter, setMessageIdCounter] = useState(0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isGenerating) return;

    const newId = messageIdCounter + 1;
    setMessageIdCounter(newId);

    const userMessage: Message = { role: "user", content: input, id: newId };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsGenerating(true);

    const currentInput = input;

    try {
      let prompt = currentInput;

      if (usePolish) {
        setIsPolishing(true);
        const polishResponse = await fetch("/api/polish", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt }),
        });

        if (!polishResponse.ok) throw new Error("润色失败");
        const { polished } = await polishResponse.json();
        prompt = polished;
        setIsPolishing(false);
      }

      const imageResponse = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });

      if (!imageResponse.ok) throw new Error("图片生成失败");
      const { imageUrl } = await imageResponse.json();

      setMessages((prev) => {
        if (withdrawnIds.has(newId)) {
          return prev;
        }
        return [
          ...prev,
          {
            role: "assistant",
            content: usePolish ? `润色后: ${prompt}` : "",
            imageUrl,
            id: newId,
          },
        ];
      });
    } catch (error) {
      setMessages((prev) => {
        if (withdrawnIds.has(newId)) {
          return prev;
        }
        return [
          ...prev,
          { role: "assistant", content: "发生错误，请重试", id: newId },
        ];
      });
    } finally {
      setIsGenerating(false);
      setIsPolishing(false);
    }
  };

  const downloadImage = (imageUrl: string) => {
    const link = document.createElement("a");
    link.href = imageUrl;
    link.download = `generated-image-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const withdrawMessage = (index: number) => {
    const messageToWithdraw = messages[index];
    if (messageToWithdraw) {
      setWithdrawnIds((prev) => new Set([...prev, messageToWithdraw.id]));
    }
    setMessages((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <main className="flex flex-col h-screen max-w-4xl mx-auto p-4">
      <h1 className="text-2xl font-bold text-center py-4">AI 图片生成器</h1>

      <div className="flex items-center gap-4 mb-4 px-4">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={usePolish}
            onChange={(e) => setUsePolish(e.target.checked)}
            className="w-4 h-4 accent-blue-500"
          />
          <span>使用 DeepSeek 润色提示词</span>
        </label>
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 mb-4 px-4">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[80%] rounded-lg p-4 ${
                msg.role === "user" ? "bg-blue-600" : "bg-gray-800"
              } relative group`}
            >
              <p className="whitespace-pre-wrap">{msg.content}</p>
              {msg.role === "user" && (
                <button
                  onClick={() => withdrawMessage(i)}
                  className="absolute top-2 right-2 bg-blue-700 hover:bg-blue-800 text-white px-2 py-1 rounded text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  撤回
                </button>
              )}
              {msg.imageUrl && (
                <div className="mt-4 relative group">
                  <Image
                    src={msg.imageUrl}
                    alt="Generated"
                    width={512}
                    height={512}
                    className="rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
                    onClick={() => setLightboxImage(msg.imageUrl!)}
                  />
                  <button
                    onClick={() => downloadImage(msg.imageUrl!)}
                    className="absolute top-2 right-2 bg-black/60 hover:bg-black/80 text-white px-3 py-1 rounded text-sm opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    下载
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
        {(isPolishing || isGenerating) && (
          <div className="flex justify-start">
            <div className="bg-gray-800 rounded-lg p-4">
              <p className="text-gray-400">
                {isPolishing ? "正在润色提示词..." : "正在生成图片..."}
              </p>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2 px-4">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="输入图片描述..."
          className="flex-1 px-4 py-3 rounded-lg bg-gray-800 border border-gray-700 focus:outline-none focus:border-blue-500 resize-none"
          disabled={isGenerating}
          rows={2}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
            }
          }}
        />
        <button
          type="submit"
          disabled={!input.trim() || isGenerating}
          className="px-6 py-3 bg-blue-600 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          生成
        </button>
      </form>

      {lightboxImage && (
        <div
          className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div className="relative max-w-6xl max-h-full">
            <button
              onClick={() => downloadImage(lightboxImage, 0)}
              className="absolute top-4 right-16 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg z-10"
            >
              下载
            </button>
            <button
              onClick={() => setLightboxImage(null)}
              className="absolute top-4 right-4 bg-gray-700 hover:bg-gray-600 text-white w-10 h-10 rounded-lg text-xl z-10"
            >
              ×
            </button>
            <img
              src={lightboxImage}
              alt="Preview"
              className="max-w-full max-h-[90vh] object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </main>
  );
}
