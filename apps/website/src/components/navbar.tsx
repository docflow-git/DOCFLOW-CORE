"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { Button } from "@docflow/ui";
import { useAuth } from "@/components/auth-provider";
import { LanguageSwitcher } from "@/components/language-switcher";
import myDocFlowLogo from "@/assets/mydocflow.png";
import { UserMenu } from "@/components/user-menu";

/**
 * `links`: extra links for one page (e.g. its sections), shown before "All products" on wider screens.
 * `logo`: replaces the My DocFlow logo on one page (e.g. a partner page's joint logo).
 * `hideLanguage`: hides the language switcher on a page that is not translated yet.
 */
export function Navbar({ links = [], logo, hideLanguage }: { links?: { label: string; href: string }[]; logo?: ReactNode; hideLanguage?: boolean }) {
  const { signedIn, signIn, signUp } = useAuth();

  return (
    <header className="border-b border-border bg-background">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/all-products" aria-label="DocFlow home" className="rounded-md outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          {logo ?? <Image src={myDocFlowLogo} alt="DocFlow" className="h-9 w-auto" priority />}
        </Link>

        <div className="flex items-center gap-1 sm:gap-2">
          {links.map(({ label, href }) => (
            <a key={href} href={href} className="hidden rounded-full px-4 py-2 text-sm font-medium text-[#66677D] outline-none hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring md:block">
              {label}
            </a>
          ))}
          <Link href="/all-products" className="hidden rounded-full px-4 py-2 text-sm font-medium outline-none hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring sm:block">
            All products
          </Link>
          {signedIn ? (
            <>
              <button
                type="button"
                aria-label="Search"
                className="grid size-11 place-items-center rounded-full outline-none hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
              >
                <Search className="size-5" aria-hidden="true" />
              </button>
              {!hideLanguage && <LanguageSwitcher />}
              <UserMenu />
            </>
          ) : (
            <>
              {!hideLanguage && <LanguageSwitcher />}
              <Button type="button" variant="ghost" onClick={signIn} className="px-4">
                Sign in
              </Button>
              <Button type="button" onClick={signUp} className="px-5">
                Sign up
              </Button>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
