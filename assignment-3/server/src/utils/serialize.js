// serialize.js: turn a request document into the JSON the client receives (for one user).
import { canChangeStatus, canComment, canDelete, canEdit, ownsRequest } from "./permissions.js";
import { daysBetween, toISODate } from "./dates.js";

export function requestToJSON(doc, user, { withActivity = false } = {}) {
  const resolved = doc.status === "Resolved";
  const today = new Date();
  const daysLeft = resolved ? null : daysBetween(today, doc.dueDate);

  const json = {
    id: doc._id.toString(),
    code: `REQ-${doc.code}`,
    title: doc.title,
    category: doc.category,
    building: doc.building,
    room: doc.room,
    priority: doc.priority,
    status: doc.status,
    safety: doc.safety,
    description: doc.description,
    visitDate: doc.visitDate ? toISODate(doc.visitDate) : null,
    reporter: doc.owner?.name ? { id: doc.owner._id.toString(), name: doc.owner.name } : null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    createdDate: toISODate(doc.createdAt),
    dueDate: toISODate(doc.dueDate),
    daysLeft,
    isOverdue: !resolved && daysLeft < 0,
    resolvedAt: doc.resolvedAt,
    commentCount: doc.activity.filter(a => a.type === "comment").length,
    permissions: {
      isMine: ownsRequest(user, doc),
      canEdit: canEdit(user, doc),
      canDelete: canDelete(user, doc),
      canChangeStatus: canChangeStatus(user),
      canComment: canComment(user, doc)
    }
  };

  if (withActivity) {
    json.activity = doc.activity.map(a => ({
      id: a._id.toString(),
      type: a.type,
      by: { id: a.by.toString(), name: a.byName, role: a.byRole },
      text: a.text ?? null,
      from: a.from ?? null,
      to: a.to ?? null,
      at: a.at
    }));
  }
  return json;
}
