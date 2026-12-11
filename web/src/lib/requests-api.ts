import { apiFetch } from "./api";
import { pageQuery, type PageOpts } from "./paging";
import type {
  ApproveResult,
  BloodRequest,
  CreateRequestInput,
} from "../types/request";
import type { RequestMatch } from "../types/match";

/** GET /requests — blood requests for the caller's clinic (paged). */
export function listRequests(opts?: PageOpts): Promise<BloodRequest[]> {
  return apiFetch<BloodRequest[]>(`/v1/requests${pageQuery(opts)}`);
}

/** GET /requests/{id} — one request the caller's clinic owns. */
export function getRequest(id: number): Promise<BloodRequest> {
  return apiFetch<BloodRequest>(`/v1/requests/${id}`);
}

/** POST /requests — create a new request (starts at pending_approval). */
export function createRequest(input: CreateRequestInput): Promise<BloodRequest> {
  return apiFetch<BloodRequest>("/v1/requests", {
    method: "POST",
    body: input,
  });
}

/** PATCH /requests/{id} — edit a request while it is still pending approval. */
export function updateRequest(
  id: number,
  input: CreateRequestInput,
): Promise<BloodRequest> {
  return apiFetch<BloodRequest>(`/v1/requests/${id}`, {
    method: "PATCH",
    body: input,
  });
}

/** POST /requests/{id}/approve — clinic_admin approves and runs matching. */
export function approveRequest(id: number): Promise<ApproveResult> {
  return apiFetch<ApproveResult>(`/v1/requests/${id}/approve`, {
    method: "POST",
  });
}

/** POST /requests/{id}/cancel — cancel a pending or approved request. */
export function cancelRequest(id: number): Promise<BloodRequest> {
  return apiFetch<BloodRequest>(`/v1/requests/${id}/cancel`, {
    method: "POST",
  });
}

/** POST /requests/{id}/fulfill — mark an approved request fulfilled. */
export function fulfillRequest(id: number): Promise<BloodRequest> {
  return apiFetch<BloodRequest>(`/v1/requests/${id}/fulfill`, {
    method: "POST",
  });
}

/** GET /requests/{id}/matches — matched donors with contact details. */
export function listRequestMatches(id: number): Promise<RequestMatch[]> {
  return apiFetch<RequestMatch[]>(`/v1/requests/${id}/matches`);
}
