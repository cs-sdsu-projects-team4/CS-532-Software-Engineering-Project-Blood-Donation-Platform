import { useCallback, useEffect, useRef, useState } from "react";

import { setMyLocation } from "../lib/donor-api";

/**
 * Captures the donor's current position from the browser and stores it on the
 * backend. Donors never pick a location on a map — we read it silently here and
 * PUT it so the matching pipeline can measure distance to clinics. The
 * coordinates are private and are never rendered.
 *
 * Runs once when `enabled` becomes true (i.e. an authenticated donor mounts the
 * app). If the user has hard-denied location, browsers suppress the re-prompt,
 * so we surface a dismissible hint (`denied`) telling them to re-enable it in
 * site settings — the only way back from a hard denial.
 */
export function useDonorLocation(enabled: boolean): {
  denied: boolean;
  dismiss: () => void;
} {
  const [denied, setDenied] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  // Guard against double-capture (e.g. React 18 StrictMode double-invoke, or a
  // re-render while a request is in flight).
  const captured = useRef(false);

  const dismiss = useCallback(() => setDismissed(true), []);

  useEffect(() => {
    if (!enabled || captured.current) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    captured.current = true;

    let active = true;

    const capture = () => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!active) return;
          setDenied(false);
          // Best-effort: a failed store shouldn't surface to the donor.
          void setMyLocation(pos.coords.latitude, pos.coords.longitude).catch(
            () => {},
          );
        },
        (err) => {
          if (!active) return;
          if (err.code === err.PERMISSION_DENIED) setDenied(true);
        },
        { enableHighAccuracy: false, timeout: 15000, maximumAge: 5 * 60 * 1000 },
      );
    };

    // When the Permissions API is available we can tell a hard denial apart
    // from a first-time prompt without triggering the browser dialog twice.
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "geolocation" as PermissionName })
        .then((perm) => {
          if (!active) return;
          if (perm.state === "denied") {
            setDenied(true);
            return;
          }
          capture();
        })
        .catch(() => capture()); // Permissions API unsupported for this name.
    } else {
      capture();
    }

    return () => {
      active = false;
    };
  }, [enabled]);

  return { denied: denied && !dismissed, dismiss };
}
