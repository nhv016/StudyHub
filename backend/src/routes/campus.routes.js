import { readFileSync } from "node:fs";
import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth } from "../middleware/auth.js";
import User from "../models/User.js";

// Ranh giới way 165716609 © OpenStreetMap contributors (ODbL).
const boundary = JSON.parse(
  readFileSync(new URL("../config/campus-boundary.json", import.meta.url)),
);
const ring = boundary.coordinates[0];
const metersPerLatitudeDegree = 111_195;
const metersPerLongitudeDegree =
  metersPerLatitudeDegree * Math.cos((ring[0][1] * Math.PI) / 180);
const preciseAccuracyLimit = 80;
const campusAccuracyLimit = 150;
const router = Router();
const presenceLifetime = 75_000;
const point = { lat: Number, lng: Number };
const expiration = { type: Date, required: true, expires: 0 };
const Presence = mongoose.model(
  "CampusPresence",
  new mongoose.Schema({
    _id: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    ...point,
    expiresAt: expiration,
  }),
);
const Meeting = mongoose.model(
  "CampusMeeting",
  new mongoose.Schema({
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    ...point,
    place: { type: String, required: true, maxlength: 100 },
    description: { type: String, required: true, maxlength: 400 },
    startsAt: { type: Date, required: true },
    expiresAt: Date, // Điểm hẹn cũ có thể còn mốc hết hạn.
  }),
);

function insideCampus(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x, y] = ring[i];
    const [previousX, previousY] = ring[j];
    if (
      y > lat !== previousY > lat &&
      lng < ((previousX - x) * (lat - y)) / (previousY - y) + x
    )
      inside = !inside;
  }
  return inside;
}

function distanceToCampusEdge(lat, lng) {
  let distance = Infinity;
  for (let i = 1; i < ring.length; i++) {
    const [startLng, startLat] = ring[i - 1];
    const [endLng, endLat] = ring[i];
    const x = (lng - startLng) * metersPerLongitudeDegree;
    const y = (lat - startLat) * metersPerLatitudeDegree;
    const dx = (endLng - startLng) * metersPerLongitudeDegree;
    const dy = (endLat - startLat) * metersPerLatitudeDegree;
    const lengthSquared = dx * dx + dy * dy;
    const alongEdge = lengthSquared
      ? Math.max(0, Math.min(1, (x * dx + y * dy) / lengthSquared))
      : 0;
    distance = Math.min(
      distance,
      Math.hypot(x - alongEdge * dx, y - alongEdge * dy),
    );
  }
  return distance;
}

function classifyPosition(lat, lng, accuracy) {
  if (
    !Number.isFinite(lat) ||
    Math.abs(lat) > 90 ||
    !Number.isFinite(lng) ||
    Math.abs(lng) > 180 ||
    !Number.isFinite(accuracy) ||
    accuracy < 0
  )
    return "uncertain";

  const inside = insideCampus(lat, lng);
  if (inside && accuracy <= preciseAccuracyLimit) return "inside";
  if (inside && accuracy > campusAccuracyLimit) return "uncertain";
  // Với mẫu kém chính xác hơn, vùng sai số phải nằm trọn một phía của ranh giới.
  if (distanceToCampusEdge(lat, lng) <= accuracy) return "uncertain";
  return inside ? "inside" : "outside";
}

function approximateLocation(lat, lng) {
  // Chỉ ghi tọa độ làm tròn theo ô khoảng 45 m.
  const step = 0.0004;
  const y = Math.round(lat / step);
  const x = Math.round(lng / step);
  return [0, -1, 1]
    .flatMap((dy) =>
      [0, -1, 1].map((dx) => ({
        lat: (y + dy) * step,
        lng: (x + dx) * step,
      })),
    )
    .find((candidate) => insideCampus(candidate.lat, candidate.lng));
}

router.get("/boundary", (_req, res) => res.json(boundary));

router.use(requireAuth, async (req, res, next) => {
  try {
    if (
      !(await User.exists({ _id: req.auth.sub, status: { $ne: "suspended" } }))
    ) {
      return res
        .status(403)
        .json({ message: "Tài khoản không thể sử dụng bản đồ." });
    }
    next();
  } catch (error) {
    next(error);
  }
});

router.get("/", async (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store");
    const now = new Date();
    const valid = { expiresAt: { $gt: now } };
    const [ownPresence, meetings] = await Promise.all([
      Presence.exists({ _id: req.auth.sub, ...valid }),
      Meeting.find({
        $or: [{ owner: req.auth.sub }, { startsAt: { $gt: now } }],
      })
        .sort({ startsAt: 1 })
        .populate("owner", "name status")
        .lean(),
    ]);
    const people = ownPresence
      ? await Presence.find(valid).populate("_id", "name status").lean()
      : [];
    res.json({
      people: people
        .filter(({ _id }) => _id && _id.status !== "suspended")
        .map(({ _id, lat, lng }) => ({
          id: _id._id,
          name: _id.name,
          lat,
          lng,
        })),
      meetings: meetings
        .filter(({ owner }) => owner && owner.status !== "suspended")
        .map(({ _id, owner, lat, lng, place, description, startsAt }) => ({
          id: _id,
          owner: owner.name,
          mine: owner._id.equals(req.auth.sub),
          lat,
          lng,
          place,
          description,
          startsAt,
        })),
    });
  } catch (error) {
    next(error);
  }
});

router.put("/presence", async (req, res, next) => {
  try {
    const { lat, lng, accuracy } = req.body ?? {};
    const status = classifyPosition(lat, lng, accuracy);
    const location = status === "inside" && approximateLocation(lat, lng);
    if (!location) {
      await Presence.deleteOne({ _id: req.auth.sub });
      return res.json({
        visible: false,
        status: status === "inside" ? "uncertain" : status,
      });
    }
    await Presence.updateOne(
      { _id: req.auth.sub },
      {
        $set: {
          ...location,
          expiresAt: new Date(Date.now() + presenceLifetime),
        },
      },
      { upsert: true },
    );
    res.json({
      visible: true,
      status,
      location,
      expiresInMs: presenceLifetime,
    });
  } catch (error) {
    next(error);
  }
});

router.delete("/presence", async (req, res, next) => {
  try {
    await Presence.deleteOne({ _id: req.auth.sub });
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

function validateMeeting(req, res, next) {
  const { lat, lng, place, description, startsAt } = req.body ?? {};
  const start = new Date(startsAt);
  if (
    !insideCampus(lat, lng) ||
    typeof startsAt !== "string" ||
    !Number.isFinite(start.getTime()) ||
    start <= new Date() ||
    typeof place !== "string" ||
    !place.trim() ||
    typeof description !== "string" ||
    !description.trim()
  ) {
    return res
      .status(400)
      .json({
        message:
          "Chọn điểm trong Khu II, nhập địa điểm, nội dung và giờ hẹn sắp tới.",
      });
  }
  res.locals.meeting = {
    lat,
    lng,
    place: place.trim(),
    description: description.trim(),
    startsAt: start,
  };
  next();
}

router.post("/meetings", validateMeeting, async (req, res, next) => {
  try {
    const meeting = await Meeting.create({
      ...res.locals.meeting,
      owner: req.auth.sub,
    });
    res.status(201).json({ id: meeting.id });
  } catch (error) {
    next(error);
  }
});

router.patch("/meetings/:id", validateMeeting, async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id))
      return res.sendStatus(404);
    const result = await Meeting.updateOne(
      { _id: req.params.id, owner: req.auth.sub },
      { $set: res.locals.meeting, $unset: { expiresAt: 1 } },
      { runValidators: true },
    );
    if (!result.matchedCount) return res.sendStatus(404);
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

router.delete("/meetings/:id", async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id))
      return res.sendStatus(404);
    const result = await Meeting.deleteOne({
      _id: req.params.id,
      owner: req.auth.sub,
    });
    if (!result.deletedCount) return res.sendStatus(404);
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

export default router;
