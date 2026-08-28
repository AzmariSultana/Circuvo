import { prisma } from "./prisma";

const SETTINGS_ID = "default";

export type DataSharingSettings = Awaited<ReturnType<typeof getDataSharingSettings>>;

export async function getDataSharingSettings() {
  const existing = await prisma.governmentDataSharingSettings.findUnique({ where: { id: SETTINGS_ID } });
  if (existing) return existing;
  return prisma.governmentDataSharingSettings.create({ data: { id: SETTINGS_ID } });
}

export async function updateDataSharingSettings(data: Partial<Omit<DataSharingSettings, "id" | "updatedAt">>) {
  return prisma.governmentDataSharingSettings.upsert({
    where: { id: SETTINGS_ID },
    create: { id: SETTINGS_ID, ...data },
    update: data,
  });
}
