import Link from "next/link";
import type { ReactNode } from "react";
import type { User } from "@/lib/auth";
import { logout } from "@/lib/actions";
import { Emblem, Wordmark } from "./skull";

type Page = "library" | "add" | "crew";

/** Frame for signed-in pages. The nav sits at the bottom on phones and in the header on wide screens. */
export function Shell({ user, page, children }: { user: User; page?: Page; children: ReactNode }) {
  const link = (to: string, key: Page, label: string) => (
    <Link href={to} aria-current={page === key ? "page" : undefined}>{label}</Link>
  );
  return (
    <>
      <header className="top">
        <Link href="/" className="brand"><Wordmark /></Link>
        <form action={logout}><button className="text-button">Log out</button></form>
      </header>
      <nav className="nav" aria-label="Main">
        {link("/", "library", "Library")}
        {link("/songs/new", "add", "Add song")}
        {user.role === "owner" && link("/crew", "crew", "Crew")}
      </nav>
      <main className="page">{children}</main>
    </>
  );
}

/** Frame for signed-out pages. */
export function Gate({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <main className="gate">
      <Emblem className="gate-emblem" />
      <Wordmark className="gate-wordmark" />
      <h1>{heading}</h1>
      {children}
    </main>
  );
}
