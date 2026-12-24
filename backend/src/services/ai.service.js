import { AI_MODELS, getSystemSettings } from "./systemSettings.service.js";
import { AiHistory } from "../models/index.js";

export async function generateGroqText({
  systemInstruction,
  prompt,
  json = false,
}) {
  const { enableAiAssistant, aiDefaultModel } = await getSystemSettings(
    "enableAiAssistant",
    "aiDefaultModel",
  );
  if (!enableAiAssistant) {
    throw new Error("AI_DISABLED");
  }
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey)
    throw new Error("Chưa cấu hình GROQ_API_KEY trong file backend/.env.");

  const models = [
    aiDefaultModel,
    ...AI_MODELS.filter((model) => model !== aiDefaultModel),
  ];
  const url = "https://api.groq.com/openai/v1/chat/completions";

  for (const modelToUse of models) {
    const startTime = Date.now();
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: modelToUse,
          messages: [
            {
              role: "system",
              content:
                systemInstruction ||
                "Bạn là trợ lý học tập tiếng Việt xuất sắc cho sinh viên Đại học Cần Thơ (CTU).",
            },
            { role: "user", content: prompt },
          ],
          temperature: 0.2,
          ...(json ? { response_format: { type: "json_object" } } : {}),
        }),
        signal: AbortSignal.timeout(15000),
      });

      const payload = await response.json();

      if (response.ok && payload.choices?.[0]?.message?.content) {
        console.log(
          `⚡ Groq AI ([${modelToUse}]) phản hồi sau ${Date.now() - startTime}ms`,
        );
        return payload.choices[0].message.content.trim();
      }

      if (response.status === 429) {
        const err = new Error(
          "Bạn đã vượt quá giới hạn, vui lòng thử lại sau.",
        );
        err.status = 429;
        throw err;
      }
    } catch (err) {
      if (err.status === 429) throw err;
      console.warn(`[Groq] Lỗi kết nối model [${modelToUse}]:`, err.message);
    }
  }

  throw new Error("Không thể kết nối đến máy chủ AI. Vui lòng thử lại sau.");
}

export async function chatWithAI({ text, documentContext, messages }) {
  let systemInstruction =
    "Bạn là trợ lý học tập tiếng Việt xuất sắc cho sinh viên Đại học Cần Thơ (CTU). Trả lời ngắn gọn, súc tích, dễ hiểu và mang tính sư phạm.";
  if (documentContext) {
    systemInstruction += `\n\nDưới đây là nội dung tài liệu người dùng đã tải lên để bạn đối chiếu trả lời:\n"""${documentContext.slice(0, 10000)}"""`;
  }

  const prompt =
    text || (messages && messages[messages.length - 1]?.content) || "Xin chào";
  return await generateGroqText({ systemInstruction, prompt, json: false });
}

export async function summarizeText(text) {
  return await generateGroqText({
    systemInstruction:
      "Bạn là trợ lý học tập tiếng Việt. Tóm tắt tài liệu chính xác, trình bày ý chính bằng gạch đầu dòng, nêu các khái niệm quan trọng và không tự bịa thông tin.",
    prompt: text.slice(0, 30000),
  });
}

function normalizeQuizQuestion(question) {
  if (
    !question ||
    typeof question.question !== "string" ||
    !question.question.trim() ||
    !Array.isArray(question.options) ||
    !Number.isInteger(question.answer)
  ) {
    return null;
  }

  const options = question.options
    .map((text, index) => ({ text, index }))
    .filter(
      ({ text }) =>
        typeof text === "string" &&
        /[^\s\p{Default_Ignorable_Code_Point}]/u.test(text),
    );
  const answer = options.findIndex(({ index }) => index === question.answer);
  if (options.length !== 4 || answer < 0) return null;

  return {
    ...question,
    options: options.map(({ text }) => text.trim()),
    answer,
  };
}

export async function generateQuiz(text, count = 5) {
  const { maxQuizQuestions } = await getSystemSettings("maxQuizQuestions");
  const safeCount = Math.min(
    Math.max(Math.trunc(Number(count)) || 5, 1),
    maxQuizQuestions,
  );
  const sourceText = text.slice(0, 30000);
  const questions = [];
  const seenQuestions = new Set();

  for (let attempt = 0; attempt < 3; attempt++) {
    const remaining = safeCount - questions.length;
    const previousQuestions = questions.length
      ? `\nChỉ tạo câu hỏi mới, tránh lặp lại các câu sau: ${JSON.stringify(questions.map(({ question }) => question))}`
      : "";
    const output = await generateGroqText({
      systemInstruction:
        "Bạn là trợ lý học tập. Chỉ dựa trên tài liệu được cung cấp. Tạo đúng số câu hỏi trắc nghiệm tiếng Việt được yêu cầu, mỗi câu có đúng 4 lựa chọn có nội dung. Trường answer là chỉ số đáp án đúng bắt đầu từ 0. Kèm giải thích ngắn và chỉ trả về JSON.",
      prompt: `Tạo ${remaining} câu hỏi trắc nghiệm từ tài liệu sau. Trả về JSON có dạng {"questions":[{"question":"...","options":["...","...","...","..."],"answer":0,"explanation":"..."}]}.${previousQuestions}\n\n${sourceText}`,
      json: true,
    });

    const result = JSON.parse(output);
    if (!Array.isArray(result?.questions)) {
      throw new Error("AI trả về định dạng câu hỏi không hợp lệ.");
    }

    for (const rawQuestion of result.questions) {
      const question = normalizeQuizQuestion(rawQuestion);
      if (!question)
        throw new Error("AI trả về định dạng câu hỏi không hợp lệ.");

      const key = question.question
        .normalize("NFC")
        .trim()
        .replace(/\s+/g, " ")
        .toLowerCase();
      if (seenQuestions.has(key)) continue;

      seenQuestions.add(key);
      questions.push(question);
      if (questions.length === safeCount) return questions;
    }
  }

  throw Object.assign(
    new Error(
      `AI chỉ tạo được ${questions.length}/${safeCount} câu hợp lệ. Vui lòng thử lại.`,
    ),
    { code: "QUIZ_INCOMPLETE" },
  );
}

// ==========================================
// CÁC HÀM QUẢN LÝ LỊCH SỬ AI TRONG MONGODB
// ==========================================

// 1. Lấy danh sách lịch sử của sinh viên
export async function getUserAiHistory(
  userId,
  { type = "all", sort = "newest" } = {},
) {
  const query = { user: userId };
  if (type && type !== "all") {
    query.type = type;
  }

  const sortOrder = sort === "oldest" ? { updatedAt: 1 } : { updatedAt: -1 };

  const history = await AiHistory.find(query).sort(sortOrder).limit(50).lean();

  return history.map((item) => ({
    id: String(item._id),
    type: item.type,
    title: item.title,
    createdAt: new Date(item.createdAt).getTime(),
    updatedAt: new Date(item.updatedAt).getTime(),
    data: item.data || {},
  }));
}

// 2. Lưu mới hoặc Cập nhật tiếp mục lịch sử
export async function saveOrUpdateAiHistory(
  userId,
  { historyId, type, title, data },
) {
  // Nếu có historyId hợp lệ -> Cập nhật mục cũ và đẩy mốc thời gian lên mới nhất
  if (historyId && historyId.match(/^[0-9a-fA-F]{24}$/)) {
    const existing = await AiHistory.findOne({ _id: historyId, user: userId });
    if (existing) {
      if (title) existing.title = title.trim();
      existing.data = { ...existing.data, ...data };
      existing.updatedAt = new Date();
      await existing.save();
      return {
        id: String(existing._id),
        type: existing.type,
        title: existing.title,
        createdAt: new Date(existing.createdAt).getTime(),
        updatedAt: new Date(existing.updatedAt).getTime(),
        data: existing.data,
      };
    }
  }

  // Nếu tạo mới hoàn toàn
  const newItem = await AiHistory.create({
    user: userId,
    type,
    title: title ? title.trim() : "Nội dung AI mới",
    data: data || {},
  });

  return {
    id: String(newItem._id),
    type: newItem.type,
    title: newItem.title,
    createdAt: new Date(newItem.createdAt).getTime(),
    updatedAt: new Date(newItem.updatedAt).getTime(),
    data: newItem.data,
  };
}

// 3. Xóa 1 mục lịch sử
export async function deleteAiHistory(userId, historyId) {
  const deleted = await AiHistory.findOneAndDelete({
    _id: historyId,
    user: userId,
  });
  if (!deleted) throw new Error("HISTORY_NOT_FOUND");
  return true;
}

// 4. Xóa sạch toàn bộ lịch sử của sinh viên
export async function clearAllUserAiHistory(userId) {
  await AiHistory.deleteMany({ user: userId });
  return true;
}
