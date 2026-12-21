'use client';

import { useEffect, useState } from 'react';
import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import styles from './company-preview-panel.module.css';

/* ------------------------------------------------------------------ */
/* Types and settings                                                  */
/* ------------------------------------------------------------------ */

export type ProductId = 'kyb' | 'e-invoicing' | 'workspace' | 'suite';

type CompanyPreviewPanelProps = {
  /** Pass the live value of the "Company name" input. */
  companyName: string;
  /** The product the user goes to after registering. */
  opensNext?: ProductId;
};

type Tone = 'green' | 'violet' | 'amber';

const ROTATE_MS = 5000; // keep in sync with --rotate in the CSS file
const ROW_STEP = 78; // product row height (68) + gap (10)

/* ------------------------------------------------------------------ */
/* Sample data: shown for illustration only                            */
/* ------------------------------------------------------------------ */

const PRODUCTS: { id: ProductId; name: string; icon: IconName; tile: string }[] = [
  { id: 'kyb', name: 'DocFlow KYB', icon: 'shield', tile: styles.tileKyb },
  { id: 'e-invoicing', name: 'E-Invoicing', icon: 'invoice', tile: styles.tileInvoicing },
  { id: 'workspace', name: 'Workspace', icon: 'board', tile: styles.tileWorkspace },
  { id: 'suite', name: 'DocFlow Suite', icon: 'layers', tile: styles.tileSuite },
];

const CHECKS: { name: string; done: number; status: string; tone: Tone }[] = [
  { name: 'Sample Trading L.L.C', done: 4, status: 'Approved', tone: 'green' },
  { name: 'Example Foods LLC', done: 2, status: 'In review', tone: 'violet' },
  { name: 'Demo Logistics FZE', done: 3, status: 'File needed', tone: 'amber' },
];

const MONTHS = [
  { label: 'Jul', height: 27 },
  { label: 'Aug', height: 37 },
  { label: 'Sep', height: 32 },
  { label: 'Oct', height: 47 },
  { label: 'Nov', height: 42 },
  { label: 'Dec', height: 62 },
];

const INVOICES: { to: string; no: string; amount: string; status: string; tone: Tone }[] = [
  { to: 'Sample Trading L.L.C', no: 'INV-0042', amount: 'AED 12,600', status: 'Delivered', tone: 'green' },
  { to: 'Example Foods LLC', no: 'INV-0041', amount: 'AED 8,400', status: 'Validated', tone: 'violet' },
];

const STAGES = [
  { label: 'New', count: 8, grow: 8, color: '#e9c3f0' },
  { label: 'In talks', count: 5, grow: 5, color: '#c77fd6' },
  { label: 'Won', count: 3, grow: 4, color: '#8a3a9c' },
];

const TASKS = [
  { title: 'Send the quote', owner: 'Priya', when: 'Done', done: true },
  { title: 'Call Example Foods', owner: 'Omar', when: 'Today', done: false },
  { title: 'Book a site visit', owner: 'Priya', when: 'Monday', done: false },
];

const SUITE_STATS = [
  { label: 'Sales', value: 'AED 96K' },
  { label: 'Expenses', value: 'AED 41K' },
  { label: 'In stock', value: '1,240' },
];

const SUITE_ROWS: { title: string; note: string; status: string; tone: Tone }[] = [
  { title: 'Purchase order PO-0318', note: 'Office supplies', status: 'Approved', tone: 'green' },
  { title: 'December payroll', note: '12 employees', status: 'In review', tone: 'violet' },
  { title: 'Printer paper', note: '8 boxes left', status: 'Low stock', tone: 'amber' },
];

const FACES = {
  Y: { background: '#5b3cc4', color: '#ffffff' },
  S: { background: '#f3c3ea', color: '#5c1d63' },
  O: { background: '#b9c6ff', color: '#26347f' },
  P: { background: '#c9efdc', color: '#12553a' },
} as const;

type Face = keyof typeof FACES;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

/** Sets the --i variable the CSS uses to stagger the entrance. */
const order = (i: number, extra?: CSSProperties) => ({ '--i': i, ...extra }) as CSSProperties;

function getInitials(name: string) {
  const words = name.split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => Array.from(word)[0]!.toUpperCase())
    .join('');
}

/** Maps a Core product code (e.g. "kyb", "e_invoicing", "workspace") to the product the preview highlights. */
export function previewProductFor(code: string | undefined): ProductId {
  if (!code) return 'kyb';
  if (code.includes('invoic')) return 'e-invoicing';
  if (code.includes('workspace')) return 'workspace';
  if (code.includes('suite') || code.includes('erp')) return 'suite';
  return 'kyb';
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

/** The right-hand panel of /organisations/new: a live preview of My DocFlow with the company name being typed. */
export function CompanyPreviewPanel({ companyName, opensNext = 'kyb' }: CompanyPreviewPanelProps) {
  const [active, setActive] = useState<ProductId>(opensNext);
  const [paused, setPaused] = useState(false);
  const [initialName] = useState(companyName);

  const typed = companyName.trim();
  const company = typed || 'Your company name';
  const initials = typed ? getInitials(typed) : 'Y';
  const activeIndex = PRODUCTS.findIndex((product) => product.id === active);

  // Highlight the company name briefly, but only after the user has typed.
  const flash = companyName !== initialName && styles.flash;

  // Follow the product once it is known (it loads after the first render).
  useEffect(() => setActive(opensNext), [opensNext]);

  // Move to the next product every 5 seconds.
  useEffect(() => {
    if (paused) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = setTimeout(() => {
      setActive(PRODUCTS[(activeIndex + 1) % PRODUCTS.length]!.id);
    }, ROTATE_MS);

    return () => clearTimeout(timer);
  }, [activeIndex, paused]);

  // Pause while the mouse is over the list or the card. Touch is ignored.
  const pauseOnHover = {
    onPointerEnter: (e: PointerEvent) => e.pointerType === 'mouse' && setPaused(true),
    onPointerLeave: (e: PointerEvent) => e.pointerType === 'mouse' && setPaused(false),
  };

  return (
    <section className={styles.panel} aria-label="Preview of My DocFlow">
      <div className={styles.stage}>
        {/* The DocFlow circle behind the window */}
        <div className={styles.orb} aria-hidden="true">
          <div className={styles.orbGlow} />
          <div className={styles.orbBody} />
          <svg className={styles.orbGrain} width="640" height="640">
            <filter id="docflow-orb-grain">
              <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
              <feColorMatrix type="saturate" values="0" />
            </filter>
            <rect width="640" height="640" filter="url(#docflow-orb-grain)" />
          </svg>
        </div>

        <h2 className={styles.heading}>Your company, known in every product you use</h2>

        {/* App window */}
        <div className={cx(styles.window, styles.rise)}>
          <div className={styles.rail} aria-hidden="true">
            <div className={styles.logo} />
            {(['grid', 'box', 'team', 'card', 'invoice', 'gear'] as IconName[]).map((icon) => (
              <div key={icon} className={cx(styles.railItem, icon === 'box' && styles.railItemOn)}>
                <Icon name={icon} size={18} />
              </div>
            ))}
          </div>

          <div className={styles.main}>
            <div className={styles.topbar}>
              <div key={company} className={cx(styles.org, flash)}>
                <div className={styles.orgAvatar}>{initials}</div>
                <div className={styles.orgText}>
                  <div className={styles.orgLabel}>Organization</div>
                  <div className={styles.orgName}>{company}</div>
                </div>
                <Icon name="chevron" size={16} />
              </div>
              <div className={styles.roundButton} aria-hidden="true">
                <Icon name="search" size={17} />
              </div>
              <div className={styles.roundButton} aria-hidden="true">
                <Icon name="bell" size={17} />
              </div>
            </div>

            <div className={styles.products}>
              <div className={styles.productsTitle}>My products</div>
              <div className={styles.productList} {...pauseOnHover}>
                {PRODUCTS.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    className={styles.product}
                    aria-pressed={product.id === active}
                    onClick={() => setActive(product.id)}
                  >
                    <span className={cx(styles.tile, product.tile)}>
                      <Icon name={product.icon} size={20} />
                    </span>
                    <span>
                      <span className={styles.productName}>{product.name}</span>
                      <span className={cx(styles.productNote, product.id === opensNext && styles.productNoteNext)}>
                        {product.id === opensNext ? 'Opens next' : 'Explore product'}
                      </span>
                    </span>
                  </button>
                ))}

                <div
                  className={styles.ring}
                  style={{ transform: `translateY(${activeIndex * ROW_STEP}px)` }}
                  aria-hidden="true"
                >
                  <div key={`${active}-${paused}`} className={cx(styles.progress, !paused && styles.progressRunning)} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Card on the right: changes with the selected product */}
        <div className={cx(styles.card, styles.rise, styles.riseLate)} {...pauseOnHover}>
          <CardPage
            on={active === 'kyb'}
            product={PRODUCTS[0]!}
            title="Business checks"
            company={company}
            flash={flash}
            faces={['Y', 'S']}
            usersLabel="KYB plan users"
            usersCount="2 of 3"
          >
            {CHECKS.map((check, i) => (
              <div key={check.name} className={cx(styles.reveal, styles.check)} style={order(i + 1)}>
                <div className={styles.checkTop}>
                  <span className={styles.rowTitle}>{check.name}</span>
                  <Pill tone={check.tone}>{check.status}</Pill>
                </div>
                <div className={styles.checkBars}>
                  {[0, 1, 2, 3].map((step) => (
                    <span
                      key={step}
                      className={cx(styles.checkBar, step < check.done && styles[`bar_${check.tone}`])}
                    />
                  ))}
                  <span className={styles.checkCount}>{check.done} of 4 checks</span>
                </div>
              </div>
            ))}
          </CardPage>

          <CardPage
            on={active === 'e-invoicing'}
            product={PRODUCTS[1]!}
            title="Invoices"
            company={company}
            flash={flash}
            faces={['Y', 'O']}
            usersLabel="E-Invoicing plan users"
            usersCount="2 of 5"
          >
            <div className={styles.reveal} style={order(1)}>
              <div className={styles.total}>
                <span className={styles.totalAmount}>AED 48,200</span>
                <span className={styles.muted}>Sent in Dec</span>
              </div>
              <div className={styles.chart}>
                {MONTHS.map((month, i) => {
                  const current = i === MONTHS.length - 1;
                  return (
                    <div key={month.label} className={styles.month}>
                      <div
                        className={cx(styles.growUp, styles.monthBar, current && styles.monthBarOn)}
                        style={order(i, { height: month.height })}
                      />
                      <span className={cx(styles.monthLabel, current && styles.monthLabelOn)}>{month.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            {INVOICES.map((invoice, i) => (
              <div key={invoice.no} className={cx(styles.reveal, styles.row)} style={order(i + 2)}>
                <div className={styles.rowText}>
                  <div className={styles.rowTitle}>{invoice.to}</div>
                  <div className={styles.muted}>
                    {invoice.no}, {invoice.amount}
                  </div>
                </div>
                <Pill tone={invoice.tone}>{invoice.status}</Pill>
              </div>
            ))}
          </CardPage>

          <CardPage
            on={active === 'workspace'}
            product={PRODUCTS[2]!}
            title="Deals and tasks"
            company={company}
            flash={flash}
            faces={['Y', 'S', 'O', 'P']}
            usersLabel="Workspace users"
            usersCount="4 of 10"
          >
            <div className={cx(styles.reveal, styles.stages)} style={order(1)}>
              {STAGES.map((stage, i) => (
                <div key={stage.label} className={styles.stageItem} style={{ flexGrow: stage.grow }}>
                  <div
                    className={cx(styles.growRight, styles.stageBar)}
                    style={order(i, { background: stage.color })}
                  />
                  <div className={styles.stageCount}>{stage.count}</div>
                  <div className={styles.muted}>{stage.label}</div>
                </div>
              ))}
            </div>
            {TASKS.map((task, i) => (
              <div key={task.title} className={cx(styles.reveal, styles.row)} style={order(i + 2)}>
                {task.done ? <DoneMark /> : <span className={styles.todo} />}
                <div className={styles.rowText}>
                  <div className={cx(styles.rowTitle, task.done && styles.rowTitleDone)}>{task.title}</div>
                  <div className={styles.muted}>{task.owner}</div>
                </div>
                <span className={styles.muted}>{task.when}</span>
              </div>
            ))}
          </CardPage>

          <CardPage
            on={active === 'suite'}
            product={PRODUCTS[3]!}
            title="Finance and operations"
            company={company}
            flash={flash}
            faces={['Y', 'S', 'O']}
            usersLabel="Suite users"
            usersCount="3 of 25"
          >
            <div className={cx(styles.reveal, styles.stats)} style={order(1)}>
              {SUITE_STATS.map((stat) => (
                <div key={stat.label} className={styles.stat}>
                  <div className={styles.statValue}>{stat.value}</div>
                  <div className={styles.muted}>{stat.label}</div>
                </div>
              ))}
            </div>
            {SUITE_ROWS.map((row, i) => (
              <div key={row.title} className={cx(styles.reveal, styles.row)} style={order(i + 2)}>
                <div className={styles.rowText}>
                  <div className={styles.rowTitle}>{row.title}</div>
                  <div className={styles.muted}>{row.note}</div>
                </div>
                <Pill tone={row.tone}>{row.status}</Pill>
              </div>
            ))}
          </CardPage>
        </div>

        {/* Invoice status box */}
        <div className={cx(styles.status, styles.rise, styles.riseLast)}>
          <div className={styles.statusTop}>
            <Icon name="invoice" size={18} />
            <div className={styles.statusText}>
              Invoice from <strong>{company}</strong>
            </div>
          </div>
          <div className={styles.steps}>
            <span className={styles.step}>Sent</span>
            <span className={styles.stepLine} />
            <span className={styles.step}>Validated</span>
            <span className={styles.stepLine} />
            <span className={cx(styles.step, styles.stepDone)}>Delivered</span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Small parts                                                         */
/* ------------------------------------------------------------------ */

type CardPageProps = {
  on: boolean;
  product: (typeof PRODUCTS)[number];
  title: string;
  company: string;
  flash: string | false | undefined;
  faces: Face[];
  usersLabel: string;
  usersCount: string;
  children: ReactNode;
};

function CardPage({ on, product, title, company, flash, faces, usersLabel, usersCount, children }: CardPageProps) {
  return (
    <div className={cx(styles.cardPage, on && styles.cardPageOn)} aria-hidden={!on}>
      <div className={cx(styles.reveal, styles.cardHead)} style={order(0)}>
        <span className={cx(styles.tile, styles.tileSmall, product.tile)}>
          <Icon name={product.icon} size={20} />
        </span>
        <div className={styles.rowText}>
          <div className={styles.cardTitle}>{title}</div>
          <div key={company} className={cx(styles.cardCompany, flash)}>
            {company}
          </div>
        </div>
      </div>

      <div className={styles.cardBody}>{children}</div>

      <div className={cx(styles.reveal, styles.cardFoot)} style={order(5)}>
        <div className={styles.faces}>
          {faces.map((face) => (
            <span key={face} className={styles.face} style={FACES[face]}>
              {face}
            </span>
          ))}
        </div>
        <span className={styles.footLabel}>{usersLabel}</span>
        <span className={styles.footCount}>{usersCount}</span>
      </div>
    </div>
  );
}

function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={cx(styles.pill, styles[`pill_${tone}`])}>{children}</span>;
}

function DoneMark() {
  return (
    <svg className={styles.doneMark} width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="10" fill="#a04bb3" />
      <path
        d="M6 10.3l2.7 2.7L14 7.5"
        fill="none"
        stroke="#ffffff"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Icons                                                               */
/* ------------------------------------------------------------------ */

const ICONS = {
  shield: (
    <>
      <path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" />
      <path d="M9 12l2 2 4-4" />
    </>
  ),
  invoice: (
    <>
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M9 11h7M9 15h7" />
    </>
  ),
  board: (
    <>
      <rect x="4" y="4" width="4.5" height="16" rx="1.5" />
      <rect x="10" y="4" width="4.5" height="10" rx="1.5" />
      <rect x="16" y="4" width="4.5" height="13" rx="1.5" />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </>
  ),
  box: (
    <>
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
      <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
    </>
  ),
  team: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20c0-3 3-5 6-5s6 2 6 5" />
      <path d="M16 5.5a3 3 0 0 1 0 5M18 15c2 .7 3 2.5 3 5" />
    </>
  ),
  card: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
      <path d="M3 10h18" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
    </>
  ),
  layers: (
    <>
      <path d="M12 3l9 5-9 5-9-5z" />
      <path d="M3 12.5l9 5 9-5M3 17l9 5 9-5" />
    </>
  ),
  chevron: <path d="M7 10l5 5 5-5" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="M20 20l-4.5-4.5" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
      <path d="M10 20.5h4" />
    </>
  ),
} satisfies Record<string, ReactNode>;

type IconName = keyof typeof ICONS;

function Icon({ name, size }: { name: IconName; size: number }) {
  return (
    <svg
      className={styles.icon}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}
