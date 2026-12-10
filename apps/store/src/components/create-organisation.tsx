"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, createOrganisation, fetchMe, fetchPublicProducts, startProduct, type PublicProduct } from "@/lib/account";
import { DocFlowLogo } from "./docflow-logo";

const PRODUCT_CODE = /^[a-z][a-z0-9_]{1,30}$/;
const input = "w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Focused page (no sidebar) where any signed-in user creates an organisation. Products send people here with
 * ?return=<product code>. On save: create the organisation, start the return product (its trial, or pending when it has
 * none), then go back to the product. The return target is always the product's own app URL from Core's catalogue, never
 * a URL from the query string, so this page cannot be used to redirect to another site.
 */
export function CreateOrganisationPage() {
  const params = useSearchParams();
  const requested = params.get("return") ?? "";
  const [product, setProduct] = useState<PublicProduct | null>(null);
  const [productError, setProductError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One key per form: pressing Save again after a network error returns the same organisation instead of a second one.
  const idempotencyKey = useRef(crypto.randomUUID());
  const created = useRef<string | null>(null);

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

  const nameOk = name.trim().length >= 2 && name.trim().length <= 150;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nameOk || busy || (requested && !product)) return;
    setBusy(true);
    setError(null);
    try {
      const org = await createOrganisation(name.trim(), billingEmail.trim() || undefined, idempotencyKey.current);
      created.current = org.id;
      await fetchMe(true); // the user is an owner now
      if (product) {
        await startProduct(org.id, product.code);
        window.location.assign(product.appUrl);
      } else {
        window.location.assign("/organizations");
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === "PRODUCT_HAS_NO_PLAN") {
        setError(`Your organisation was created, but ${product?.name ?? "this product"} cannot be started yet. Please try again later.`);
      } else {
        setError(err instanceof Error ? err.message : "Could not create the organisation");
      }
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center bg-[radial-gradient(ellipse_at_top,#ede5ff_0%,transparent_60%)] px-4 pt-16 pb-20">
      <DocFlowLogo />
      <main className="mt-10 w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-sm sm:p-8">
        <h1 className="m-0 text-xl font-semibold">Create your organisation</h1>
        <p className="m-0 mt-2 text-sm text-muted-foreground">
          {product ? `You will use it in ${product.name}, and in any other DocFlow product later.` : "You can use it in every DocFlow product."}
        </p>

        {productError ? (
          <p role="alert" className="mt-6 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{productError}</p>
        ) : (
          <form onSubmit={submit} className="mt-6 flex flex-col gap-5" noValidate>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="org-name" className="text-sm font-medium">Organisation name</label>
              <input id="org-name" className={input} value={name} onChange={(e) => setName(e.target.value)} maxLength={150} autoComplete="organization" required autoFocus />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="org-billing" className="text-sm font-medium">Billing email <span className="font-normal text-muted-foreground">(optional)</span></label>
              <input id="org-billing" type="email" className={input} value={billingEmail} onChange={(e) => setBillingEmail(e.target.value)} autoComplete="email" placeholder="Your account email" />
            </div>
            {error && <p role="alert" className="m-0 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={!nameOk || busy || (!!requested && !product)}
              className="rounded-lg bg-brand-gradient px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
              {busy ? "Saving…" : product ? `Save and continue to ${product.name}` : "Save"}
            </button>
            {created.current && error && <a href="/organizations" className="text-center text-sm underline">Go to My Organizations</a>}
          </form>
        )}
      </main>
    </div>
  );
}
