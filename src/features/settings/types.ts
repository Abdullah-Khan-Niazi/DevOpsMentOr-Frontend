/** USR-08/09: per-user preference key/value pair. */
export interface UserSetting {
  settingKey: string;
  settingValue: unknown;
}

/** USR-09 PATCH body: settings envelope per backend zod schema. */
export interface UpdateMySettingsInput {
  settings: Array<{ key: string; value: unknown }>;
}
