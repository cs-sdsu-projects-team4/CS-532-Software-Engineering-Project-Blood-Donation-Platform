// Shapes mirror the Go backend audit contract (backend/internal/http/admin.go).

export interface ActivityLog {
  id: number;
  actor_user_id: number | null;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  metadata?: unknown;
  created_at: string;
}
