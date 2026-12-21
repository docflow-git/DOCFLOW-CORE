"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Building2, LogOut, ShieldCheck } from "lucide-react";
import { ApiError, createOrganisation, fetchMe, fetchPublicProducts, startProduct, type PublicProduct } from "@/lib/account";
import { getKeycloak } from "@/lib/keycloak";
import Image from "next/image";
import navbarLogo from "@/assets/My_DocFlow_CC_Cranera_Logo.png";
import { CompanyPreviewPanel, previewProductFor } from "./company-preview-panel";

const PRODUCT_CODE = /^[a-z][a-z0-9_]{1,30}$/;
const input =
  "w-full rounded-lg border border-border bg-white py-3 pr-3 pl-10 text-sm outline-none transition focus-visible:border-[#8765d7] focus-visible:ring-4 focus-visible:ring-[#8765d7]/15";

/**
 * Focused page (no sidebar) where a signed-in user registers their company (an organisation). Users who have none are sent
 * here from the dashboard, and products send people here with ?return=<product code>. On save: create the organisation,
 * start the return product (its trial, or pending when it has none), then open the dashboard (/). The product code from the
 * query string is only checked against Core's catalogue and never used as a redirect target.
 */
export function CreateOrganisationPage() {
  const params = useSearchParams();
  const requested = params.get("return") ?? "";
  const [product, setProduct] = useState<PublicProduct | null>(null);
  const [productError, setProductError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One key per form: pressing Save again after a network error returns the same organisation instead of a second one.
  const idempotencyKey = useRef(crypto.randomUUID());
  const created = useRef<string | null>(null);

  useEffect(() => {
    const email = getKeycloak().tokenParsed?.email;
    if (typeof email === "string") setAccountEmail(email);
  }, []);

  useEffect(() => {
    if (!requested) return;
    if (!PRODUCT_CODE.test(requested)) return setProductError("This link is not valid.");
    fetchPublicProducts()
      .then((all) => {
        const p = all.find((x) => x.code === requested && x.status === "active");
        if (p) setProduct(p);
        else setProductError("This product is not available.");
      })
      .catch(() => setProductError("We could not load the product. Refresh the page to try again."));
  }, [requested]);

  const trimmed = name.trim();
  const nameOk = trimmed.length >= 2 && trimmed.length <= 150;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nameOk || busy || (requested && !product)) return;
    setBusy(true);
    setError(null);
    try {
      const org = await createOrganisation(trimmed, undefined, idempotencyKey.current);
      created.current = org.id;
      await fetchMe(true); // the user is an owner now
      if (product) await startProduct(org.id, product.code);
      window.location.assign("/");
    } catch (err) {
      if (err instanceof ApiError && err.code === "PRODUCT_HAS_NO_PLAN") {
        setError(`Your company was registered, but ${product?.name ?? "this product"} cannot be started yet. Please try again later.`);
      } else {
        setError(err instanceof Error ? err.message : "Could not register your company");
      }
      setBusy(false);
    }
  };

  const signOut = () => void getKeycloak().logout({ redirectUri: window.location.origin });

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* Left: top bar and form */}
      <div className="flex min-h-screen min-w-0 flex-col">
        <SetupBar email={accountEmail} onSignOut={signOut} />

        {/* Form */}
        <main className="flex flex-1 items-start justify-center px-5 py-12 sm:px-10 lg:items-center lg:py-16">
          <div className="w-full max-w-md">
            <p className="m-0 text-xs font-semibold tracking-[0.14em] text-[#5b3bc2] uppercase">Set up your business</p>
            <h1 className="m-0 mt-3 text-3xl leading-tight font-semibold tracking-tight sm:text-[2.1rem]">Let&apos;s register your company</h1>
            <p className="m-0 mt-3 text-[0.95rem] leading-relaxed text-muted-foreground">
              {product
                ? `Your company is where ${product.name} keeps your team, billing and data. It takes less than a minute.`
                : "You need a company before you can open your dashboard. It takes less than a minute, and you can change the details later."}
            </p>

            {productError ? (
              <p role="alert" className="mt-8 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                {productError}
              </p>
            ) : (
              <form onSubmit={submit} className="mt-8 flex flex-col gap-6" noValidate>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="org-name" className="text-sm font-medium">
                    Company name
                  </label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <input
                      id="org-name"
                      className={input}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={150}
                      autoComplete="organization"
                      placeholder="e.g. Acme Trading LLC"
                      required
                      autoFocus
                      aria-describedby="org-name-hint"
                    />
                  </div>
                  <p id="org-name-hint" className="m-0 text-xs text-muted-foreground">
                    Use the legal or trading name your customers know.
                  </p>
                </div>

                {error && (
                  <p role="alert" className="m-0 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={!nameOk || busy || (!!requested && !product)}
                  className="group inline-flex items-center justify-center gap-2 rounded-lg bg-brand-gradient px-5 py-3 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgb(91_59_194/0.6)] transition hover:brightness-110 disabled:opacity-50 disabled:shadow-none"
                >
                  {busy ? "Registering…" : "Register and continue to dashboard"}
                  {!busy && <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden />}
                </button>

                {created.current && error && (
                  <a href="/" className="text-center text-sm underline">
                    Go to dashboard
                  </a>
                )}

                <p className="m-0 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <ShieldCheck className="size-3.5" aria-hidden /> You will be the owner. You can invite your team afterwards.
                </p>
              </form>
            )}
          </div>
        </main>
      </div>

      {/* Live preview of My DocFlow with the company being typed (hidden on small screens) */}
      <aside className="hidden lg:sticky lg:top-0 lg:block lg:h-screen">
        <CompanyPreviewPanel companyName={name} opensNext={previewProductFor(product?.code ?? (requested || undefined))} />
      </aside>
    </div>
  );
}

/** Top bar of the setup page (left column): the logo, and who is signed in with a sign-out button. */
function SetupBar({ email, onSignOut }: { email: string | null; onSignOut: () => void }) {
  const initial = email?.[0]?.toUpperCase();
  return (
    <header>
      <div className="flex items-center gap-4 px-5 py-3 sm:px-8">
        <Image src={navbarLogo} alt="My DocFlow, Cloud Consulting, powered by Cranera" priority className="h-10 w-auto shrink-0 sm:h-11" />
        <div className="ml-auto flex min-w-0 shrink items-center gap-1 rounded-full border border-border bg-white p-1">
          {email && (
            <span className="flex min-w-0 items-center gap-2 pr-2" title={email}>
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-gradient text-sm font-semibold text-white">
                {initial}
              </span>
              <span className="hidden max-w-[14rem] truncate text-sm font-medium sm:block">
                <span className="sr-only">Signed in as </span>
                {email}
              </span>
            </span>
          )}
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-red-50 hover:text-red-600 focus-visible:ring-2 focus-visible:ring-[#8765d7] focus-visible:outline-none"
          >
            <LogOut className="size-4" aria-hidden />
          </button>
        </div>
      </div>
      <div aria-hidden className="h-px bg-[linear-gradient(90deg,transparent,#8765d7_25%,#c58be2_60%,transparent)] opacity-60" />
    </header>
  );
}
