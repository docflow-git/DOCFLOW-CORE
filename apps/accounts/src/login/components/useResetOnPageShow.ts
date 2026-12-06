import { useEffect } from "react";

/** After the browser back button restores the page from cache, the form must be usable again. */
export function useResetOnPageShow(reset: () => void) {
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) reset();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [reset]);
}
