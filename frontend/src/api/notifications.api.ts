import { http } from "./http";
import type { AppNotification } from "../types/notification";
import type { NotificationType } from "../types/notification";
// Le back renvoie déjà le format AppNotification (type en minuscules, lien dans `to`)
// Chaque utilisateur ne reçoit que ses propres notifications (token JWT)

export async function fetchMyNotifications(): Promise<AppNotification[]> {
  const { data } = await http.get<AppNotification[]>("api/notifications/me");
  return data;
}

export async function markNotificationAsRead(id: number): Promise<void> {
  await http.patch(`api/notifications/${id}/read`);
}

export async function markAllNotificationsAsRead(): Promise<void> {
  await http.patch("api/notifications/read-all");
}

export async function deleteNotification(id: number): Promise<void> {
  await http.delete(`api/notifications/${id}`);
}
// Réponse de GET/PATCH /api/notifications/preferences
export interface NotificationPreferences {
  emailNotifications: boolean;
  notifyTypes: Record<NotificationType, boolean>;
}

// seuls les champs envoyés changent
export type NotificationPreferencesPatch = Partial<
  { emailNotifications: boolean } & Record<Exclude<NotificationType, "system">, boolean>
>;

export async function fetchNotificationPreferences(): Promise<NotificationPreferences> {
  const { data } = await http.get<NotificationPreferences>("api/notifications/preferences");
  return data;
}

export async function updateNotificationPreferences(
  patch: NotificationPreferencesPatch,
): Promise<NotificationPreferences> {
  const { data } = await http.patch<NotificationPreferences>(
    "api/notifications/preferences",
    patch,
  );
  return data;
}