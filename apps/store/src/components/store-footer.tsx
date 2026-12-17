import { Headset, Mail } from "lucide-react";

const link = "text-primary underline underline-offset-2 hover:text-primary-hover";

/** Footer: support contacts on top, legal links and copyright underneath. */
export function StoreFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-white/70">
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        <div className="flex flex-col gap-6 py-6 sm:flex-row sm:justify-between">
          <div className="flex items-start gap-3">
            <Mail className="mt-0.5 size-7 text-muted-foreground" strokeWidth={1.5} aria-hidden />
            <div className="text-sm">
              <a href="mailto:support@docflow.ae" className={link}>
                Contact Us
              </a>
              <p>Connect with the correct support team</p>
            </div>
          </div>
          <div className="flex items-start gap-3 sm:text-left">
            <Headset className="mt-0.5 size-7 text-muted-foreground" strokeWidth={1.5} aria-hidden />
            <div className="text-sm">
              <a href="mailto:sales@docflow.ae" className={link}>
                Talk To Our Sales
              </a>
              <p>For any clarifications or queries</p>
            </div>
          </div>
        </div>

        <hr className="border-border" />

        <div className="flex flex-col gap-3 py-5 text-sm sm:flex-row sm:items-center sm:justify-between">
          <ul className="flex flex-wrap items-center divide-x divide-border [&>li]:px-3 [&>li:first-child]:pl-0">
            <li>
              <a href="https://docflow.ae" className={link}>
                DocFlow.ae
              </a>
            </li>
            <li>
              <a href="https://www.docflow.ae/terms-conditions" className={link}>
                Terms of Service
              </a>
            </li>
            <li>
              <a href="https://www.docflow.ae/privacy-policy" className={link}>
                Privacy Policy
              </a>
            </li>
            <li>
              <a href="https://docflow.ae/security" className={link}>
                Security Policy
              </a>
            </li>
          </ul>
          <p className="font-medium">© {new Date().getFullYear()}, DocFlow. All Rights Reserved.</p>
        </div>
      </div>
    </footer>
  );
}
