import {
  getFirebaseDb,
  doc,
  setDoc,
  type SyncQueueItem,
  type SyncQueueState,
} from '@parry/shared';
import { recordDesktopError } from './stats';

const QUEUE_KEY = 'parry_sync_queue_v2';
const LAST_SYNC_KEY = 'parry_last_synced_v2';

export class OfflineSyncQueue {
  private items: SyncQueueItem[] = [];
  private state: SyncQueueState;
  private listeners = new Set<(state: SyncQueueState) => void>();

  constructor() {
    this.items = this.loadQueue();
    const lastSyncedAt = localStorage.getItem(LAST_SYNC_KEY);
    this.state = {
      pendingCount: this.items.length,
      lastSyncedAt,
      status: navigator.onLine ? 'synced' : 'offline',
      lastError: null,
    };
  }

  private loadQueue(): SyncQueueItem[] {
    try {
      const raw = localStorage.getItem(QUEUE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private persistQueue(): void {
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(this.items));
    } catch {
      // ignore storage errors
    }
  }

  private emit(): void {
    this.state = {
      ...this.state,
      pendingCount: this.items.length,
    };
    this.listeners.forEach((fn) => fn(this.state));
  }

  subscribe(fn: (state: SyncQueueState) => void): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  getState(): SyncQueueState {
    return this.state;
  }

  enqueue(
    collection: SyncQueueItem['collection'],
    payload: unknown,
    uid: string | null,
    syncEnabled: boolean,
  ): void {
    if (!uid || !syncEnabled) {
      // Local mode: never accumulate phantom pending items
      this.items = [];
      this.persistQueue();
      this.state = {
        ...this.state,
        pendingCount: 0,
        status: 'synced',
        lastError: null,
      };
      this.emit();
      return;
    }

    // Deduplicate by collection so repeated edits collapse cleanly
    this.items = this.items.filter((it) => it.collection !== collection);
    this.items.push({
      id: `${collection}_${Date.now()}`,
      collection,
      payload,
      createdAt: new Date().toISOString(),
    });
    this.persistQueue();
    this.emit();
    void this.flush(uid, syncEnabled);
  }

  clear(): void {
    this.items = [];
    this.persistQueue();
    this.state = {
      ...this.state,
      pendingCount: 0,
      status: 'synced',
      lastError: null,
    };
    this.emit();
  }

  async flush(uid: string | null, syncEnabled: boolean): Promise<void> {
    if (!uid || !syncEnabled) {
      this.clear();
      return;
    }
    if (this.items.length === 0) {
      this.state = { ...this.state, status: 'synced', pendingCount: 0, lastError: null };
      this.emit();
      return;
    }
    if (!navigator.onLine) {
      this.state = { ...this.state, status: 'offline' };
      this.emit();
      return;
    }

    this.state = { ...this.state, status: 'syncing', lastError: null };
    this.emit();

    const db = getFirebaseDb();
    const remaining: SyncQueueItem[] = [];

    for (const item of this.items) {
      try {
        if (item.collection === 'profile') {
          await setDoc(doc(db, 'users', uid), item.payload as Record<string, unknown>, {
            merge: true,
          });
        } else {
          await setDoc(
            doc(db, 'users', uid, 'state', item.collection),
            { items: item.payload, updatedAt: new Date().toISOString() },
            { merge: true },
          );
        }
      } catch (err) {
        remaining.push(item);
        const code =
          err && typeof err === 'object' && 'code' in err
            ? String((err as { code?: unknown }).code || 'sync-error')
            : 'sync-error';
        recordDesktopError('sync', `${item.collection}: ${code}`);
        this.state = {
          ...this.state,
          status: 'error',
          lastError: code,
        };
      }
    }

    this.items = remaining;
    this.persistQueue();

    if (remaining.length === 0) {
      const now = new Date().toISOString();
      try {
        localStorage.setItem(LAST_SYNC_KEY, now);
      } catch {
        // ignore
      }
      this.state = {
        pendingCount: 0,
        lastSyncedAt: now,
        status: 'synced',
        lastError: null,
      };
    }
    this.emit();
  }
}

export const syncQueue = new OfflineSyncQueue();
