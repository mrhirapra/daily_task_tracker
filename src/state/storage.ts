import { invoke } from "@tauri-apps/api/core";
import { StorageShape } from "./models";

export async function loadStorage(): Promise<StorageShape> {
  try {
    const storage = await invoke<StorageShape>("load_storage");
    return normalizeStorage(storage);
  } catch {
    return {
      projects: [],
      tasks: [],
      settings: {}
    };
  }
}

export async function saveStorage(storage: StorageShape): Promise<void> {
  await invoke("save_storage", { storage });
}

function normalizeStorage(storage: StorageShape): StorageShape {
  return {
    projects: storage.projects ?? [],
    tasks: storage.tasks ?? [],
    settings: storage.settings ?? {}
  };
}

