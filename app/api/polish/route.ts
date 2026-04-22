import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

const deepseek = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: "https://api.deepseek.com",
});

export async function POST(request: NextRequest) {
  try {
    const { prompt } = await request.json();

    if (!prompt || typeof prompt !== "string") {
      return NextResponse.json({ error: "提示词不能为空" }, { status: 400 });
    }

    const completion = await deepseek.chat.completions.create({
      model: "deepseek-chat",
      messages: [
        {
          role: "system",
          content: "你是一个专业的图片提示词润色专家。请将用户提供的提示词润色成更适合用于AI图片生成的描述，保持或增强创意意图，使描述更详细、生动、画面感强。直接输出润色后的提示词，不要其他解释。",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      max_tokens: 500,
    });

    const polished = completion.choices[0]?.message?.content?.trim() || prompt;

    return NextResponse.json({ polished });
  } catch (error) {
    console.error("DeepSeek润色错误:", error);
    return NextResponse.json({ error: "润色服务出错" }, { status: 500 });
  }
}
