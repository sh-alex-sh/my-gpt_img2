import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI 图片生成器",
  description: "使用 DeepSeek 润色提示词，GPT Image 2 生成图片",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased bg-gray-900 text-white min-h-screen">
        {children}
      </body>
    </html>
  );
}
