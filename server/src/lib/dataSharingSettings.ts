import { cached, invalidateCache } from "./cache";
import { prisma } from "./prisma";

const SETTINGS_ID = "default";
const SETTINGS_CACHE_KEY = "settings:gov-data-sharing";
const SETTINGS_TTL_SECONDS = 120;

export interface DataSharingPermissions {
  showOverviewSummary: boolean;
  showWasteAnalysisReport: boolean;
  showHotspotsAndTrends: boolean;
  showCollectorDetails: boolean;
  showHandovers: boolean;
  showReportsExport: boolean;
}

export interface DataSharingSettingsRecord extends DataSharingPermissions {
  id: string;
  updatedAt: Date;
}

export type DataSharingSettings = DataSharingSettingsRecord;

export async function getDataSharingSettings(): Promise<DataSharingSettingsRecord> {
  const row = await cached(SETTINGS_CACHE_KEY, SETTINGS_TTL_SECONDS, async () => {
    const existing = await prisma.governmentDataSharingSettings.findUnique({ where: { id: SETTINGS_ID } });
    if (existing) return existing;
    return prisma.governmentDataSharingSettings.create({ data: { id: SETTINGS_ID } });
  });
  return {
    ...row,
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt : new Date(row.updatedAt),
  };
}

export async function updateDataSharingSettings(
  data: Partial<DataSharingPermissions>,
): Promise<DataSharingSettingsRecord> {
  const updated = await prisma.governmentDataSharingSettings.upsert({
    where: { id: SETTINGS_ID },
    create: { id: SETTINGS_ID, ...data },
    update: data,
  });
  await invalidateCache(SETTINGS_CACHE_KEY);
  return updated;
}

export function pickPermissionFlags(settings: DataSharingPermissions): DataSharingPermissions {
  return {
    showOverviewSummary: settings.showOverviewSummary,
    showWasteAnalysisReport: settings.showWasteAnalysisReport,
    showHotspotsAndTrends: settings.showHotspotsAndTrends,
    showCollectorDetails: settings.showCollectorDetails,
    showHandovers: settings.showHandovers,
    showReportsExport: settings.showReportsExport,
  };
}
