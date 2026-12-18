// Timeline.jsx: the activity history of a request, plus the comment box (new in Assignment 3).
import { useState } from "react";
import { api } from "../lib/api.js";
import { formatDateTime } from "../lib/format.js";
import { useApp } from "../context/AppContext.jsx";

function describe(entry) {
  switch (entry.type) {
    case "created": return "reported this request";
    case "edited": return entry.text ? entry.text.toLowerCase() : "edited the request";
    case "status": return `changed status from ${entry.from} to ${entry.to}`;
    default: return "commented";
  }
}

export function Timeline({ activity }) {
  return (
    <ol className="timeline">
      {activity.map(entry => (
        <li key={entry.id} className={`timeline-item timeline-${entry.type}`}>
          <p className="timeline-head">
            <strong>{entry.by.name}</strong>
            {entry.by.role === "staff" && <span className="badge badge-staff">Staff</span>}{" "}
            {describe(entry)}
            <time dateTime={entry.at} className="timeline-time">{formatDateTime(entry.at)}</time>
          </p>
          {(entry.type === "comment" || entry.type === "status") && entry.text && (
            <p className="timeline-text">{entry.text}</p>
          )}
        </li>
      ))}
    </ol>
  );
}

export function CommentForm({ requestId, onAdded }) {
  const { showToast } = useApp();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const { data } = await api(`/requests/${requestId}/comments`, { method: "POST", body: { text } });
      setText("");
      showToast("Comment added");
      onAdded(data);
    } catch (err) {
      setError(err.fields?.text || err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="comment-form" onSubmit={handleSubmit}>
      <label htmlFor="comment-text">Add a comment</label>
      <textarea id="comment-text" rows={3} maxLength={300} value={text}
                aria-invalid={error ? true : undefined} aria-describedby={error ? "comment-error" : "comment-help"}
                onChange={e => { setText(e.target.value); setError(""); }} />
      <small id="comment-help" className="help">{text.trim().length} / 300 characters</small>
      {error && <small id="comment-error" className="field-error">{error}</small>}
      <button type="submit" className="btn btn-small btn-primary" disabled={saving || text.trim().length < 2}>
        {saving ? "Posting…" : "Post comment"}
      </button>
    </form>
  );
}
