import * as interactionService from "../services/interaction.service.js";

export async function getSaved(req, res, next) {
  try {
    const result = await interactionService.getSavedItems(req.auth.sub);
    return res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function handleInteraction(req, res, next) {
  try {
    const { targetType, id, action } = req.params;

    if (
      !["post", "document"].includes(targetType) ||
      !["like", "save"].includes(action)
    ) {
      return res
        .status(400)
        .json({ message: "Loại tương tác hoặc hành động không hợp lệ." });
    }

    const result = await interactionService.toggleInteraction(
      req.auth.sub,
      targetType,
      id,
      action,
    );

    return res.json(result);
  } catch (error) {
    if (error.message === "ITEM_NOT_FOUND") {
      return res.status(404).json({ message: "Không tìm thấy nội dung." });
    }
    next(error);
  }
}
