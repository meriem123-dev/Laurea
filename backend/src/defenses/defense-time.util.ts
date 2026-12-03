export function toRange(date: Date, time: string, duration: number) {
  const [h, m] = time.split(":").map(Number);
  // date = minuit UTC du jour de la soutenance -> on récupère Y/M/D en UTC
  // puis on construit l'heure LOCALE (TZ=Africa/Algiers sur le serveur)
  const start = new Date(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    h,
    m,
    0,
    0,
  );
  const end = new Date(start.getTime() + duration * 60_000);
  return { start, end };
}

export function overlaps(a: { start: Date; end: Date }, b: { start: Date; end: Date }) {
  return a.start < b.end && b.start < a.end;
}