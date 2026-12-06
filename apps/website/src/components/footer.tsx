import { cn } from "@docflow/ui";
import { Logo } from "@/components/logo";

/** Placeholder: replace each "#" with the real page when it exists. */
const TODO = "#";

const COLUMNS: { title: string; links: [label: string, href: string][] }[] = [
  {
    title: "Products",
    links: [
      ["All products", "/all-products"],
      ["E-Invoicing", TODO],
      ["KYB", TODO],
      ["Suite", TODO],
      ["Workspace", TODO]
    ]
  },
  {
    title: "Learn",
    links: [
      ["Announcements", TODO],
      ["Blog", TODO],
      ["Knowledge Base", TODO],
      ["Developer Center", TODO],
      ["Newsletter", TODO]
    ]
  },
  {
    title: "Community",
    links: [
      ["User Community", TODO],
      ["Customer Stories", TODO],
      ["Work With a Partner", TODO],
      ["Affiliate Program", TODO]
    ]
  },
  {
    title: "Company",
    links: [
      ["About Us", TODO],
      ["Press", TODO],
      ["Events", TODO],
      ["Service Status", TODO],
      ["Careers", TODO]
    ]
  }
];

const LEGAL: [label: string, href: string][] = [
  ["Contact Us", TODO],
  ["Security", TODO],
  ["Compliance", TODO],
  ["Terms of Service", "https://docflow.ae/terms"],
  ["Privacy Policy", "https://docflow.ae/privacy"],
  ["Refund Policy", TODO],
  ["Cookie Policy", TODO],
  ["Anti-spam Policy", TODO]
];

const SOCIAL = [
  { label: "X", color: "text-[#000000]", path: "M18.9 2h3.3l-7.2 8.3L23.5 22h-6.6l-5.2-6.8L5.8 22H2.5l7.7-8.8L2 2h6.8l4.7 6.2L18.9 2Zm-1.2 18h1.8L7.8 3.9H5.8L17.7 20Z" },
  { label: "Facebook", color: "text-[#1877f2]", path: "M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.3l-.5 3.5h-2.8v8.4A12 12 0 0 0 24 12Z" },
  { label: "YouTube", color: "text-[#ff0000]", path: "M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8ZM9.6 15.6V8.4l6.2 3.6-6.2 3.6Z" },
  { label: "LinkedIn", color: "text-[#0a66c2]", path: "M20.4 20.5h-3.6v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.7H9.3V9h3.4v1.6c.5-.9 1.6-1.9 3.4-1.9 3.6 0 4.3 2.4 4.3 5.5v6.3ZM5.3 7.4a2.1 2.1 0 1 1 0-4.1 2.1 2.1 0 0 1 0 4.1Zm1.8 13.1H3.6V9h3.5v11.5ZM22.2 0H1.8C.8 0 0 .8 0 1.7v20.6c0 .9.8 1.7 1.8 1.7h20.4c1 0 1.8-.8 1.8-1.7V1.7C24 .8 23.2 0 22.2 0Z" },
  { label: "Instagram", color: "text-[#d62976]", path: "M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7Zm5 3.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Zm5.25-4a1.25 1.25 0 1 1 0 2.500 1.25 1.25 0 0 1 0-2.500Z" }
];

const linkClass = "rounded outline-none hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function Footer({ className }: { className?: string }) {
  return (
    <footer className={cn("border-t border-border", className)}>
      <div className="bg-muted">
        <div className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
          <nav aria-label="Footer" className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {COLUMNS.map(col => (
              <div key={col.title}>
                <h2 className="text-2xl font-light text-foreground">{col.title}</h2>
                <ul className="mt-6 space-y-3 text-[15px] text-foreground">
                  {col.links.map(([label, href]) => (
                    <li key={label}>
                      <a href={href} className={linkClass}>
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          <ul className="mt-16 flex justify-center gap-5">
            {SOCIAL.map(s => (
              <li key={s.label}>
                <a href={TODO} aria-label={`DocFlow on ${s.label}`} className={cn("block rounded transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", s.color)}>
                  <svg viewBox="0 0 24 24" className="size-7 fill-current" aria-hidden="true">
                    <path d={s.path} />
                  </svg>
                </a>
              </li>
            ))}
          </ul>

          <ul className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-y-2 text-sm text-muted-foreground">
            {LEGAL.map(([label, href]) => (
              <li key={label} className="border-e border-border px-3 last:border-e-0">
                <a href={href} className={linkClass}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="bg-brand px-4 py-12 text-center">
        <Logo className="justify-center [&>span]:text-white" />
        <p className="mt-5 text-sm text-brand-muted">© {new Date().getFullYear()}, DocFlow. All Rights Reserved.</p>
      </div>
    </footer>
  );
}
