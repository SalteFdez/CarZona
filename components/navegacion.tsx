import type { Sesion } from "../lib/sesion";
import { Menu } from "./menu";

// Los enlaces de admin se ocultan por comodidad; el permiso lo controla cada página con su guard.
const ENLACES: { href: string; texto: string; soloAdmin?: boolean }[] = [
  { href: "/", texto: "Registrar cliente" },
  { href: "/presupuestos", texto: "Presupuestos" },
  { href: "/servis", texto: "Servis en curso" },
  { href: "/servis/nuevo", texto: "Ingresar a servis" },
  { href: "/ventas", texto: "Ventas" },
  { href: "/gastos", texto: "Gastos", soloAdmin: true },
  { href: "/caja", texto: "Caja", soloAdmin: true },
  { href: "/cierres", texto: "Cierres", soloAdmin: true },
  { href: "/clientes", texto: "Clientes" },
  { href: "/comprobantes", texto: "Comprobantes", soloAdmin: true },
  { href: "/empleados", texto: "Empleados", soloAdmin: true },
];

export function Navegacion({
  sesion,
  salir,
}: {
  sesion: Sesion;
  salir: () => Promise<void>;
}) {
  const visibles = ENLACES.filter(
    (enlace) => !enlace.soloAdmin || sesion.rol === "admin",
  );
  return (
    <header className="navegacion">
      <Menu enlaces={visibles.map(({ href, texto }) => ({ href, texto }))} />
      <form action={salir}>
        <span>{sesion.nombre}</span>
        <button type="submit" className="secundario">
          Salir
        </button>
      </form>
    </header>
  );
}
