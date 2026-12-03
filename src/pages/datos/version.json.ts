import type { APIRoute } from "astro";
import { HOY_EXTREMADURA } from "../../data/precios";

export const GET: APIRoute = () => {
  return new Response(
    JSON.stringify({
      fechaMiteco: HOY_EXTREMADURA.fechaMiteco,
      fechaLegible: HOY_EXTREMADURA.fechaLegible
    }),
    {
      headers: {
        "Content-Type": "application/json; charset=utf-8"
      }
    }
  );
};
