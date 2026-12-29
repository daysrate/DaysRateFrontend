import { getCurrentRates, getHistoricalRates } from "@/lib/api/endpoints";
import type { HistoricalRates, Quotation } from "@/lib/api/types";

export type BoardRow = { pair: string; current: Quotation[] | null; history: HistoricalRates | null };

/** The provider types the landing board can be narrowed to, as the backend names them. */
export const BOARD_TYPES = [
  { value: "", label: "All", plural: "" },
  { value: "REMITTANCE_PROVIDER", label: "Remittance", plural: "remittance providers" },
  { value: "BUREAU_DE_CHANGE", label: "Bureau de change", plural: "bureaux de change" },
  { value: "BANK", label: "Banks", plural: "banks" },
] as const;

/**
 * Current rates and history for each pair, for every provider or one type.
 * A pair whose figures fail to load keeps its row, with dashes.
 */
export async function loadBoardRows(pairs: string[], institutionType = ""): Promise<BoardRow[]> {
  const type = institutionType || undefined;
  const [current, histories] = await Promise.all([
    Promise.allSettled(pairs.map((pair) => getCurrentRates(pair, type))),
    Promise.allSettled(pairs.map((pair) => getHistoricalRates({ pair, institution_type: type }))),
  ]);
  return pairs.map((pair, i) => {
    const c = current[i];
    const h = histories[i];
    return { pair, current: c.status === "fulfilled" ? c.value : null, history: h.status === "fulfilled" ? h.value : null };
  });
}
