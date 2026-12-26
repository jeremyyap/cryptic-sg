// The editor API (lambda/app.mjs), at /api/editor/*.
import { useAuth0 } from "@auth0/auth0-react";
import { useMemo } from "react";
import type { Clue } from "../../lambda/clue.mjs";
import type { FeedbackSummary } from "@jeremyyap/shared/lambda/feedback";
import { createRequest } from "@jeremyyap/shared/web/request";

export type Status = "published" | "queued";
export type ScheduledClue = { status: Status; clue: Clue };
export type Schedule = { clues: ScheduledClue[]; firstOpenDate: string };

// In development only, a token kept in localStorage stands in for Auth0, so
// the editor can be tested against a fake API without logging in.
export const devToken = () =>
  import.meta.env.DEV ? localStorage.getItem("cryptic:editor:dev-token") : null;

export function useEditorApi() {
  const { getAccessTokenSilently } = useAuth0();

  return useMemo(() => {
    const request = createRequest(
      "/api/editor",
      async () => devToken() ?? (await getAccessTokenSilently()),
    );
    return {
      me: () => request<{ sub: string; admin: boolean }>("GET", "/me"),
      schedule: () => request<Schedule>("GET", "/clues"),
      save: (clue: Clue) =>
        request<{ status: Status }>("PUT", `/clues/${clue.date}`, clue),
      move: (date: string, to: string) =>
        request("POST", `/clues/${date}/move`, { to }),
      remove: (date: string) => request("DELETE", `/clues/${date}`),
      // Up to 31 days, without those that have none.
      feedback: (from: string, to: string) =>
        request<{ feedback: FeedbackSummary[] }>(
          "GET",
          `/feedback?from=${from}&to=${to}`,
        ),
      removeFeedback: (date: string, id: string) =>
        request("DELETE", `/feedback/${date}/${id}`),
    };
  }, [getAccessTokenSilently]);
}

export type EditorApi = ReturnType<typeof useEditorApi>;
