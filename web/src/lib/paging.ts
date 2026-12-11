// Shared offset/limit paging helpers. The API list endpoints accept `limit` and
// `offset` query params; we fetch a fixed page size and infer "there's a next
// page" from a full page (the backend doesn't return a total count).

export const PAGE_SIZE = 20;

export interface PageOpts {
  limit?: number;
  offset?: number;
}

/** Builds a `?limit=&offset=` query string from page options (empty if none). */
export function pageQuery(opts?: PageOpts): string {
  if (!opts) return "";
  const p = new URLSearchParams();
  if (opts.limit != null) p.set("limit", String(opts.limit));
  if (opts.offset != null) p.set("offset", String(opts.offset));
  const s = p.toString();
  return s ? `?${s}` : "";
}
