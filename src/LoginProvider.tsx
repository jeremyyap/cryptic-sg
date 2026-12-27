import { Auth0Provider } from "@auth0/auth0-react";
import type { ReactNode } from "react";
import { AUTH0_AUDIENCE, AUTH0_CLIENT_ID, AUTH0_DOMAIN } from "./config";
import { LOGIN_CHECK_DAYS, LOGIN_COOKIE_DOMAIN } from "./sharedLogin";

type Props = {
  // Where Auth0 sends players back to. It has to be on the application's list
  // of callbacks, in jeremyyap/xword-sg (terraform/auth0.tf).
  redirectUri: string;
  children: ReactNode;
};

export default function LoginProvider({ redirectUri, children }: Props) {
  return (
    <Auth0Provider
      domain={AUTH0_DOMAIN}
      clientId={AUTH0_CLIENT_ID}
      cookieDomain={LOGIN_COOKIE_DOMAIN}
      sessionCheckExpiryDays={LOGIN_CHECK_DAYS}
      authorizationParams={{
        audience: AUTH0_AUDIENCE,
        redirect_uri: redirectUri,
      }}
    >
      {children}
    </Auth0Provider>
  );
}
