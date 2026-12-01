"use client";

import { User } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/components/auth-provider";

/** Where signed-in customers open and manage their DocFlow products (Core Store). */
const ACCESS_URL = process.env.NEXT_PUBLIC_STORE_URL ?? "http://localhost:3003";

function Avatar({ className }: { className: string }) {
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#dfe1ea] text-white ${className}`}>
      <User className="mt-2 size-3/4 fill-white stroke-white" aria-hidden="true" />
    </span>
  );
}

/** Round avatar button shown when signed in. Opens a card with the user, "Access DocFlow", My account and Sign out. */
export function UserMenu() {
  const { user, signOut, manageAccount } = useAuth();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        className="grid size-11 place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Avatar className="size-10" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 overflow-hidden p-0">
        <div className="flex items-center gap-3 p-4">
          <Avatar className="size-14" />
          <div className="min-w-0">
            <p className="truncate text-base font-medium text-foreground">{user?.name ?? "Account"}</p>
            {user?.email && <p className="truncate text-xs text-muted-foreground">{user.email}</p>}
            <a
              href={ACCESS_URL}
              className="mt-1 inline-block rounded text-sm font-semibold text-foreground outline-none hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Access DocFlow
            </a>
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-sm font-medium">
          <button type="button" onClick={manageAccount} className="rounded text-primary outline-none hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-ring">
            My Account
          </button>
          <button type="button" onClick={signOut} className="rounded text-destructive outline-none hover:underline focus-visible:outline-2 focus-visible:outline-ring">
            Sign out
          </button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
