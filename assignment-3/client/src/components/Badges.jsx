// Badges.jsx: small coloured labels used on cards and the detail page.
import { slug } from "../lib/format.js";

export const PriorityBadge = ({ priority }) => <span className={`badge priority-${slug(priority)}`}>{priority}</span>;

export const StatusBadge = ({ status }) => <span className={`badge status-${slug(status)}`}>{status}</span>;

export function RequestBadges({ request }) {
  return (
    <div className="badges">
      <PriorityBadge priority={request.priority} />
      <StatusBadge status={request.status} />
      {request.safety && <span className="badge badge-safety">Safety</span>}
      {request.permissions.isMine && <span className="badge badge-mine">Yours</span>}
    </div>
  );
}
