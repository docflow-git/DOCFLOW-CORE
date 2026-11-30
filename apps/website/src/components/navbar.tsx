"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@docflow/ui";
import { useAuth } from "@/components/auth-provider";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { UserMenu } from "@/components/user-menu";

export function Navbar() {
  const { signedIn, signIn, signUp } = useAuth();

  return (
    <header className="border-b border-border bg-background">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="DocFlow home" className="rounded-md outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          <Logo />
        </Link>

        <div className="flex items-center gap-1 sm:gap-2">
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
              <LanguageSwitcher />
              <UserMenu />
            </>
          ) : (
            <>
              <LanguageSwitcher />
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
