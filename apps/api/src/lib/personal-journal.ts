import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  journalResponseSchema,
  journalStoreSchema,
  type JournalEntry,
  type JournalEntryMutation,
  type JournalResponse,
  type JournalStore
} from "@music-radio/domain";

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const logsDir = path.resolve(moduleDir, "..", "..", "logs");
const journalFilePath = path.join(logsDir, "station-journal.json");

mkdirSync(logsDir, {
  recursive: true
});

function buildEmptyJournalStore(): JournalStore {
  return journalStoreSchema.parse({
    version: 1,
    updated_at: new Date().toISOString(),
    entries: []
  });
}

function sortEntries(entries: JournalEntry[]): JournalEntry[] {
  return [...entries].sort((left, right) => {
    if (left.date !== right.date) {
      return left.date.localeCompare(right.date);
    }

    if ((left.start_time ?? "") !== (right.start_time ?? "")) {
      return (left.start_time ?? "").localeCompare(right.start_time ?? "");
    }

    return left.updated_at.localeCompare(right.updated_at);
  });
}

function writeJournalStore(store: JournalStore) {
  const normalized = journalStoreSchema.parse({
    ...store,
    updated_at: new Date().toISOString(),
    entries: sortEntries(store.entries)
  });

  writeFileSync(journalFilePath, JSON.stringify(normalized, null, 2), "utf8");

  return normalized;
}

export function getJournalFilePath() {
  return journalFilePath;
}

export function readJournalStore(): JournalStore {
  if (!existsSync(journalFilePath)) {
    return writeJournalStore(buildEmptyJournalStore());
  }

  try {
    const raw = readFileSync(journalFilePath, "utf8");
    const parsed = journalStoreSchema.parse(JSON.parse(raw));
    return {
      ...parsed,
      entries: sortEntries(parsed.entries)
    };
  } catch {
    return writeJournalStore(buildEmptyJournalStore());
  }
}

function toJournalResponse(store: JournalStore): JournalResponse {
  return journalResponseSchema.parse({
    updated_at: store.updated_at,
    log_file: journalFilePath,
    entries: store.entries
  });
}

export function listJournalEntries(): JournalResponse {
  return toJournalResponse(readJournalStore());
}

export function createJournalEntry(input: JournalEntryMutation): JournalResponse {
  const store = readJournalStore();
  const now = new Date().toISOString();
  const nextEntry: JournalEntry = {
    ...input,
    id: `journal-${randomUUID()}`,
    created_at: now,
    updated_at: now
  };

  return toJournalResponse(
    writeJournalStore({
      ...store,
      entries: [...store.entries, nextEntry]
    })
  );
}

export function updateJournalEntry(entryId: string, input: JournalEntryMutation): JournalResponse {
  const store = readJournalStore();
  const current = store.entries.find((entry) => entry.id === entryId);

  if (!current) {
    throw new Error("journal entry not found");
  }

  const entries = store.entries.map((entry) =>
    entry.id === entryId
      ? {
          ...entry,
          ...input,
          updated_at: new Date().toISOString()
        }
      : entry
  );

  return toJournalResponse(
    writeJournalStore({
      ...store,
      entries
    })
  );
}

export function deleteJournalEntry(entryId: string): JournalResponse {
  const store = readJournalStore();

  if (!store.entries.some((entry) => entry.id === entryId)) {
    throw new Error("journal entry not found");
  }

  return toJournalResponse(
    writeJournalStore({
      ...store,
      entries: store.entries.filter((entry) => entry.id !== entryId)
    })
  );
}
