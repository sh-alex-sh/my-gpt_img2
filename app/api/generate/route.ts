import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const { prompt, image, mask, size } = await request.json();

    if (!prompt || typeof prompt !== "string") {
      return NextResponse.json({ error: "提示词不能为空" }, { status: 400 });
    }

    const imageSize = size || "1024x1024";
    const apiKey = process.env.OPENAI_API_KEY;
    const baseURL = process.env.OPENAI_BASE_URL || "https://www.packyapi.com/v1";
    const model = process.env.OPENAI_MODEL || "gpt-image-2";

    console.log("开始生成图片, prompt:", prompt);
    console.log("使用模型:", model);
    console.log("baseURL:", baseURL);
    console.log("是否有参考图:", !!image);
    console.log("是否有蒙版:", !!mask);
    console.log("图片尺寸:", imageSize);

    const isImageToImage = !!image || !!mask;

    if (isImageToImage) {
      const formData = new FormData();

      const imageData = image.startsWith("data:") ? image : `data:image/png;base64,${image}`;
      const imageBuffer = Buffer.from(imageData.replace(/^data:image\/\w+;base64,/, ""), "base64");
      const imageBlob = new Blob([imageBuffer], { type: "image/png" });
      formData.append("image", imageBlob, "image.png");

      if (mask) {
        const maskData = mask.startsWith("data:") ? mask : `data:image/png;base64,${mask}`;
        const maskBuffer = Buffer.from(maskData.replace(/^data:image\/\w+;base64,/, ""), "base64");
        const maskBlob = new Blob([maskBuffer], { type: "image/png" });
        formData.append("mask", maskBlob, "mask.png");
      }

      formData.append("prompt", prompt);
      formData.append("model", model);
      formData.append("size", imageSize);
      formData.append("quality", "high");
      formData.append("output_format", "png");
      formData.append("response_format", "b64_json");
      formData.append("n", "1");
      formData.append("strength", "0.15");
      formData.append("input_fidelity", "high");
      formData.append("preserve_subject", "true");
      formData.append("guidance_scale", "0.4");

      const endpoint = baseURL.replace("/images/generations", "/images/edits");
      console.log("调用接口:", endpoint);

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
        },
        body: formData,
      });

      const data = await response.json();

      console.log("API响应:", JSON.stringify(data));

      if (!response.ok) {
        console.log("错误响应状态:", response.status);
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
    } else {
      const requestBody = {
        model,
        prompt,
        size: imageSize,
        quality: "high",
        output_format: "png",
        response_format: "b64_json",
        n: 1,
      };

      console.log("调用接口:", baseURL);
      console.log("完整请求体:", JSON.stringify(requestBody, null, 2));

      const response = await fetch(baseURL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();

      console.log("API响应:", JSON.stringify(data));

      if (!response.ok) {
        console.log("错误响应状态:", response.status);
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
    }
  } catch (error) {
    console.error("OpenAI图片生成错误:", error);
    const message = error instanceof Error ? error.message : "未知错误";
    return NextResponse.json({ error: `图片生成服务出错: ${message}` }, { status: 500 });
  }
}