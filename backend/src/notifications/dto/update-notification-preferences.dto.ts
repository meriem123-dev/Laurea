import { IsBoolean, IsOptional } from "class-validator";

// seuls les champs envoyés changent
export class UpdateNotificationPreferencesDto {
  @IsOptional() @IsBoolean() emailNotifications?: boolean;
  @IsOptional() @IsBoolean() defense?: boolean;
  @IsOptional() @IsBoolean() project?: boolean;
  @IsOptional() @IsBoolean() jury?: boolean;
  @IsOptional() @IsBoolean() result?: boolean;
}