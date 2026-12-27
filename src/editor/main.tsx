import React from "react";
import ReactDOM from "react-dom/client";
import { AUTH0_CLIENT_ID } from "../config";
import LoginProvider from "../LoginProvider";
import { joinSharedLogin } from "../sharedLogin";
import Access from "./Access";
import "@fontsource/caprasimo";
import "@fontsource-variable/figtree";
import "../cryptic.css";
import "./editor.css";

joinSharedLogin(AUTH0_CLIENT_ID);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <LoginProvider redirectUri={`${window.location.origin}/editor/`}>
      <Access />
    </LoginProvider>
  </React.StrictMode>,
);
