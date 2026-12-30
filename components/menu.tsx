"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Menu({ enlaces }: { enlaces: { href: string; texto: string }[] }) {
  const ruta = usePathname();
  const actual = enlaces
    .filter(({ href }) => ruta === href || (href !== "/" && ruta.startsWith(`${href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return (
    // key: al cambiar de página el menú vuelve a cerrarse.
    <details key={ruta} className="menu">
      <summary>Menú{actual ? `: ${actual.texto}` : ""}</summary>
      <nav aria-label="Principal">
        {enlaces.map(({ href, texto }) => (
          <Link
            key={href}
            href={href}
            aria-current={href === actual?.href ? "page" : undefined}
          >
            {texto}
          </Link>
        ))}
      </nav>
    </details>
  );
}
