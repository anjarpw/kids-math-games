import Link from "next/link";
import type { ReactNode } from "react";
import { ScaleButtons } from "./scale-buttons";
import "./game.css";

/** A menu screen: a headline, a fact line, a list of choices and an optional joke; `corner`, if any, across the top under the headline. */
export function Menu({ title, fact, back, corner, footnote, children }: { title: string; fact: string; back?: { href: string; label: string }; corner?: ReactNode; footnote?: string; children: ReactNode }) {
  return (
    <main className={`game menu${corner ? " menu-wide" : ""}`}>
      <div className="menu-scale">
        <ScaleButtons />
      </div>
      {back && (
        <Link href={back.href} className="back menu-back">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M14.5 5 7.5 12l7 7" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {back.label}
        </Link>
      )}
      <h1 className="title">{title}</h1>
      {corner && <div className="menu-top">{corner}</div>}
      <p className="fact">{fact}</p>
      <div className="levels">{children}</div>
      {footnote && <p className="footnote">{footnote}</p>}
    </main>
  );
}

/** One choice on a menu. Without `href` it is shown as not ready yet. */
export function MenuChoice({ href, art, name, description, note }: { href?: string; art?: ReactNode; name: string; description: string; note?: string }) {
  const body = (
    <>
      {art ?? <span className="level-art" />}
      <span className="level-name">{name}</span>
      <span className="level-description">{description}</span>
      <span className="level-range">{href ? note : "Coming soon"}</span>
    </>
  );
  return href ? (
    <Link href={href} className="level">
      {body}
    </Link>
  ) : (
    <div className="level level-soon" aria-disabled="true">
      {body}
    </div>
  );
}
