import { useCallback, useEffect, useState } from "react";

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

  const dismiss = useCallback(() => setDismissed(true), []);

  useEffect(() => {
    if (!enabled) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) return;

    // `active` is reset to false by the cleanup so StrictMode's mount→unmount→
    // remount cycle re-runs this effect cleanly. We deliberately do NOT use a
    // persistent ref to block re-entry: that ref survives the StrictMode remount,
    // so the second run would bail before ever calling getCurrentPosition and the
    // permission prompt would never appear (#2). The effect only depends on
    // `enabled` (stable), so re-renders don't re-trigger it; a duplicate silent
    // PUT under StrictMode is harmless.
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
