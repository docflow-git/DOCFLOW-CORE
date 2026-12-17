import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router-dom';
import './index.css';
import { initAuth, takeReturnPath } from './keycloak';
import { store } from './app/store';
import { router } from './app/router';

initAuth().then(async () => {
  // Login always comes back to "/" (exact redirect URI): reopen the page the person asked for.
  const back = takeReturnPath();
  if (back) await router.navigate(back, { replace: true });

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Provider store={store}>
        <RouterProvider router={router} />
      </Provider>
    </StrictMode>,
  );
});
