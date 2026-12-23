import Image from "next/image";
import Link from "next/link";
import { cn } from "@docflow/ui";
import logo from "@/assets/docflow-cloud-consulting.png";
import iso22301 from "@/assets/iso-22301.png";
import iso27001 from "@/assets/iso-27001.png";
import peppol from "@/assets/peppol-access-point.png";

/**
 * Site footer, from the design "Suite · Plans and pricing" (Main.dc.html).
 * Placeholder: replace each "#" with the real page when it exists.
 */
const TODO = "#";

const COLUMNS: { title: string; className: string; links: [label: string, href: string][] }[] = [
  {
    title: "Menu",
    className: "flex-[1_1_120px]",
    links: [
      ["Home", "/all-products"],
      ["Integration", TODO],
      ["Partnership", TODO],
      ["Contact", TODO],
      ["News", TODO]
    ]
  },
  {
    title: "Products",
    className: "flex-[1_1_120px]",
    links: [
      ["E-Invoicing", TODO],
      ["KYB", "/kyb"],
      ["Suite", "/suite"],
      ["Workspace", "/workspace"]
    ]
  },
  {
    title: "Resources",
    className: "flex-[1_1_170px]",
    links: [
      ["API Documentation", TODO],
      ["PINT AE Field Guide", TODO],
      ["UAE E-Invoice Code Lists", TODO],
      ["FAQs", TODO]
    ]
  },
  {
    title: "Socials",
    className: "flex-[1_1_110px]",
    links: [
      ["LinkedIn", TODO],
      ["Instagram", TODO],
      ["YouTube", TODO]
    ]
  }
];

const LEGAL: [label: string, href: string][] = [
  ["Privacy Policy", "https://www.docflow.ae/privacy-policy"],
  ["Terms & Conditions", "https://www.docflow.ae/terms-conditions"]
];

const link = "rounded text-[#66677D] no-underline outline-none hover:text-[#271F36] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function Footer({ className }: { className?: string }) {
  return (
    <footer className={cn("bg-[#F8F8FC] px-4 pb-9 pt-14 sm:px-6 text-base tracking-[-0.48px] text-[#66677D]", className)}>
      <div className="mx-auto flex max-w-[1232px] flex-col gap-14">
        <div className="flex flex-wrap gap-x-12 gap-y-8">
          <div className="flex flex-[2_1_300px] flex-col gap-10">
            <Link href="/all-products" aria-label="DocFlow home" className="inline-flex self-start rounded outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              <Image src={logo} alt="DocFlow Cloud Consulting, powered by cranera" className="h-11 w-auto mix-blend-multiply" />
            </Link>
            <p className="m-0 max-w-[300px] text-lg font-medium tracking-[-0.54px] text-[#271F36]">Finance and compliance software for UAE businesses.</p>
          </div>

          {COLUMNS.map(col => (
            <nav key={col.title} aria-label={col.title} className={cn("flex flex-col gap-2.5", col.className)}>
              <h2 className="m-0 mb-1.5 text-lg font-medium text-[#271F36]">{col.title}</h2>
              {col.links.map(([label, href]) => (
                <a key={label} href={href} className={cn(link, "self-start")}>
                  {label}
                </a>
              ))}
            </nav>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-10 gap-y-4 border-t border-[#E6E6F0] pt-10 text-sm">
          <span>© {new Date().getFullYear()} DocFlow. All rights reserved.</span>
          <span>
            {LEGAL.map(([label, href], i) => (
              <span key={label}>
                {i > 0 && " · "}
                <a href={href} className={link}>
                  {label}
                </a>
              </span>
            ))}
          </span>
          <div className="ms-auto flex items-center gap-[18px]">
            <Image src={iso27001} alt="ISO 27001 certified" className="h-10 w-auto mix-blend-multiply" />
            <Image src={iso22301} alt="ISO 22301 certified" className="h-9 w-auto mix-blend-multiply" />
            <Image src={peppol} alt="Peppol Access Point certified provider" className="h-[34px] w-auto mix-blend-multiply" />
          </div>
        </div>
      </div>
    </footer>
  );
}
