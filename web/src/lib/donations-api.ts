import { apiFetch } from "./api";
import { pageQuery, type PageOpts } from "./paging";
import type {
  ClinicDonationDetail,
  ClinicDonationSummary,
  DonationSummary,
  DonorDonationDetail,
} from "../types/donation";

/** GET /donor/donations — the caller donor's donation history (paged). */
export function listMyDonations(opts?: PageOpts): Promise<DonationSummary[]> {
  return apiFetch<DonationSummary[]>(`/v1/donor/donations${pageQuery(opts)}`);
}

/** GET /donor/donations/{id} — one of the donor's donations with clinic context. */
export function getMyDonation(id: number): Promise<DonorDonationDetail> {
  return apiFetch<DonorDonationDetail>(`/v1/donor/donations/${id}`);
}

/** GET /donations — donations the caller's clinic received (paged). */
export function listClinicDonations(
  opts?: PageOpts,
): Promise<ClinicDonationSummary[]> {
  return apiFetch<ClinicDonationSummary[]>(`/v1/donations${pageQuery(opts)}`);
}

/** GET /donations/{id} — one donation with donor data + screening (clinic staff). */
export function getClinicDonation(id: number): Promise<ClinicDonationDetail> {
  return apiFetch<ClinicDonationDetail>(`/v1/donations/${id}`);
}

/** GET /donations/donor/{userId} — a donor's full donation history (clinic staff). */
export function listDonorDonationHistory(
  userId: number,
  opts?: PageOpts,
): Promise<DonationSummary[]> {
  return apiFetch<DonationSummary[]>(
    `/v1/donations/donor/${userId}${pageQuery(opts)}`,
  );
}
