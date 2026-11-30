import { useEffect, useState } from 'react';
import { authFetch, keycloak } from './keycloak';

export default function App() {
  const [me, setMe] = useState<string>('loading...');

  useEffect(() => {
    authFetch('/api/v1/me')
      .then((r) => r.json())
      .then((d) => setMe(JSON.stringify(d, null, 2)))
      .catch(() => setMe('api unreachable'));
  }, []);

  return (
    <main style={{ fontFamily: 'sans-serif', padding: 32 }}>
      <h1>DocFlow Store</h1>
      <p>Signed in as {keycloak.tokenParsed?.preferred_username}</p>
      <pre>{me}</pre>
      <button onClick={() => keycloak.logout({ redirectUri: window.location.origin })}>Log out</button>
    </main>
  );
}
