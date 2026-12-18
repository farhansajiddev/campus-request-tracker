// StatusControl.jsx: staff-only control to move a request through the workflow, with an optional note.
import { useState } from "react";
import { api } from "../lib/api.js";
import { useApp } from "../context/AppContext.jsx";

export default function StatusControl({ request, onChanged }) {
  const { meta, showToast } = useApp();
  const choices = meta.statuses.filter(s => s !== request.status);
  const [status, setStatus] = useState(choices[0]);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const { data } = await api(`/requests/${request.id}/status`, { method: "PATCH", body: { status, note } });
      setNote("");
      showToast(`${data.code} is now ${data.status}`);
      onChanged(data);
      setStatus(meta.statuses.find(s => s !== data.status));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="status-control" onSubmit={handleSubmit}>
      <h3>Update status <span className="badge badge-staff">Staff</span></h3>
      <div className="status-row">
        <div className="field">
          <label htmlFor="new-status">New status</label>
          <select id="new-status" value={status} onChange={e => setStatus(e.target.value)}>
            {choices.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="status-note">Note (optional)</label>
          <input id="status-note" type="text" maxLength={300} value={note} onChange={e => setNote(e.target.value)}
                 placeholder="e.g. Electrician booked" />
        </div>
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <button type="submit" className="btn btn-small btn-primary" disabled={saving}>{saving ? "Saving…" : "Update status"}</button>
    </form>
  );
}
