import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import * as argon2 from "argon2";
import { randomBytes } from "node:crypto";
import { Prisma, Role } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { AuthService } from "../auth/auth.service";
import { CreateTeacherDto } from "./dto/create-teacher.dto";
import { UpdateTeacherDto } from "./dto/update-teacher.dto";
import { NotificationsService } from "../notifications/notifications.service";
import { toRange } from "../defenses/defense-time.util";

// On n'expose jamais le passwordHash
// _count : nombre de projets encadrés et de jurys (affichés sur la carte du professeur)
const include = {
  user: { omit: { passwordHash: true } },
  _count: {
    select: {
      supervised: true, // projets dont il est l'encadrant
      coSupervised: true, // projets dont il est le co-encadrant
      presidedDefenses: true, // soutenances qu'il préside
      juryMemberships: true, // soutenances où il est juré
    },
  },
} as const;

@Injectable()
export class TeachersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly notifications: NotificationsService,
  ) {}

  // création enseignant avec compte non actif + mail d'activation (même mail que les étudiants)
  async create(dto: CreateTeacherDto) {
    const passwordHash = await argon2.hash(randomBytes(32).toString("hex"));
    try {
      const teacher = await this.prisma.teacher.create({
        data: {
          title: dto.title,
          specialty: dto.specialty,
          user: {
            create: {
              email: dto.email.toLowerCase(),
              passwordHash,
              firstName: dto.firstName,
              lastName: dto.lastName,
              role: Role.TEACHER,
            },
          },
        },
        include,
      });

      const emailSent = await this.auth.sendActivationLink(teacher.user);
      // message d'accueil, visible dès la première connexion
      await this.notifications.notifyUsers([teacher.user.id], {
        type: "SYSTEM",
        title: "Bienvenue sur Laurea",
        message: `Bonjour ${teacher.user.firstName}, votre compte est prêt. Vous retrouverez ici toutes les informations sur votre projet et votre soutenance.`,
        link: "/professor/projects",
      });
      return { ...teacher, emailSent };
    } catch (e) {
      this.handleUniqueError(e);
      throw e;
    }
  }

  // liste, filtrable par spécialité et par titre
  findAll(filters?: { specialty?: string; title?: string }) {
    return this.prisma.teacher.findMany({
      where: {
        title: filters?.title,
        specialty: filters?.specialty
          ? { equals: filters.specialty, mode: "insensitive" }
          : undefined,
      },
      include,
      orderBy: { user: { lastName: "asc" } },
    });
  }

  async findOne(id: string) {
    const teacher = await this.prisma.teacher.findUnique({
      where: { id },
      include,
    });
    if (!teacher) throw new NotFoundException(`Enseignant ${id} introuvable`);
    return teacher;
  }

  async update(id: string, dto: UpdateTeacherDto) {
    await this.findOne(id); // 404 si inexistant

    const { email, firstName, lastName, ...teacherFields } = dto;
    const userData: Prisma.UserUpdateWithoutTeacherInput = {
      email: email?.toLowerCase(),
      firstName,
      lastName,
    };

    try {
      return await this.prisma.teacher.update({
        where: { id },
        data: { ...teacherFields, user: { update: userData } },
        include,
      });
    } catch (e) {
      this.handleUniqueError(e);
      throw e;
    }
  }

  async remove(id: string) {
    const teacher = await this.findOne(id);
    // Supprimer le User supprime aussi le Teacher (onDelete: Cascade)
    try {
      await this.prisma.user.delete({ where: { id: teacher.userId } });
    } catch (e) {
      // P2003 : l'enseignant encadre un projet ou fait partie d'un jury
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === "P2003"
      ) {
        throw new ConflictException(
          "Cet enseignant encadre un projet ou fait partie d'un jury : retirez-le d'abord.",
        );
      }
      throw e;
    }
    return { deleted: true };
  }
  // profil de l'enseignant connecté
  async findByUserId(userId: string) {
    const teacher = await this.prisma.teacher.findUnique({
      where: { userId },
      include,
    });
    if (!teacher) throw new NotFoundException("Profil enseignant introuvable");
    return teacher;
  }

  async availability(at: Date = new Date()) {
    // jour calendaire local -> minuit UTC de ce jour, pour matcher le @db.Date
    const day = new Date(
      Date.UTC(at.getFullYear(), at.getMonth(), at.getDate()),
    );

    const defenses = await this.prisma.defense.findMany({
      where: { date: day },
      select: {
        id: true,
        date: true,
        time: true,
        duration: true,
        presidentId: true,
        members: { select: { teacherId: true } },
      },
    });

    const busy: Record<string, { defenseId: number; until: string }> = {};
    for (const d of defenses) {
      const { start, end } = toRange(d.date, d.time, d.duration);
      if (!(start <= at && at < end)) continue;

      const ids = [d.presidentId, ...d.members.map((m) => m.teacherId)];
      for (const teacherId of ids) {
        busy[teacherId] = { defenseId: d.id, until: end.toISOString() };
      }
    }
    return busy; // objet simple, sérialisable
  }

  private handleUniqueError(e: unknown) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      throw new ConflictException("Email déjà utilisé");
    }
  }
}
