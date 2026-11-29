import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// copie la même config que dans prisma.service.ts si elle est différente
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const now = new Date();
  const start = new Date(now.getTime() - 5 * 60_000); // commencée il y a 5 min
  const hh = String(start.getHours()).padStart(2, "0");
  const mm = String(start.getMinutes()).padStart(2, "0");

  // @db.Date = minuit UTC du jour calendaire local
  const date = new Date(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()),
  );

  // un projet qui n'a pas encore de soutenance (relation 1-1)
  const project = await prisma.project.findFirst({
    where: { defense: null },
  });
  const room = await prisma.room.findFirst();
  const teachers = await prisma.teacher.findMany({ take: 3 });

  if (!project || !room || teachers.length < 2) {
    throw new Error(
      "Il faut au moins 1 projet sans soutenance, 1 salle et 2 enseignants.",
    );
  }

  const [president, ...jurors] = teachers;

  const defense = await prisma.defense.create({
    data: {
      projectId: project.id,
      date,
      time: `${hh}:${mm}`,
      duration: 120, // 2h, pour avoir de la marge pour tester
      roomId: room.id,
      presidentId: president.id,
      members: {
        create: jurors.map((t, i) => ({ teacherId: t.id, position: i + 1 })),
      },
    },
  });

  console.log(
    `Soutenance #${defense.id} créée : ${hh}:${mm} (120 min), salle ${room.name}`,
  );
  console.log(
    `Président : ${president.id} | Jurés : ${jurors.map((t) => t.id).join(", ")}`,
  );
}

main().finally(() => prisma.$disconnect());