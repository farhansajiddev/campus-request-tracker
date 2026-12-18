// routes/requests.js: REST API for maintenance requests.
//
//   GET    /api/requests                list, with search, filters, sort and pages
//   GET    /api/requests/summary        counts for the summary view
//   GET    /api/requests/:id            one request, with its activity timeline
//   POST   /api/requests                create                        (any logged-in user)
//   PATCH  /api/requests/:id            edit details                  (owner, while Open)
//   PATCH  /api/requests/:id/status     change status                 (staff)
//   POST   /api/requests/:id/comments   add a comment                 (owner or staff)   ← new feature
//   DELETE /api/requests/:id            delete                        (owner while Open, or staff)
import { Router } from "express";
import mongoose from "mongoose";
import { BUILDINGS, CATEGORIES, PRIORITIES, STATUSES } from "../constants.js";
import { Request } from "../models/Request.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { badRequest, conflict, forbidden, notFound, unprocessable } from "../utils/httpError.js";
import { canComment, canDelete, canEdit, isStaff, ownsRequest } from "../utils/permissions.js";
import { requestToJSON } from "../utils/serialize.js";
import { startOfDay } from "../utils/dates.js";
import { validateComment, validateRequestInput, validateStatus } from "../utils/validate.js";

export const requestsRouter = Router();
requestsRouter.use(requireAuth); // every route below needs a logged-in user

const SORTS = {
  newest: { createdAt: -1, code: -1 },
  oldest: { createdAt: 1, code: 1 },
  priority: { isActive: -1, priorityRank: 1, dueDate: 1 },
  due: { isActive: -1, dueDate: 1, priorityRank: 1 }
};

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hasErrors = errors => Object.keys(errors).length > 0;
const activityBy = user => ({ by: user._id, byName: user.name, byRole: user.role });

/** Look up the request in the URL (404 if it does not exist). */
requestsRouter.param("id", async (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) throw badRequest("The request id is not valid.");
  const doc = await Request.findById(id).populate("owner", "name");
  if (!doc) throw notFound("Request not found.");
  req.doc = doc;
  next();
});

/** The duplicate rule: one active request per building + category + room. */
async function findDuplicate({ building, category, room }, ignoreId) {
  return Request.findOne({
    isActive: true,
    building,
    category,
    roomKey: room.trim().toLowerCase(),
    ...(ignoreId && { _id: { $ne: ignoreId } })
  }).select("code room status");
}

function duplicateError(dup, data) {
  return conflict(
    `REQ-${dup.code} already covers ${data.category} in ${data.building}, ${dup.room} and is still ${dup.status.toLowerCase()}. Please follow that request instead.`,
    { duplicateId: dup._id.toString(), duplicateCode: `REQ-${dup.code}` }
  );
}

/* ---------- Read ---------- */

/** Build a MongoDB filter from the query string, rejecting values that are not allowed. */
function buildListQuery(query, user) {
  const errors = {};
  const filter = {};
  const pick = (name, allowed) => {
    const value = query[name];
    if (value === undefined || value === "" || value === "all") return;
    if (typeof value !== "string" || !allowed.includes(value)) errors[name] = `Unknown ${name}.`;
    else filter[name] = value;
  };
  pick("status", STATUSES);
  pick("category", CATEGORIES);
  pick("priority", PRIORITIES);
  pick("building", BUILDINGS);

  if (query.mine === "true") filter.owner = user._id;
  if (query.overdue === "true") {
    filter.isActive = true;
    filter.dueDate = { $lt: startOfDay() };
  }

  if (query.q !== undefined && query.q !== "") {
    if (typeof query.q !== "string" || query.q.length > 60) {
      errors.q = "Search must be up to 60 characters.";
    } else {
      const term = query.q.trim();
      const codeMatch = term.match(/^(?:req-?)?(\d{4,})$/i);
      const pattern = new RegExp(escapeRegex(term), "i");
      filter.$or = [{ title: pattern }, { description: pattern }, { room: pattern }];
      if (codeMatch) filter.$or.push({ code: Number(codeMatch[1]) });
    }
  }

  const sort = query.sort ?? "newest";
  if (!SORTS[sort]) errors.sort = "Sort must be newest, oldest, priority or due.";

  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 50 : Number(query.limit);
  if (!Number.isInteger(page) || page < 1) errors.page = "Page must be a whole number from 1.";
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) errors.limit = "Limit must be between 1 and 100.";

  if (hasErrors(errors)) throw badRequest("Some search options are not valid.", { fields: errors });
  return { filter, sort: SORTS[sort], page, limit };
}

requestsRouter.get("/", async (req, res) => {
  const { filter, sort, page, limit } = buildListQuery(req.query, req.user);
  const [docs, total] = await Promise.all([
    Request.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).populate("owner", "name"),
    Request.countDocuments(filter)
  ]);
  res.json({
    ok: true,
    data: docs.map(doc => requestToJSON(doc, req.user)),
    meta: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) }
  });
});

/** Summary view: counts by status, overdue, per category and building, and resolution time. */
requestsRouter.get("/summary", async (req, res) => {
  const today = startOfDay();
  const [result] = await Request.aggregate([
    {
      $facet: {
        byStatus: [{ $group: { _id: "$status", n: { $sum: 1 } } }],
        overdue: [{ $match: { isActive: true, dueDate: { $lt: today } } }, { $count: "n" }],
        byCategory: [{ $match: { isActive: true } }, { $group: { _id: "$category", n: { $sum: 1 } } }, { $sort: { n: -1, _id: 1 } }],
        byBuilding: [{ $match: { isActive: true } }, { $group: { _id: "$building", n: { $sum: 1 } } }, { $sort: { n: -1, _id: 1 } }],
        mine: [{ $match: { owner: req.user._id } }, { $group: { _id: "$status", n: { $sum: 1 } } }],
        resolution: [
          { $match: { status: "Resolved", resolvedAt: { $ne: null } } },
          { $group: { _id: null, avgMs: { $avg: { $subtract: ["$resolvedAt", "$createdAt"] } }, n: { $sum: 1 } } }
        ]
      }
    }
  ]);

  const toMap = rows => Object.fromEntries(rows.map(r => [r._id, r.n]));
  const byStatus = { Open: 0, "In progress": 0, Resolved: 0, ...toMap(result.byStatus) };
  const mine = { Open: 0, "In progress": 0, Resolved: 0, ...toMap(result.mine) };
  const resolution = result.resolution[0];

  res.json({
    ok: true,
    data: {
      total: Object.values(byStatus).reduce((a, b) => a + b, 0),
      byStatus,
      overdue: result.overdue[0]?.n ?? 0,
      unresolvedByCategory: result.byCategory.map(r => ({ category: r._id, count: r.n })),
      unresolvedByBuilding: result.byBuilding.map(r => ({ building: r._id, count: r.n })),
      mine,
      averageResolutionDays: resolution ? Math.round((resolution.avgMs / 86_400_000) * 10) / 10 : null
    }
  });
});

requestsRouter.get("/:id", (req, res) => {
  res.json({ ok: true, data: requestToJSON(req.doc, req.user, { withActivity: true }) });
});

/* ---------- Create ---------- */

requestsRouter.post("/", async (req, res) => {
  const { data, errors } = validateRequestInput(req.body);
  if (hasErrors(errors)) throw unprocessable(errors);

  const dup = await findDuplicate(data);
  if (dup) throw duplicateError(dup, data);

  const doc = await Request.create({
    ...data,
    owner: req.user._id,
    activity: [{ type: "created", ...activityBy(req.user) }]
  });
  await doc.populate("owner", "name");
  res.status(201).location(`/api/requests/${doc._id}`).json({ ok: true, data: requestToJSON(doc, req.user, { withActivity: true }) });
});

/* ---------- Update ---------- */

const EDITABLE = ["title", "category", "building", "room", "priority", "safety", "description", "visitDate"];

requestsRouter.patch("/:id", async (req, res) => {
  const doc = req.doc;
  if (!canEdit(req.user, doc)) {
    throw forbidden(ownsRequest(req.user, doc)
      ? "You can only edit a request while it is still Open."
      : "You can only edit requests that you reported.");
  }
  if (req.body && "status" in req.body) {
    throw badRequest("Use PATCH /api/requests/:id/status to change the status.");
  }

  const { data, errors } = validateRequestInput(req.body);
  if (hasErrors(errors)) throw unprocessable(errors);

  const dup = await findDuplicate(data, doc._id);
  if (dup) throw duplicateError(dup, data);

  const changed = EDITABLE.filter(key => {
    const before = doc[key] instanceof Date ? doc[key].getTime() : doc[key];
    const after = data[key] instanceof Date ? data[key].getTime() : data[key];
    return before !== after;
  });
  if (changed.length) {
    Object.assign(doc, data);
    doc.activity.push({ type: "edited", text: `Changed ${changed.join(", ")}`, ...activityBy(req.user) });
    await doc.save();
  }
  res.json({ ok: true, data: requestToJSON(doc, req.user, { withActivity: true }) });
});

requestsRouter.patch("/:id/status", requireRole("staff"), async (req, res) => {
  const doc = req.doc;
  const status = req.body?.status;
  const error = validateStatus(status);
  if (error) throw unprocessable({ status: error });
  if (status === doc.status) throw conflict(`REQ-${doc.code} is already ${status}.`);

  // Reopening must not break the one-active-request rule
  if (doc.status === "Resolved") {
    const dup = await findDuplicate(doc, doc._id);
    if (dup) throw duplicateError(dup, doc);
  }

  const note = validateComment(req.body?.note ?? "");
  const from = doc.status;
  doc.status = status;
  doc.resolvedAt = status === "Resolved" ? new Date() : null;
  doc.activity.push({
    type: "status", from, to: status,
    text: note.error ? undefined : note.comment,
    ...activityBy(req.user)
  });
  await doc.save();
  res.json({ ok: true, data: requestToJSON(doc, req.user, { withActivity: true }) });
});

/* ---------- New feature: comments on the activity timeline ---------- */

requestsRouter.post("/:id/comments", async (req, res) => {
  const doc = req.doc;
  if (!canComment(req.user, doc)) {
    throw forbidden("Only the person who reported this request and facilities staff can comment.");
  }
  const { comment, error } = validateComment(req.body?.text);
  if (error) throw unprocessable({ text: error });

  doc.activity.push({ type: "comment", text: comment, ...activityBy(req.user) });
  await doc.save();
  res.status(201).json({ ok: true, data: requestToJSON(doc, req.user, { withActivity: true }) });
});

/* ---------- Delete ---------- */

requestsRouter.delete("/:id", async (req, res) => {
  if (!canDelete(req.user, req.doc)) {
    throw forbidden(isStaff(req.user) ? "Not allowed." : "You can only delete your own requests while they are Open.");
  }
  await req.doc.deleteOne();
  res.status(204).end();
});
