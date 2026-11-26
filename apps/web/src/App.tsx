import { useEffect, useState } from 'react';

export default function App() {
  const [health, setHealth] = useState<string>('loading...');

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setHealth(`${d.service}: ${d.status}`))
      .catch(() => setHealth('api unreachable'));
  }, []);

  return (
    <main style={{ fontFamily: 'sans-serif', padding: 32 }}>
      <h1>DocFlow</h1>
      <p>API status: {health}</p>
    </main>
  );
}
