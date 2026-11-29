import type { BadgeTone } from "../types/ui";
import type { BusyEntry } from "../types/defense";

const hhmm = (iso: string) =>
  new Date(iso).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });

type LiveStatus = { label: string; tone: BadgeTone };

export function professorLiveStatus(entry?: BusyEntry): LiveStatus {
  return entry
    ? { label: `En jury jusqu'à ${hhmm(entry.until)}`, tone: "danger" }
    : { label: "Disponible", tone: "success" };
}

export function roomLiveStatus(entry?: BusyEntry): LiveStatus {
  return entry
    ? { label: `Occupée jusqu'à ${hhmm(entry.until)}`, tone: "danger" }
    : { label: "Libre", tone: "success" };
}