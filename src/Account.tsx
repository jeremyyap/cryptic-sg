import { useAuth0 } from "@auth0/auth0-react";
import type { Sync } from "./useSync";

// Nothing for players who have already logged in.
export function LoginLink() {
  const { isLoading, isAuthenticated, loginWithRedirect } = useAuth0();
  if (isLoading || isAuthenticated) {
    return null;
  }
  return (
    <button
      type="button"
      className="link-button"
      onClick={() =>
        // Come back to this clue, not the latest one.
        loginWithRedirect({
          appState: {
            returnTo: window.location.pathname + window.location.hash,
          },
        })
      }
    >
      Log in to save your progress
    </button>
  );
}

export default function Account({ hasFailed, logOut }: Sync) {
  const { isAuthenticated, user } = useAuth0();
  return (
    <div className="account">
      <LoginLink />
      {isAuthenticated && (
        <>
          <span className="quiet">
            {hasFailed
              ? "Not saved to your account yet. Trying again soon."
              : `Progress saved for ${user?.name ?? user?.email ?? "you"}`}
          </span>
          <button type="button" className="link-button" onClick={logOut}>
            Log out
          </button>
        </>
      )}
    </div>
  );
}
