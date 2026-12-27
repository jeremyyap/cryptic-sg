import { useAuth0 } from "@auth0/auth0-react";
import { createRequest } from "@jeremyyap/shared/web/request";
import { useCallback, useEffect, useMemo, useState } from "react";
import { onProgressChange } from "./progress";
import { leaveBrowser, loadSaves, sendSaves } from "./sync";

// Long enough to send a word's letters together.
const SEND_DELAY_MS = 1000;
const RETRY_DELAY_MS = 30_000;

// What Auth0 says when the player has to log in again.
const LOGIN_ERRORS = [
  "login_required",
  "consent_required",
  "interaction_required",
];

export type Sync = {
  // The last attempt didn't work. It's tried again by itself.
  hasFailed: boolean;
  logOut: () => Promise<void>;
};

// Saves a logged-in player's progress to their account, and gets what they did
// on other devices. Renders again when that changes something.
export default function useSync(): Sync {
  const { isAuthenticated, user, getAccessTokenSilently, logout } = useAuth0();
  const account = isAuthenticated ? user?.sub : undefined;
  const [hasFailed, setHasFailed] = useState(false);
  const [, setChanges] = useState(0);
  const request = useMemo(
    () => createRequest("/api/saves", getAccessTokenSilently),
    [getAccessTokenSilently],
  );

  useEffect(
    () =>
      onProgressChange((_, by) => {
        if (by === "account") {
          setChanges((count) => count + 1);
        }
      }),
    [],
  );

  useEffect(() => {
    if (!account) {
      return;
    }
    let isCurrent = true;
    let hasLoaded = false;
    let timer: number | undefined;
    // One at a time.
    let queue = Promise.resolve();

    const sync = async () => {
      if (!isCurrent) {
        return;
      }
      try {
        // Not before loading, or it could replace what's in the account.
        if (!hasLoaded) {
          await loadSaves(account, request);
          hasLoaded = true;
        }
        await sendSaves(request);
        setHasFailed(false);
      } catch (e) {
        const reason = (e as { error?: string }).error ?? "";
        if (LOGIN_ERRORS.includes(reason)) {
          // Offers the login link again. Progress stays in the browser.
          await logout({ openUrl: false });
        } else if (isCurrent) {
          setHasFailed(true);
          schedule(RETRY_DELAY_MS);
        }
      }
    };
    const start = () => {
      window.clearTimeout(timer);
      queue = queue.then(sync);
    };
    const schedule = (delay: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(start, delay);
    };
    // Back from another tab, app or device, or back online.
    const refresh = () => {
      if (document.visibilityState === "visible") {
        hasLoaded = false;
        start();
      }
    };

    start();
    const stopListening = onProgressChange((_, by) => {
      if (by === "player") {
        schedule(SEND_DELAY_MS);
      }
    });
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      isCurrent = false;
      window.clearTimeout(timer);
      stopListening();
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [account, request, logout]);

  const logOut = useCallback(async () => {
    // Send the last changes first. If that fails, they stay in the browser.
    await sendSaves(request).catch(() => {});
    leaveBrowser();
    await logout({ logoutParams: { returnTo: window.location.origin } });
  }, [request, logout]);

  return { hasFailed, logOut };
}
