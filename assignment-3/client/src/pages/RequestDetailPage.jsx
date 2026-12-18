// RequestDetailPage.jsx: one request with its activity timeline, comments, and the actions
// this user is allowed (edit/delete for the owner while Open, status for staff).
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../lib/api.js";
import { dueNote, formatDate } from "../lib/format.js";
import { useApp } from "../context/AppContext.jsx";
import { RequestBadges } from "../components/Badges.jsx";
import RequestForm from "../components/RequestForm.jsx";
import StatusControl from "../components/StatusControl.jsx";
import { CommentForm, Timeline } from "../components/Timeline.jsx";
import { Alert, ErrorState, LoadingState } from "../components/States.jsx";

export default function RequestDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useApp();
  const [state, setState] = useState({ status: "loading", request: null, error: "", code: 0 });
  const [editing, setEditing] = useState(false);
  const [actionError, setActionError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setState(s => ({ ...s, status: "loading", error: "" }));
    try {
      const { data } = await api(`/requests/${id}`);
      setState({ status: "ready", request: data, error: "", code: 200 });
    } catch (err) {
      setState({ status: "error", request: null, error: err.message, code: err.status });
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const update = request => setState(s => ({ ...s, request }));

  async function handleDelete() {
    const r = state.request;
    if (!window.confirm(`Delete ${r.code} "${r.title}"? This cannot be undone.`)) return;
    setActionError("");
    setDeleting(true);
    try {
      await api(`/requests/${r.id}`, { method: "DELETE" });
      showToast(`${r.code} deleted`);
      navigate("/", { replace: true });
    } catch (err) {
      setActionError(err.message);
      setDeleting(false);
    }
  }

  if (state.status === "loading" && !state.request) {
    return <main id="main" className="container detail-page"><LoadingState label="Loading request…" /></main>;
  }
  if (state.status === "error") {
    return (
      <main id="main" className="container detail-page">
        <p><Link to="/">← Back to dashboard</Link></p>
        <ErrorState message={state.code === 404 ? "This request does not exist, or it was deleted." : state.error}
                    onRetry={state.code === 404 ? undefined : load} />
      </main>
    );
  }

  const r = state.request;
  const p = r.permissions;

  return (
    <main id="main" className="container detail-page">
      <p className="back-link"><Link to="/">← Back to dashboard</Link></p>

      <div className="detail-grid">
        <article className={`panel detail-main${r.isOverdue ? " is-overdue" : ""}`} aria-labelledby="detail-title">
          <div className="card-top">
            <span className="card-id">{r.code}</span>
            <RequestBadges request={r} />
          </div>

          {editing ? (
            <>
              <h1 id="detail-title" className="detail-title">Edit {r.code}</h1>
              <RequestForm initial={r} onSaved={data => { update(data); setEditing(false); }} onCancel={() => setEditing(false)} />
            </>
          ) : (
            <>
              <h1 id="detail-title" className="detail-title">{r.title}</h1>
              <p className="card-where">{r.category} · {r.building}, {r.room}</p>
              <p className="detail-desc">{r.description}</p>
              <dl className="card-meta detail-meta">
                <div><dt>Reported</dt><dd>{formatDate(r.createdDate)} by {r.reporter?.name}</dd></div>
                <div className={r.isOverdue ? "meta-overdue" : ""}><dt>Target</dt><dd>{formatDate(r.dueDate)} ({dueNote(r.daysLeft)})</dd></div>
                {r.visitDate && <div><dt>Visit</dt><dd>{formatDate(r.visitDate)}</dd></div>}
              </dl>

              {(p.canEdit || p.canDelete) && (
                <div className="card-actions">
                  {p.canEdit && <button type="button" className="btn btn-small btn-ghost" onClick={() => setEditing(true)}>Edit</button>}
                  {p.canDelete && (
                    <button type="button" className="btn btn-small btn-danger" onClick={handleDelete} disabled={deleting}>
                      {deleting ? "Deleting…" : "Delete"}
                    </button>
                  )}
                </div>
              )}
              {p.isMine && !p.canEdit && (
                <p className="hint">Work has started on this request, so it can no longer be edited. Add a comment instead.</p>
              )}
              <Alert type="error">{actionError}</Alert>
            </>
          )}
        </article>

        <aside className="panel detail-side" aria-labelledby="activity-title">
          {p.canChangeStatus && <StatusControl key={r.status} request={r} onChanged={update} />}
          <h2 id="activity-title">Activity</h2>
          <Timeline activity={r.activity} />
          {p.canComment
            ? <CommentForm requestId={r.id} onAdded={update} />
            : <p className="hint">Only the person who reported this request and facilities staff can comment.</p>}
        </aside>
      </div>
    </main>
  );
}
