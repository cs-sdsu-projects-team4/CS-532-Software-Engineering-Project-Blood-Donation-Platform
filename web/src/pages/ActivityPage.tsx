import { useCallback } from "react";
import { useAsync } from "../hooks/useAsync";
import { formatDateTime } from "../lib/format";
import { listActivity } from "../lib/admin-api";
import type { ActivityLog } from "../types/activity";

const RECENT_LIMIT = 100;

function actorLabel(log: ActivityLog): string {
  return log.actor_user_id != null ? `User #${log.actor_user_id}` : "System";
}

function entityLabel(log: ActivityLog): string {
  if (!log.entity_type) {
    return "—";
  }
  return log.entity_id != null
    ? `${log.entity_type} #${log.entity_id}`
    : log.entity_type;
}

export default function ActivityPage() {
  const load = useCallback(() => listActivity(RECENT_LIMIT), []);
  const { data, error, loading, reload } = useAsync(load);

  return (
    <section>
      <h1 className="text-2xl font-semibold">Activity log</h1>
      <p className="mt-1 text-sm text-gray-500">
        The {RECENT_LIMIT} most recent actions across the platform, newest
        first.
      </p>

      {loading && (
        <p className="mt-6 text-gray-500" role="status">
          Loading…
        </p>
      )}

      {error && !loading && (
        <div className="mt-6 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}{" "}
          <button
            type="button"
            onClick={reload}
            className="font-medium underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && data && data.length === 0 && (
        <p className="mt-6 text-gray-500">No activity recorded yet.</p>
      )}

      {!loading && !error && data && data.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 font-medium">Time</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Actor</th>
                <th className="px-4 py-3 font-medium">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.map((log) => (
                <tr key={log.id} className="hover:bg-gray-50">
                  <td className="whitespace-nowrap px-4 py-3 text-gray-500">
                    {formatDateTime(log.created_at)}
                  </td>
                  <td className="px-4 py-3">
                    <code className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-800">
                      {log.action}
                    </code>
                  </td>
                  <td className="px-4 py-3">{actorLabel(log)}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {entityLabel(log)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
