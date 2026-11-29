import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import { NotificationType, Role } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { MailService } from "../auth/mail.service";
import { UpdateNotificationPreferencesDto } from "./dto/update-notification-preferences.dto";

// contenu d'une notification (le destinataire est choisi par la méthode appelée)
export interface NotificationInput {
  type: NotificationType;
  title: string;
  message: string;
  link?: string; // page ouverte au clic
}

// nombre de notifications renvoyées (les plus récentes)
const LIST_LIMIT = 50;

type Preference = {
  email: boolean;
  defense: boolean;
  project: boolean;
  jury: boolean;
  result: boolean;
};

// utilisateur sans préférences enregistrées : tout est activé
const DEFAULT_PREFERENCE: Preference = {
  email: true, // mettre false pour désactiver la copie e-mail par défaut
  defense: true,
  project: true,
  jury: true,
  result: true,
};

// catégorie -> colonne de préférence (SYSTEM : toujours envoyé)
const PREF_FIELD: Record<
  Exclude<NotificationType, "SYSTEM">,
  keyof Omit<Preference, "email">
> = {
  DEFENSE: "defense",
  PROJECT: "project",
  JURY: "jury",
  RESULT: "result",
};

// soutenances et jurys ont déjà leurs e-mails officiels (convocations, liens de réponse) :
// la copie par e-mail ne concerne que les catégories sans e-mail
const EMAIL_COPY_TYPES: NotificationType[] = ["PROJECT", "RESULT"];

// même format que le type Settings du front
const toSettings = (p: Preference) => ({
  emailNotifications: p.email,
  notifyTypes: {
    defense: p.defense,
    project: p.project,
    jury: p.jury,
    result: p.result,
    system: true,
  },
});


@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

    constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  /* ---------- Création (appelée par les autres modules) ---------- */

   // une notification ne doit jamais faire échouer l'action principale (planifier, valider…) :
  // en cas d'erreur on l'écrit dans les logs et on continue
  async notifyUsers(userIds: string[], input: NotificationInput) {
    const ids = [...new Set(userIds.filter(Boolean))];
    if (ids.length === 0) return;
    try {
      const prefs = await this.prisma.notificationPreference.findMany({
        where: { userId: { in: ids } },
      });
      const prefOf = (id: string) =>
        prefs.find((p) => p.userId === id) ?? DEFAULT_PREFERENCE;

      // catégorie désactivée par l'utilisateur : rien n'est créé pour lui
      const recipients = ids.filter((id) => {
        if (input.type === "SYSTEM") return true;
        return prefOf(id)[PREF_FIELD[input.type]];
      });
      if (recipients.length === 0) return;

      await this.prisma.notification.createMany({
        data: recipients.map((userId) => ({ userId, ...input })),
      });

      // copie par e-mail en arrière-plan : l'action principale n'attend pas Mailjet
      if (EMAIL_COPY_TYPES.includes(input.type)) {
        const emailIds = recipients.filter((id) => prefOf(id).email);
        void this.sendEmailCopies(emailIds, input);
      }
    } catch (e) {
      this.logger.error(`Notification non créée : ${input.title}`, e as Error);
    }
  }

  private async sendEmailCopies(userIds: string[], input: NotificationInput) {
    if (userIds.length === 0) return;
    try {
      const users = await this.prisma.user.findMany({
        where: { id: { in: userIds }, isActive: true },
        select: { email: true },
      });
      await Promise.all(
        users.map((u) => this.mail.sendNotificationCopy(u.email, input)),
      );
    } catch (e) {
      this.logger.error(`Copie e-mail non envoyée : ${input.title}`, e as Error);
    }
  }
  // tous les comptes administrateur
  async notifyAdmins(input: NotificationInput) {
    const admins = await this.prisma.user.findMany({
      where: { role: Role.ADMIN_STAFF },
      select: { id: true },
    });
    await this.notifyUsers(
      admins.map((a) => a.id),
      input,
    );
  }

  // enseignants (ids de la table Teacher)
  async notifyTeachers(
    teacherIds: (string | null | undefined)[],
    input: NotificationInput,
  ) {
    const ids = teacherIds.filter((id): id is string => !!id);
    if (ids.length === 0) return;
    const teachers = await this.prisma.teacher.findMany({
      where: { id: { in: ids } },
      select: { userId: true },
    });
    await this.notifyUsers(
      teachers.map((t) => t.userId),
      input,
    );
  }

  // étudiants d'un projet
  async notifyProjectStudents(projectId: string, input: NotificationInput) {
    const students = await this.prisma.student.findMany({
      where: { projectId },
      select: { userId: true },
    });
    await this.notifyUsers(
      students.map((s) => s.userId),
      input,
    );
  }
  /* ---------- Préférences (routes /notifications/preferences) ---------- */

  async getPreferences(userId: string) {
    const p = await this.prisma.notificationPreference.findUnique({
      where: { userId },
    });
    return toSettings(p ?? DEFAULT_PREFERENCE);
  }

  async updatePreferences(userId: string, dto: UpdateNotificationPreferencesDto) {
    const data = {
      email: dto.emailNotifications,
      defense: dto.defense,
      project: dto.project,
      jury: dto.jury,
      result: dto.result,
    };
    // première modification : la ligne est créée (les champs non envoyés restent à true)
    const p = await this.prisma.notificationPreference.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
    return toSettings(p);
  }
  /* ---------- Lecture / mise à jour (routes /notifications) ---------- */

  async findMine(userId: string) {
    const items = await this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: LIST_LIMIT,
    });
    // même format que le type AppNotification du front
    return items.map((n) => ({
      id: n.id,
      type: n.type.toLowerCase(),
      title: n.title,
      message: n.message,
      createdAt: n.createdAt.toISOString(),
      read: n.read,
      to: n.link ?? undefined,
    }));
  }

  async markAsRead(userId: string, id: number) {
    await this.ensureMine(userId, id);
    await this.prisma.notification.update({
      where: { id },
      data: { read: true },
    });
    return { read: true };
  }

  async markAllAsRead(userId: string) {
    const { count } = await this.prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });
    return { updated: count };
  }

  async remove(userId: string, id: number) {
    await this.ensureMine(userId, id);
    await this.prisma.notification.delete({ where: { id } });
    return { deleted: true };
  }

  // on ne touche qu'à ses propres notifications (sinon 404, sans dire qu'elle existe)
  private async ensureMine(userId: string, id: number) {
    const found = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!found) throw new NotFoundException("Notification introuvable.");
  }
}
