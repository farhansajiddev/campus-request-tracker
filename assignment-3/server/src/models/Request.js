// Request.js: the requests collection (was the requests table in Assignment 2).
// New in Assignment 3: an embedded `activity` timeline (created, edits, status changes, comments).
import mongoose from "mongoose";
import { BUILDINGS, CATEGORIES, PRIORITIES, ROOM_PATTERN, SLA_DAYS, STATUSES } from "../constants.js";
import { addDays, startOfDay } from "../utils/dates.js";
import { Counter } from "./Counter.js";

const activitySchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["created", "edited", "status", "comment"], required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    byName: { type: String, required: true },   // copied so the timeline still reads well if the user changes
    byRole: { type: String, required: true },
    text: { type: String, trim: true, maxlength: 300 },
    from: { type: String, enum: [...STATUSES, null] },
    to: { type: String, enum: [...STATUSES, null] },
    at: { type: Date, default: Date.now }
  },
  { _id: true }
);

const requestSchema = new mongoose.Schema(
  {
    code: { type: Number, unique: true },        // shown as REQ-1001, like Assignments 1 and 2
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 60 },
    category: { type: String, required: true, enum: CATEGORIES },
    building: { type: String, required: true, enum: BUILDINGS },
    room: { type: String, required: true, trim: true, match: ROOM_PATTERN },
    roomKey: { type: String },                   // lower-case room, for the duplicate rule
    priority: { type: String, required: true, enum: PRIORITIES },
    priorityRank: { type: Number },              // Urgent 0 ... Low 3, for sorting
    status: { type: String, enum: STATUSES, default: "Open" },
    isActive: { type: Boolean, default: true },  // true while not Resolved (used by the unique index)
    safety: { type: Boolean, default: false },
    description: { type: String, required: true, trim: true, minlength: 20, maxlength: 400 },
    visitDate: { type: Date, default: null },
    dueDate: { type: Date },
    resolvedAt: { type: Date, default: null },
    activity: { type: [activitySchema], default: [] }
  },
  { timestamps: true }
);

// Assigned rule, enforced by the database layer too:
//   safety hazard -> Urgent; target date from priority; one active request per room + category.
requestSchema.pre("validate", function applyRules() {
  if (this.safety) this.priority = "Urgent";
  if (this.room) this.roomKey = this.room.trim().toLowerCase();
  this.isActive = this.status !== "Resolved";
  this.priorityRank = ["Urgent", "High", "Medium", "Low"].indexOf(this.priority);
  const created = this.createdAt || new Date();
  if (SLA_DAYS[this.priority]) this.dueDate = addDays(startOfDay(created), SLA_DAYS[this.priority]);
});

// Give each new request the next number (REQ-1009, REQ-1010, ...)
requestSchema.pre("save", async function assignCode() {
  if (this.isNew && !this.code) {
    const counter = await Counter.findByIdAndUpdate(
      "requests",
      { $inc: { seq: 1 } },
      { returnDocument: "after", upsert: true }
    );
    this.code = 1000 + counter.seq;   // first request is REQ-1001
  }
});

// The database itself refuses a second active request for the same building + category + room
requestSchema.index(
  { building: 1, category: 1, roomKey: 1 },
  { unique: true, partialFilterExpression: { isActive: true }, name: "one_active_request_per_room_category" }
);
requestSchema.index({ status: 1, dueDate: 1 });

export const Request = mongoose.model("Request", requestSchema);
