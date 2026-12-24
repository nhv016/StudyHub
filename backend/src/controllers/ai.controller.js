import * as aiService from "../services/ai.service.js";

export async function chat(req, res, next) {
  try {
    const { text, documentContext, messages } = req.body;
    const reply = await aiService.chatWithAI({
      text,
      documentContext,
      messages,
    });
    res.json({ reply });
  } catch (error) {
    if (error.message === "AI_DISABLED")
      return res.status(503).json({ message: "Trợ lý AI đang tạm tắt." });
    next(error);
  }
}

export async function summarize(req, res, next) {
  try {
    if (typeof req.body.text !== "string" || req.body.text.trim().length < 40) {
      return res
        .status(400)
        .json({ message: "Vui lòng cung cấp tài liệu có ít nhất 40 ký tự." });
    }
    const summary = await aiService.summarizeText(req.body.text);
    res.json({ summary });
  } catch (error) {
    if (error.message === "AI_DISABLED")
      return res.status(503).json({ message: "Trợ lý AI đang tạm tắt." });
    if (error.status === 429) {
      return res.status(503).json({
        message: "Groq Free tier đang vượt hạn mức. Vui lòng đợi rồi thử lại.",
      });
    }
    next(error);
  }
}

export async function quiz(req, res, next) {
  try {
    if (typeof req.body.text !== "string" || req.body.text.trim().length < 40) {
      return res
        .status(400)
        .json({ message: "Vui lòng cung cấp tài liệu có ít nhất 40 ký tự." });
    }
    const questions = await aiService.generateQuiz(
      req.body.text,
      req.body.count,
    );
    res.json({ questions });
  } catch (error) {
    if (error.message === "AI_DISABLED")
      return res.status(503).json({ message: "Trợ lý AI đang tạm tắt." });
    if (error.status === 429) {
      return res.status(503).json({
        message: "Groq Free tier đang vượt hạn mức. Vui lòng đợi rồi thử lại.",
      });
    }
    if (error.code === "QUIZ_INCOMPLETE") {
      return res.status(502).json({ message: error.message });
    }
    if (
      error instanceof SyntaxError ||
      error.message?.includes("định dạng câu hỏi")
    ) {
      return res
        .status(502)
        .json({ message: "AI trả về dữ liệu không hợp lệ. Vui lòng thử lại." });
    }
    next(error);
  }
}

// Lấy lịch sử AI của user
export async function getHistory(req, res, next) {
  try {
    const history = await aiService.getUserAiHistory(req.auth.sub, req.query);
    res.json(history);
  } catch (error) {
    next(error);
  }
}

// Lưu hoặc cập nhật lịch sử AI
export async function saveHistory(req, res, next) {
  try {
    const { historyId, type, title, data } = req.body;
    if (!type) {
      return res
        .status(400)
        .json({ message: "Thiếu loại chức năng AI (type)." });
    }
    const result = await aiService.saveOrUpdateAiHistory(req.auth.sub, {
      historyId,
      type,
      title,
      data,
    });
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

// Xóa 1 mục
export async function deleteHistory(req, res, next) {
  try {
    await aiService.deleteAiHistory(req.auth.sub, req.params.id);
    res.json({ message: "Đã xóa mục lịch sử thành công." });
  } catch (error) {
    if (error.message === "HISTORY_NOT_FOUND") {
      return res.status(404).json({ message: "Không tìm thấy mục lịch sử." });
    }
    next(error);
  }
}

// Xóa tất cả
export async function clearAllHistory(req, res, next) {
  try {
    await aiService.clearAllUserAiHistory(req.auth.sub);
    res.json({ message: "Đã xóa toàn bộ lịch sử thành công." });
  } catch (error) {
    next(error);
  }
}
