import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/caprasimo";
import "@fontsource-variable/figtree";
import "@jeremyyap/shared/web/DailySwitch.css";
import "./cryptic.css";
import { AUTH0_CLIENT_ID } from "./config";
import LoginProvider from "./LoginProvider";
import Player from "./Player";
import { joinSharedLogin } from "./sharedLogin";
import { whenOpened } from "./whenOpened";

joinSharedLogin(AUTH0_CLIENT_ID);

whenOpened(() => {
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <LoginProvider redirectUri={window.location.origin}>
        <Player />
      </LoginProvider>
    </React.StrictMode>,
  );
});
