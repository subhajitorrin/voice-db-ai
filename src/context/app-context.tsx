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
import {
  ACME_SCHEMA_TABLES,
  INITIAL_CONVERSATIONS,
  INITIAL_DATABASES,
} from '@/data/acme-commerce';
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
  databases: 'voicedb.connections.v1',
  activeDbId: 'voicedb.activeDbId.v1',
  conversations: 'voicedb.sessions.v1',
  voiceSettings: 'voicedb.voiceSettings.v1',
  securitySettings: 'voicedb.securitySettings.v1',
};

interface AppContextValue {
  databases: DatabaseConnection[];
  activeDatabase: DatabaseConnection;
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
  const [databases, setDatabases] = useState<DatabaseConnection[]>(INITIAL_DATABASES);
  const [activeDatabaseId, setActiveDatabaseId] = useState<string>(INITIAL_DATABASES[0].id);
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

  // Hydrate from localStorage on client mount
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active || typeof window === 'undefined') return;
      try {
        const savedDbs = localStorage.getItem(STORAGE_KEYS.databases);
        if (savedDbs) {
          const parsed = JSON.parse(savedDbs) as DatabaseConnection[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setDatabases(parsed);
          }
        }
        const savedActiveId = localStorage.getItem(STORAGE_KEYS.activeDbId);
        if (savedActiveId) setActiveDatabaseId(savedActiveId);

        const savedConvs = localStorage.getItem(STORAGE_KEYS.conversations);
        if (savedConvs) {
          const parsed = JSON.parse(savedConvs) as ConversationSession[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setConversations(parsed);
          }
        }

        const savedVoice = localStorage.getItem(STORAGE_KEYS.voiceSettings);
        if (savedVoice) {
          setVoiceSettings((prev) => ({ ...prev, ...JSON.parse(savedVoice) }));
        }

        const savedSec = localStorage.getItem(STORAGE_KEYS.securitySettings);
        if (savedSec) {
          setSecuritySettings((prev) => ({ ...prev, ...JSON.parse(savedSec) }));
        }
      } catch {
        // Ignore corrupted localStorage payloads
      } finally {
        hydratedRef.current = true;
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist changes to localStorage
  useEffect(() => {
    if (!hydratedRef.current || typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.databases, JSON.stringify(databases));
    } catch {
      // ignore quota errors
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
      // ignore quota errors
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
    () => databases.find((d) => d.id === activeDatabaseId) ?? databases[0],
    [databases, activeDatabaseId]
  );

  const fetchLiveSchema = useCallback(async (db: DatabaseConnection) => {
    if (db.isMock || !db.connectionUrl) return;
    setSchemaLoading(true);
    try {
      const res = await fetch('/api/db/schema', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connectionUrl: db.connectionUrl, sslMode: db.sslMode }),
      });
      const data = (await res.json()) as { tables?: TableSchema[] };
      if (res.ok && Array.isArray(data.tables)) {
        setSchemaMap((prev) => ({ ...prev, [db.id]: data.tables! }));
      }
    } catch {
      // Leave cached schema intact on transient network failure
    } finally {
      setSchemaLoading(false);
    }
  }, []);

  useEffect(() => {
    if (
      !activeDatabase.isMock &&
      activeDatabase.connectionUrl &&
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
    if (activeDatabase.isMock || !activeDatabase.connectionUrl) {
      return ACME_SCHEMA_TABLES;
    }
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
      if (next.length > 0) {
        setActiveDatabaseId((curr) => (curr === id ? next[0].id : curr));
      }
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
