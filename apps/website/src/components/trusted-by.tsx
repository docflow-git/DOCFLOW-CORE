import Link from "next/link";

// Real partners: logo files live in public/logos. SVGs use currentColor, so they
// are rendered as a CSS mask to pick up the text color.
const partners = [
  {
    name: "Comfi",
    logo: "/logos/comfi.svg",
    ratio: 135 / 32,
    // Our page about the partnership; it links on to the partner's own site.
    href: "/partners/comfi",
    description:
      "Get paid upfront on your invoices. Comfi helps UAE SMEs unlock working capital from their outstanding invoices, with funds typically in your account within 1 working day of invoice approval and no collateral needed.",
    tags: ["Invoice discounting", "Working capital", "Funds within 1 working day"],
  },
];

const stats = [
  ["500+", "Companies"],
  ["30+", "Countries"],
  ["1M+", "Invoices processed"],
  ["99.9%", "Uptime"],
];

function Partners() {
  return (
    <div className="mx-auto max-w-5xl px-6 text-center">
      <p className="inline-flex items-center gap-2 rounded-full border border-[#e6e1f7] bg-white px-4 py-1.5 text-[12px] font-semibold uppercase tracking-[0.2em] text-[#8062d6]">
        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[#8b7cf6]" />
        Our partners
      </p>
      <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-bold tracking-tight text-[#1b1530] sm:text-4xl">
        Built with partners who move{" "}
        <span className="bg-gradient-to-r from-[#8b7cf6] to-[#c88be8] bg-clip-text text-transparent">
          business forward
        </span>
      </h2>

      <ul className="mt-12 space-y-6">
        {partners.map((p) => (
          <li key={p.name} className="reveal">
            {/* gradient hairline border */}
            <Link
              href={p.href}
              aria-label={`${p.name}: view more`}
              className="group block rounded-[28px] bg-gradient-to-br from-[#d9d2f5] via-[#ece8fa] to-[#f0dcf5] p-px transition duration-300 hover:-translate-y-1 hover:from-[#8b7cf6] hover:to-[#c88be8] hover:shadow-[0_30px_60px_-30px_rgba(107,85,214,.5)]"
            >
              <span className="grid items-center gap-8 rounded-[27px] bg-white p-6 text-left sm:grid-cols-[260px_1fr] sm:gap-10 sm:p-8">
                <span className="relative flex items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-br from-[#f6f3ff] to-[#efe9ff] py-12">
                  <span
                    aria-hidden
                    className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#c88be8]/20 blur-2xl"
                  />
                  <span
                    role="img"
                    aria-label={p.name}
                    className="relative block h-12 bg-[#1b1530]"
                    style={{
                      aspectRatio: p.ratio,
                      maskImage: `url(${p.logo})`,
                      WebkitMaskImage: `url(${p.logo})`,
                      maskRepeat: "no-repeat",
                      WebkitMaskRepeat: "no-repeat",
                      maskSize: "contain",
                      WebkitMaskSize: "contain",
                    }}
                  />
                </span>

                <span className="block">
                  <span className="block text-[17px] leading-relaxed text-[#3d3757]">{p.description}</span>
                  <span className="mt-5 flex flex-wrap gap-2">
                    {p.tags.map((t) => (
                      <span key={t} className="rounded-full bg-[#f6f3ff] px-3 py-1 text-xs font-medium text-[#6b55d6]">
                        {t}
                      </span>
                    ))}
                  </span>
                  <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#1b1530] px-5 py-2.5 text-sm font-semibold text-white transition group-hover:bg-[#6b55d6]">
                    View more
                    <span aria-hidden className="transition group-hover:translate-x-1">→</span>
                  </span>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TrustedBy() {
  return (
    <section id="partners" className="relative border-y border-[#ece8fa] bg-white py-24">
      <div aria-hidden className="dot-grid pointer-events-none absolute inset-0" />
      <div className="relative">
        <Partners />

        <dl className="mx-auto mt-16 grid max-w-5xl grid-cols-2 gap-y-10 px-6 text-center sm:grid-cols-4">
          {stats.map(([v, l], i) => (
            <div
              key={l}
              className={`reveal px-4 ${i > 0 ? "sm:border-l sm:border-[#ece8fa]" : ""}`}
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <dt className="bg-gradient-to-b from-[#a78bfa] to-[#7c5fe0] bg-clip-text text-5xl font-bold tracking-tight text-transparent sm:text-6xl">
                {v}
              </dt>
              <dd className="m-0 mt-3 text-[15px] font-medium text-[#5b5575]">{l}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
