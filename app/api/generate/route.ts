import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const { prompt } = await request.json();

    if (!prompt || typeof prompt !== "string") {
      return NextResponse.json({ error: "提示词不能为空" }, { status: 400 });
    }

    const apiKey = process.env.OPENAI_API_KEY;
    const baseURL = process.env.OPENAI_BASE_URL || "https://www.packyapi.com/v1";
    const model = process.env.OPENAI_MODEL || "gpt-image-2";

    console.log("开始生成图片, prompt:", prompt);
    console.log("使用模型:", model);
    console.log("baseURL:", baseURL);

    const response = await fetch(`${baseURL}/images/generations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        prompt,
        size: "1024x1024",
        quality: "high",
        output_format: "png",
        response_format: "b64_json",
        n: 1,
      }),
    });

    const data = await response.json();

    console.log("API响应:", JSON.stringify(data));

    if (!response.ok) {
      const errorText = await response.text();
      console.log("错误响应状态:", response.status);
      console.log("错误响应内容:", errorText);
      return NextResponse.json(
        { error: data.error?.message || `请求失败: ${response.status}` },
        { status: response.status }
      );
    }

    if (!data.data?.[0]?.b64_json) {
      return NextResponse.json({ error: "图片生成失败，无返回数据" }, { status: 500 });
    }

    const imageUrl = `data:image/png;base64,${data.data[0].b64_json}`;

    return NextResponse.json({ imageUrl });
  } catch (error) {
    console.error("OpenAI图片生成错误:", error);
    const message = error instanceof Error ? error.message : "未知错误";
    return NextResponse.json({ error: `图片生成服务出错: ${message}` }, { status: 500 });
  }
}
