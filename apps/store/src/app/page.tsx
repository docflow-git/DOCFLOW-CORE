"use client";

import { useEffect, useState } from "react";
import { authFetch, getKeycloak } from "@/lib/keycloak";

export default function Home() {
  const [me, setMe] = useState("loading...");
  const kc = getKeycloak();

  useEffect(() => {
    authFetch("/api/v1/me")
      .then((r) => r.json())
      .then((d) => setMe(JSON.stringify(d, null, 2)))
      .catch(() => setMe("api unreachable"));
  }, []);

  return (
    <main style={{ fontFamily: "sans-serif", padding: 32 }}>
      <h1>DocFlow Store</h1>
      <p>Signed in as {kc.tokenParsed?.preferred_username}</p>
      <pre>{me}</pre>
      <button onClick={() => kc.logout({ redirectUri: window.location.origin })}>Log out</button>
    </main>
  );
}
