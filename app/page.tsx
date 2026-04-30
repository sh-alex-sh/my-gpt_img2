"use client";

import { useState, FormEvent, useEffect } from "react";
import { get, set } from "idb-keyval";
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
  const [isGenerating, setIsGenerating] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [withdrawnIds, setWithdrawnIds] = useState<Set<number>>(new Set());
  const [messageIdCounter, setMessageIdCounter] = useState(0);
  const [mode, setMode] = useState<"text" | "image">("text");
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [referenceImagePreview, setReferenceImagePreview] = useState<string | null>(null);
  const [maskImage, setMaskImage] = useState<string | null>(null);
  const [maskImagePreview, setMaskImagePreview] = useState<string | null>(null);
  const [imageSize, setImageSize] = useState<string>("1024x1024");
  const [imageSizePreset, setImageSizePreset] = useState<string>("1024x1024");
  const [customWidth, setCustomWidth] = useState<string>("1920");
  const [customHeight, setCustomHeight] = useState<string>("1080");

  useEffect(() => {
    get<Message[]>("messages").then((stored) => {
      if (stored && stored.length > 0) {
        setMessages(stored);
        const maxId = Math.max(...stored.map((m) => m.id));
        setMessageIdCounter(maxId);
      }
    });
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      set("messages", messages);
    }
  }, [messages]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("请上传图片文件");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert("图片大小不能超过 10MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setReferenceImage(base64);
      setReferenceImagePreview(URL.createObjectURL(file));
    };
    reader.readAsDataURL(file);
  };

  const handleMaskUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("请上传图片文件");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert("图片大小不能超过 10MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setMaskImage(base64);
      setMaskImagePreview(URL.createObjectURL(file));
    };
    reader.readAsDataURL(file);
  };

  const clearReferenceImage = () => {
    setReferenceImage(null);
    if (referenceImagePreview) {
      URL.revokeObjectURL(referenceImagePreview);
    }
    setReferenceImagePreview(null);
  };

  const clearMaskImage = () => {
    setMaskImage(null);
    if (maskImagePreview) {
      URL.revokeObjectURL(maskImagePreview);
    }
    setMaskImagePreview(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const canSubmit = mode === "text"
      ? input.trim()
      : input.trim() && referenceImage;
    if (!canSubmit || isGenerating) return;

    const newId = messageIdCounter + 1;
    setMessageIdCounter(newId);

    const userMessage: Message = { role: "user", content: input, id: newId };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsGenerating(true);

    const prompt = input;

    try {
      const generateRequest: { prompt: string; image?: string; mask?: string; size?: string } = { prompt, size: imageSize };
      if (mode === "image" && referenceImage) {
        generateRequest.prompt = `将蒙版白色/透明区域替换为：${prompt}；蒙版黑色区域完全保留原样`;
        generateRequest.image = referenceImage;
        if (maskImage) {
          generateRequest.mask = maskImage;
        }
      }

      const imageResponse = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(generateRequest),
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
            content: "",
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
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-400">模式:</span>
          <button
            type="button"
            onClick={() => setMode("text")}
            className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
              mode === "text"
                ? "bg-blue-600 text-white"
                : "bg-gray-700 text-gray-300 hover:bg-gray-600"
            }`}
          >
            文生图
          </button>
          <button
            type="button"
            onClick={() => setMode("image")}
            className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
              mode === "image"
                ? "bg-blue-600 text-white"
                : "bg-gray-700 text-gray-300 hover:bg-gray-600"
            }`}
          >
            图生图
          </button>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-400">尺寸:</span>
          <select
            value={imageSizePreset}
            onChange={(e) => {
              const val = e.target.value;
              setImageSizePreset(val);
              if (val !== "custom") {
                setImageSize(val);
              }
            }}
            className="bg-gray-800 border border-gray-700 text-white text-sm rounded-lg px-2 py-1 focus:outline-none focus:border-blue-500"
          >
            <option value="1024x1024">1:1 (1024×1024)</option>
            <option value="1792x1024">16:9 (1792×1024)</option>
            <option value="1024x1792">9:16 (1024×1792)</option>
            <option value="custom">自定义</option>
          </select>
          {imageSizePreset === "custom" && (
            <div className="flex items-center gap-1">
              <input
                type="number"
                value={customWidth}
                onChange={(e) => {
                  setCustomWidth(e.target.value);
                  setImageSize(`${e.target.value}x${customHeight}`);
                }}
                className="w-16 bg-gray-800 border border-gray-700 text-white text-sm rounded px-1 py-1 focus:outline-none focus:border-blue-500"
                min="256"
                max="4096"
              />
              <span className="text-gray-400 text-sm">x</span>
              <input
                type="number"
                value={customHeight}
                onChange={(e) => {
                  setCustomHeight(e.target.value);
                  setImageSize(`${customWidth}x${e.target.value}`);
                }}
                className="w-16 bg-gray-800 border border-gray-700 text-white text-sm rounded px-1 py-1 focus:outline-none focus:border-blue-500"
                min="256"
                max="4096"
              />
            </div>
          )}
        </div>
      </div>

      {mode === "image" && (
        <div className="mb-4 px-4">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 px-4 py-2 bg-gray-800 rounded-lg cursor-pointer hover:bg-gray-700 transition-colors border border-gray-700">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className="text-sm">原图</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
                disabled={isGenerating}
              />
            </label>
            {referenceImagePreview && (
              <div className="relative group">
                <img
                  src={referenceImagePreview}
                  alt="原图预览"
                  className="w-16 h-16 object-cover rounded-lg border border-gray-600"
                />
                <button
                  type="button"
                  onClick={clearReferenceImage}
                  className="absolute -top-2 -right-2 bg-red-600 text-white w-5 h-5 rounded-full text-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                >
                  ×
                </button>
              </div>
            )}
            <label className="flex items-center gap-2 px-4 py-2 bg-gray-800 rounded-lg cursor-pointer hover:bg-gray-700 transition-colors border border-gray-700">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span className="text-sm">蒙版（可选）</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleMaskUpload}
                className="hidden"
                disabled={isGenerating}
              />
            </label>
            {maskImagePreview && (
              <div className="relative group">
                <img
                  src={maskImagePreview}
                  alt="蒙版预览"
                  className="w-16 h-16 object-cover rounded-lg border border-gray-600"
                />
                <button
                  type="button"
                  onClick={clearMaskImage}
                  className="absolute -top-2 -right-2 bg-red-600 text-white w-5 h-5 rounded-full text-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                >
                  ×
                </button>
              </div>
            )}
          </div>
          <div className="mt-2">
            <p className="text-xs text-gray-500">
              {maskImage ? "✓ 已上传蒙版，将只编辑白色/透明区域" : "不上传蒙版则只改背景风格"}
            </p>
            <p className="text-xs text-gray-600 mt-1">蒙版制作：黑色=保留主体，白色/透明=要编辑的区域</p>
          </div>
        </div>
      )}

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
        {isGenerating && (
          <div className="flex justify-start">
            <div className="bg-gray-800 rounded-lg p-4">
              <p className="text-gray-400">正在生成图片...</p>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2 px-4">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={mode === "image" ? "描述你想要生成的图片（保留参考图主体）..." : "输入图片描述..."}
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
          disabled={(mode === "text" ? !input.trim() : !input.trim() || !referenceImage) || isGenerating}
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
