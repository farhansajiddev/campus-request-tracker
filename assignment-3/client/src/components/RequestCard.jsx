// RequestCard.jsx: one request in the tracker list.
import { Link } from "react-router-dom";
import { dueNote, formatDate } from "../lib/format.js";
import { RequestBadges } from "./Badges.jsx";

export default function RequestCard({ request: r }) {
  const classes = ["card", r.isOverdue && "is-overdue", r.status === "Resolved" && "is-resolved"].filter(Boolean).join(" ");
  return (
    <li className={classes}>
      <div className="card-top">
        <span className="card-id">{r.code}</span>
        <RequestBadges request={r} />
      </div>
      <h3 className="card-title">
        <Link to={`/requests/${r.id}`} className="card-link">{r.title}</Link>
      </h3>
      <p className="card-where">{r.category} · {r.building}, {r.room}</p>
      <p className="card-desc">{r.description}</p>
      <dl className="card-meta">
        <div><dt>Reported</dt><dd>{formatDate(r.createdDate)} by {r.reporter?.name ?? "unknown"}</dd></div>
        <div className={r.isOverdue ? "meta-overdue" : ""}>
          <dt>Target</dt><dd>{formatDate(r.dueDate)} ({dueNote(r.daysLeft)})</dd>
        </div>
        {r.commentCount > 0 && <div><dt>Comments</dt><dd>{r.commentCount}</dd></div>}
      </dl>
    </li>
  );
}
