'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { INITIAL_CONVERSATIONS } from '@/data/acme-commerce';
import type {
  ConversationSession,
  DatabaseConnection,
  SecuritySettings,
  TableSchema,
  ToastNotification,
  VoiceSettings,
} from '@/types';
import { createId } from '@/lib/utils';

const STORAGE_KEYS = {
  databases: 'voicedb.connections.v2',
  activeDbId: 'voicedb.activeDbId.v2',
  conversations: 'voicedb.sessions.v2',
  voiceSettings: 'voicedb.voiceSettings.v2',
  securitySettings: 'voicedb.securitySettings.v2',
};

interface AppContextValue {
  databases: DatabaseConnection[];
  activeDatabase: DatabaseConnection | null;
  activeSchemaTables: TableSchema[];
  schemaLoading: boolean;
  refreshActiveSchema: () => Promise<void>;
  setActiveDatabaseId: (id: string) => void;
  addDatabase: (db: DatabaseConnection) => void;
  removeDatabase: (id: string) => void;

  conversations: ConversationSession[];
  setConversations: React.Dispatch<React.SetStateAction<ConversationSession[]>>;

  voiceSettings: VoiceSettings;
  updateVoiceSettings: (patch: Partial<VoiceSettings>) => void;

  securitySettings: SecuritySettings;
  updateSecuritySettings: (patch: Partial<SecuritySettings>) => void;

  pendingSqlForEditor: string | null;
  setPendingSqlForEditor: (sql: string | null) => void;

  toasts: ToastNotification[];
  pushToast: (toast: Omit<ToastNotification, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [databases, setDatabases] = useState<DatabaseConnection[]>([]);
  const [activeDatabaseId, setActiveDatabaseId] = useState<string>('');
  const [conversations, setConversations] = useState<ConversationSession[]>(INITIAL_CONVERSATIONS);
  const [pendingSqlForEditor, setPendingSqlForEditor] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [schemaMap, setSchemaMap] = useState<Record<string, TableSchema[]>>({});
  const [schemaLoading, setSchemaLoading] = useState(false);

  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>({
    voiceId: 'aria',
    speed: 1.0,
    language: 'en-IN',
    microphoneId: 'default',
    autoListen: false,
    allowInterruptions: true,
    mockMode: false,
  });

  const [securitySettings, setSecuritySettings] = useState<SecuritySettings>({
    readOnlyMode: false,
    requireMutationConfirmation: true,
    maskSensitiveColumns: true,
    sessionTimeoutMinutes: 60,
  });

  const hydratedRef = useRef(false);
  const fetchedDbIdsRef = useRef<Set<string>>(new Set());

  // Hydrate from localStorage, and auto-detect .env DATABASE_URL if available
  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      if (!active || typeof window === 'undefined') return;
      let loadedDbs: DatabaseConnection[] = [];
      let loadedActiveId = '';

      try {
        const savedDbs = localStorage.getItem(STORAGE_KEYS.databases);
        if (savedDbs) {
          const parsed = JSON.parse(savedDbs) as DatabaseConnection[];
          if (Array.isArray(parsed)) {
            loadedDbs = parsed.filter((d) => !d.isMock);
          }
        }
        const savedActiveId = localStorage.getItem(STORAGE_KEYS.activeDbId);
        if (savedActiveId) loadedActiveId = savedActiveId;

        const savedConvs = localStorage.getItem(STORAGE_KEYS.conversations);
        if (savedConvs) {
          const parsed = JSON.parse(savedConvs) as ConversationSession[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setConversations(parsed);
          }
        }

        const savedVoice = localStorage.getItem(STORAGE_KEYS.voiceSettings);
        if (savedVoice) setVoiceSettings((prev) => ({ ...prev, ...JSON.parse(savedVoice) }));

        const savedSec = localStorage.getItem(STORAGE_KEYS.securitySettings);
        if (savedSec) setSecuritySettings((prev) => ({ ...prev, ...JSON.parse(savedSec) }));
      } catch {
        // Ignore invalid storage entries
      }

      // Check server .env DATABASE_URL if not already listed
      if (!loadedDbs.some((d) => d.id === 'env-default')) {
        try {
          const res = await fetch('/api/db/default');
          const data = (await res.json()) as {
            configured?: boolean;
            connection?: DatabaseConnection;
          };
          if (active && res.ok && data.configured && data.connection) {
            loadedDbs = [
              { ...data.connection, useEnvDefault: true },
              ...loadedDbs,
            ];
            if (!loadedActiveId) loadedActiveId = data.connection.id;
          }
        } catch {
          // Ignore if offline
        }
      }

      if (!active) return;
      if (loadedDbs.length > 0) {
        setDatabases(loadedDbs);
        setActiveDatabaseId(loadedActiveId || loadedDbs[0].id);
      }
      hydratedRef.current = true;
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydratedRef.current || typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.databases, JSON.stringify(databases));
    } catch {
      // ignore
    }
  }, [databases]);

  useEffect(() => {
    if (!hydratedRef.current || typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEYS.activeDbId, activeDatabaseId);
  }, [activeDatabaseId]);

  useEffect(() => {
    if (!hydratedRef.current || typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.conversations, JSON.stringify(conversations));
    } catch {
      // ignore
    }
  }, [conversations]);

  useEffect(() => {
    if (!hydratedRef.current || typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEYS.voiceSettings, JSON.stringify(voiceSettings));
  }, [voiceSettings]);

  useEffect(() => {
    if (!hydratedRef.current || typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEYS.securitySettings, JSON.stringify(securitySettings));
  }, [securitySettings]);

  const activeDatabase = useMemo(
    () => databases.find((d) => d.id === activeDatabaseId) ?? databases[0] ?? null,
    [databases, activeDatabaseId]
  );

  const fetchLiveSchema = useCallback(async (db: DatabaseConnection | null) => {
    if (!db || (!db.connectionUrl && !db.useEnvDefault)) return;
    setSchemaLoading(true);
    try {
      const res = await fetch('/api/db/schema', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          connectionUrl: db.connectionUrl,
          useEnvDefault: db.useEnvDefault,
          sslMode: db.sslMode,
        }),
      });
      const data = (await res.json()) as { tables?: TableSchema[] };
      if (res.ok && Array.isArray(data.tables)) {
        setSchemaMap((prev) => ({ ...prev, [db.id]: data.tables! }));
      }
    } catch {
      // ignore
    } finally {
      setSchemaLoading(false);
    }
  }, []);

  useEffect(() => {
    if (
      activeDatabase &&
      (activeDatabase.connectionUrl || activeDatabase.useEnvDefault) &&
      !fetchedDbIdsRef.current.has(activeDatabase.id)
    ) {
      fetchedDbIdsRef.current.add(activeDatabase.id);
      Promise.resolve().then(() => {
        fetchLiveSchema(activeDatabase);
      });
    }
  }, [activeDatabase, fetchLiveSchema]);

  const refreshActiveSchema = useCallback(async () => {
    await fetchLiveSchema(activeDatabase);
  }, [activeDatabase, fetchLiveSchema]);

  const activeSchemaTables = useMemo(() => {
    if (!activeDatabase) return [];
    return schemaMap[activeDatabase.id] ?? [];
  }, [activeDatabase, schemaMap]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastNotification, 'id'>) => {
      const id = createId('toast');
      setToasts((prev) => [...prev, { ...toast, id }]);
      setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast]
  );

  const addDatabase = useCallback((db: DatabaseConnection) => {
    setDatabases((prev) => [db, ...prev]);
    setActiveDatabaseId(db.id);
  }, []);

  const removeDatabase = useCallback((id: string) => {
    setDatabases((prev) => {
      const next = prev.filter((d) => d.id !== id);
      setActiveDatabaseId((curr) => (curr === id ? next[0]?.id ?? '' : curr));
      return next;
    });
  }, []);

  const updateVoiceSettings = useCallback((patch: Partial<VoiceSettings>) => {
    setVoiceSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateSecuritySettings = useCallback((patch: Partial<SecuritySettings>) => {
    setSecuritySettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      databases,
      activeDatabase,
      activeSchemaTables,
      schemaLoading,
      refreshActiveSchema,
      setActiveDatabaseId,
      addDatabase,
      removeDatabase,
      conversations,
      setConversations,
      voiceSettings,
      updateVoiceSettings,
      securitySettings,
      updateSecuritySettings,
      pendingSqlForEditor,
      setPendingSqlForEditor,
      toasts,
      pushToast,
      dismissToast,
    }),
    [
      databases,
      activeDatabase,
      activeSchemaTables,
      schemaLoading,
      refreshActiveSchema,
      addDatabase,
      removeDatabase,
      conversations,
      voiceSettings,
      updateVoiceSettings,
      securitySettings,
      updateSecuritySettings,
      pendingSqlForEditor,
      toasts,
      pushToast,
      dismissToast,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
