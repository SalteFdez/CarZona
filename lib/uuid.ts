// Sin dependencias del servidor: lo usan también los módulos que llegan al navegador.
export function esUuid(valor: unknown): valor is string {
  return (
    typeof valor === "string" &&
    /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(valor)
  );
}
