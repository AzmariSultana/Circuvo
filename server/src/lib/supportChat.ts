import { Prisma, Role, SupportThreadStatus } from "@prisma/client";
import { z } from "zod";
import { env } from "./env";
import { logger } from "./logger";
import { prisma } from "./prisma";
import { createNotification } from "./notifications";
import { paginateResults, paginationArgs, paginationQuerySchema } from "./pagination";
import { buildPhoneSearchVariants, parseAdminSearchQuery } from "./adminSearch";
import { recordAdminAudit } from "./adminAudit";
import { getIO, userRoomName } from "../realtime/socket";
import {
  ADMIN_SUPPORT_ROOM,
  SUPPORT_MESSAGE_EVENT,
  SUPPORT_THREAD_UPDATED_EVENT,
} from "../realtime/events";

export const DEFAULT_SUPPORT_HOTLINE = "01234567891";
export const MAX_SUPPORT_MESSAGE_LENGTH = 1500;
export const MAX_SUPPORT_PREVIEW_LENGTH = 140;

export function getSupportHotline(): string {
  return env.SUPPORT_HOTLINE || DEFAULT_SUPPORT_HOTLINE;
}

export function buildSupportPreview(content: string): string {
  const collapsed = content.replace(/\s+/g, " ").trim();
  if (collapsed.length <= MAX_SUPPORT_PREVIEW_LENGTH) return collapsed;
  return `${collapsed.slice(0, MAX_SUPPORT_PREVIEW_LENGTH - 3).trimEnd()}...`;
}

export const sendSupportMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Message is required")
    .max(MAX_SUPPORT_MESSAGE_LENGTH, `Messages can be at most ${MAX_SUPPORT_MESSAGE_LENGTH} characters`),
});

export const adminSupportThreadsQuerySchema = paginationQuerySchema.extend({
  limit: z.coerce.number().min(1).max(50).default(25),
  status: z.enum(["ALL", "OPEN", "RESOLVED"]).default("OPEN"),
  search: z.string().trim().max(200).optional(),
});

export const updateSupportThreadStatusSchema = z.object({
  status: z.nativeEnum(SupportThreadStatus),
});

export const supportMessagesQuerySchema = paginationQuerySchema.extend({
  limit: z.coerce.number().min(1).max(100).default(40),
});

const supportThreadInclude = {
  user: {
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      role: true,
      avatarUrl: true,
    },
  },
} satisfies Prisma.SupportThreadInclude;

function emitSupportEvent(rooms: string[], event: string, payload: unknown): void {
  try {
    const io = getIO();
    for (const room of rooms) {
      const emitter = io.to(room) as unknown as {
        emit: (ev: string, data: unknown) => void;
      };
      emitter.emit(event, payload);
    }
  } catch (err) {
    logger.debug({ err, event }, "Skipped real-time broadcast for support event");
  }
}

export async function getSupportThreadForUser(
  userId: string,
  query: z.infer<typeof supportMessagesQuerySchema>,
) {
  const thread = await prisma.supportThread.findUnique({
    where: { userId },
    select: {
      id: true,
      userId: true,
      status: true,
      lastMessageAt: true,
      lastMessagePreview: true,
      unreadByUser: true,
      unreadByAdmin: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!thread) {
    return {
      hotline: getSupportHotline(),
      thread: null,
      messages: [],
      nextCursor: null,
    };
  }

  const rawMessages = await prisma.supportMessage.findMany({
    where: { threadId: thread.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...paginationArgs(query),
    select: {
      id: true,
      threadId: true,
      senderId: true,
      senderRole: true,
      content: true,
      createdAt: true,
    },
  });

  const { items, nextCursor } = paginateResults(rawMessages, query.limit);

  return {
    hotline: getSupportHotline(),
    thread,
    messages: items.reverse(),
    nextCursor,
  };
}

export async function sendUserSupportMessage(userId: string, role: Role, content: string) {
  const trimmed = content.trim();
  const preview = buildSupportPreview(trimmed);
  const now = new Date();

  const { thread, message } = await prisma.$transaction(async (tx) => {
    const upsertedThread = await tx.supportThread.upsert({
      where: { userId },
      create: {
        userId,
        status: SupportThreadStatus.OPEN,
        lastMessageAt: now,
        lastMessagePreview: preview,
        unreadByAdmin: 1,
        unreadByUser: 0,
      },
      update: {
        status: SupportThreadStatus.OPEN,
        lastMessageAt: now,
        lastMessagePreview: preview,
        unreadByAdmin: { increment: 1 },
      },
      include: supportThreadInclude,
    });

    const createdMessage = await tx.supportMessage.create({
      data: {
        threadId: upsertedThread.id,
        senderId: userId,
        senderRole: role,
        content: trimmed,
      },
      select: {
        id: true,
        threadId: true,
        senderId: true,
        senderRole: true,
        content: true,
        createdAt: true,
      },
    });

    return { thread: upsertedThread, message: createdMessage };
  });

  emitSupportEvent(
    [ADMIN_SUPPORT_ROOM, userRoomName(userId)],
    SUPPORT_MESSAGE_EVENT,
    { threadId: thread.id, message, thread },
  );
  emitSupportEvent([ADMIN_SUPPORT_ROOM], SUPPORT_THREAD_UPDATED_EVENT, { thread });

  return { thread, message };
}

export async function markSupportThreadReadByUser(userId: string): Promise<void> {
  await prisma.supportThread.updateMany({
    where: { userId, unreadByUser: { gt: 0 } },
    data: { unreadByUser: 0 },
  });
}

export function buildAdminSupportSearchWhere(search?: string): Prisma.SupportThreadWhereInput | undefined {
  if (!search) return undefined;
  const parsed = parseAdminSearchQuery(search);
  const orClauses: Prisma.SupportThreadWhereInput[] = [];

  if (parsed.exactId) {
    orClauses.push({ id: parsed.exactId }, { userId: parsed.exactId });
  }
  if (parsed.textQuery) {
    const q = parsed.textQuery;
    const phoneVariants = buildPhoneSearchVariants(q);
    orClauses.push(
      { user: { fullName: { contains: q, mode: "insensitive" } } },
      { user: { email: { contains: q, mode: "insensitive" } } },
      ...phoneVariants.map((prefix) => ({ user: { phone: { startsWith: prefix } } })),
    );
  }

  return orClauses.length > 0 ? { OR: orClauses } : undefined;
}

export async function listAdminSupportThreads(
  query: z.infer<typeof adminSupportThreadsQuerySchema>,
) {
  const searchWhere = buildAdminSupportSearchWhere(query.search);

  const threads = await prisma.supportThread.findMany({
    where: {
      ...(query.status !== "ALL" ? { status: query.status } : {}),
      ...(searchWhere ?? {}),
    },
    orderBy: [{ lastMessageAt: "desc" }, { id: "desc" }],
    ...paginationArgs(query),
    include: supportThreadInclude,
  });

  const { items, nextCursor } = paginateResults(threads, query.limit);
  return { items, nextCursor };
}

export async function getAdminSupportThreadMessages(
  threadId: string,
  query: z.infer<typeof supportMessagesQuerySchema>,
) {
  const thread = await prisma.supportThread.findUnique({
    where: { id: threadId },
    include: supportThreadInclude,
  });

  if (!thread) {
    return null;
  }

  const rawMessages = await prisma.supportMessage.findMany({
    where: { threadId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...paginationArgs(query),
    select: {
      id: true,
      threadId: true,
      senderId: true,
      senderRole: true,
      content: true,
      createdAt: true,
    },
  });

  const { items, nextCursor } = paginateResults(rawMessages, query.limit);

  return {
    thread,
    messages: items.reverse(),
    nextCursor,
  };
}

export async function sendAdminSupportMessage(adminId: string, threadId: string, content: string) {
  const existing = await prisma.supportThread.findUnique({
    where: { id: threadId },
    include: supportThreadInclude,
  });

  if (!existing) {
    return null;
  }

  const trimmed = content.trim();
  const preview = buildSupportPreview(trimmed);
  const now = new Date();

  const { thread, message } = await prisma.$transaction(async (tx) => {
    const updatedThread = await tx.supportThread.update({
      where: { id: threadId },
      data: {
        status: SupportThreadStatus.OPEN,
        lastMessageAt: now,
        lastMessagePreview: preview,
        unreadByUser: { increment: 1 },
        unreadByAdmin: 0,
      },
      include: supportThreadInclude,
    });

    const createdMessage = await tx.supportMessage.create({
      data: {
        threadId,
        senderId: adminId,
        senderRole: Role.ADMIN,
        content: trimmed,
      },
      select: {
        id: true,
        threadId: true,
        senderId: true,
        senderRole: true,
        content: true,
        createdAt: true,
      },
    });

    return { thread: updatedThread, message: createdMessage };
  });

  emitSupportEvent(
    [userRoomName(existing.userId), ADMIN_SUPPORT_ROOM],
    SUPPORT_MESSAGE_EVENT,
    { threadId: thread.id, message, thread },
  );
  emitSupportEvent(
    [userRoomName(existing.userId), ADMIN_SUPPORT_ROOM],
    SUPPORT_THREAD_UPDATED_EVENT,
    { thread },
  );

  // Also trigger in-app notification + free Web Push when the user isn't looking at the chat.
  void createNotification({
    userId: existing.userId,
    type: "SUPPORT_MESSAGE",
    template: { kind: "SUPPORT_REPLY", preview },
    url: existing.user.role === "COLLECTOR" ? "/collector?support=chat" : "/dashboard?support=chat",
    userRole: existing.user.role,
  });

  return { thread, message };
}

export async function markSupportThreadReadByAdmin(threadId: string) {
  const existing = await prisma.supportThread.findUnique({
    where: { id: threadId },
    include: supportThreadInclude,
  });
  if (!existing) return null;

  if (existing.unreadByAdmin === 0) {
    return existing;
  }

  const updated = await prisma.supportThread.update({
    where: { id: threadId },
    data: { unreadByAdmin: 0 },
    include: supportThreadInclude,
  });

  emitSupportEvent([ADMIN_SUPPORT_ROOM], SUPPORT_THREAD_UPDATED_EVENT, { thread: updated });
  return updated;
}

export async function updateAdminSupportThreadStatus(
  adminId: string,
  threadId: string,
  status: SupportThreadStatus,
) {
  const existing = await prisma.supportThread.findUnique({
    where: { id: threadId },
    include: supportThreadInclude,
  });
  if (!existing) return null;

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.supportThread.update({
      where: { id: threadId },
      data: {
        status,
        ...(status === SupportThreadStatus.RESOLVED ? { unreadByAdmin: 0 } : {}),
      },
      include: supportThreadInclude,
    });

    if (existing.status !== status) {
      await recordAdminAudit(tx, {
        adminId,
        action: status === SupportThreadStatus.RESOLVED ? "SUPPORT_THREAD_RESOLVE" : "SUPPORT_THREAD_REOPEN",
        entityType: "SUPPORT_THREAD",
        entityId: threadId,
        metadata: { userId: existing.userId, previousStatus: existing.status, nextStatus: status },
      });
    }

    return next;
  });

  emitSupportEvent(
    [userRoomName(existing.userId), ADMIN_SUPPORT_ROOM],
    SUPPORT_THREAD_UPDATED_EVENT,
    { thread: updated },
  );

  return updated;
}
