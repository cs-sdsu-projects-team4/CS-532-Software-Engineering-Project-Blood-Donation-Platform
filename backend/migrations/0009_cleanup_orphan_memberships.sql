-- 0009_cleanup_orphan_memberships: one-time cleanup of stale clinic staff.
--
-- Before the account-deletion fix, a staff member who deleted their own account
-- was soft-deleted but their clinic_members row was left behind, so admins still
-- saw them on the clinic roster (#4). Deleting an account now clears the
-- membership in the same transaction; this migration removes the orphans that
-- predate that fix so existing databases become consistent too.

-- +goose Up
DELETE FROM clinic_members cm
USING users u
WHERE cm.user_id = u.id AND u.deleted_at IS NOT NULL;

-- +goose Down
-- Irreversible data cleanup: the removed rows pointed at deleted accounts and
-- cannot be reconstructed. Nothing to undo.
SELECT 1;
