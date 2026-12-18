// permissions.js: who may do what (same rules as Assignment 2, plus comments).

export const isStaff = user => user?.role === "staff";

export const ownsRequest = (user, request) =>
  String(request.owner?._id ?? request.owner) === String(user._id);

/** Owners edit their own request, only while it is still Open. */
export const canEdit = (user, request) => ownsRequest(user, request) && request.status === "Open";

/** Owners delete while Open; staff delete anything. */
export const canDelete = (user, request) => isStaff(user) || canEdit(user, request);

/** Only facilities staff move requests through the workflow. */
export const canChangeStatus = user => isStaff(user);

/** New in Assignment 3: the owner and staff can comment on a request. */
export const canComment = (user, request) => isStaff(user) || ownsRequest(user, request);
