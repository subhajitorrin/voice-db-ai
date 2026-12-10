'use client';

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  INITIAL_CONVERSATIONS,
  INITIAL_DATABASES,
  INITIAL_EXPORTS,
  INITIAL_QUERY_HISTORY,
  WORKSPACES,
} from '@/data/acme-commerce';
import type {
  ConversationSession,
  DatabaseConnection,
  ExportItem,
  QueryHistoryItem,
  SecuritySettings,
  ToastNotification,
  VoiceSettings,
  Workspace,
} from '@/types';

interface AppContextValue {
  workspaces: Workspace[];
  activeWorkspace: Workspace;
  setActiveWorkspaceId: (id: string) => void;

  databases: DatabaseConnection[];
  activeDatabase: DatabaseConnection;
  setActiveDatabaseId: (id: string) => void;
  addDatabase: (db: DatabaseConnection) => void;
  updateDatabase: (id: string, patch: Partial<DatabaseConnection>) => void;
  removeDatabase: (id: string) => void;

  queryHistory: QueryHistoryItem[];
  addQueryHistory: (item: QueryHistoryItem) => void;

  exportsList: ExportItem[];
  addExportItem: (item: ExportItem) => void;

  conversations: ConversationSession[];
  setConversations: React.Dispatch<React.SetStateAction<ConversationSession[]>>;

  voiceSettings: VoiceSettings;
  updateVoiceSettings: (patch: Partial<VoiceSettings>) => void;

  securitySettings: SecuritySettings;
  updateSecuritySettings: (patch: Partial<SecuritySettings>) => void;

  pendingSqlForEditor: string | null;
  setPendingSqlForEditor: (sql: string | null) => void;

  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;

  toasts: ToastNotification[];
  pushToast: (toast: Omit<ToastNotification, 'id'>) => void;
  dismissToast: (id: string) => void;

  user: {
    name: string;
    email: string;
    initials: string;
    role: string;
  };
  updateUserProfile: (patch: { name?: string; email?: string }) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [workspaces] = useState<Workspace[]>(WORKSPACES);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(WORKSPACES[0].id);

  const [databases, setDatabases] = useState<DatabaseConnection[]>(INITIAL_DATABASES);
  const [activeDatabaseId, setActiveDatabaseId] = useState<string>(INITIAL_DATABASES[0].id);

  const [queryHistory, setQueryHistory] = useState<QueryHistoryItem[]>(INITIAL_QUERY_HISTORY);
  const [exportsList, setExportsList] = useState<ExportItem[]>(INITIAL_EXPORTS);
  const [conversations, setConversations] = useState<ConversationSession[]>(INITIAL_CONVERSATIONS);

  const [pendingSqlForEditor, setPendingSqlForEditor] = useState<string | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>({
    voiceId: 'aria',
    speed: 1.0,
    language: 'en-IN',
    microphoneId: 'default',
    autoListen: false,
    allowInterruptions: true,
    mockMode: true,
  });

  const [securitySettings, setSecuritySettings] = useState<SecuritySettings>({
    readOnlyMode: false,
    requireMutationConfirmation: true,
    maskSensitiveColumns: true,
    sessionTimeoutMinutes: 60,
  });

  const [user, setUser] = useState({
    name: 'Alex Rivera',
    email: 'alex.rivera@acme.io',
    initials: 'AR',
    role: 'Owner',
  });

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastNotification, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast]
  );

  const addDatabase = useCallback((db: DatabaseConnection) => {
    setDatabases((prev) => [db, ...prev]);
    setActiveDatabaseId(db.id);
  }, []);

  const updateDatabase = useCallback((id: string, patch: Partial<DatabaseConnection>) => {
    setDatabases((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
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

  const addQueryHistory = useCallback((item: QueryHistoryItem) => {
    setQueryHistory((prev) => [item, ...prev]);
  }, []);

  const addExportItem = useCallback((item: ExportItem) => {
    setExportsList((prev) => [item, ...prev]);
  }, []);

  const updateVoiceSettings = useCallback((patch: Partial<VoiceSettings>) => {
    setVoiceSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateSecuritySettings = useCallback((patch: Partial<SecuritySettings>) => {
    setSecuritySettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateUserProfile = useCallback((patch: { name?: string; email?: string }) => {
    setUser((prev) => {
      const nextName = patch.name ?? prev.name;
      const initials = nextName
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('');
      return {
        ...prev,
        ...patch,
        initials: initials || prev.initials,
      };
    });
  }, []);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0],
    [workspaces, activeWorkspaceId]
  );

  const activeDatabase = useMemo(
    () => databases.find((d) => d.id === activeDatabaseId) ?? databases[0],
    [databases, activeDatabaseId]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      workspaces,
      activeWorkspace,
      setActiveWorkspaceId,
      databases,
      activeDatabase,
      setActiveDatabaseId,
      addDatabase,
      updateDatabase,
      removeDatabase,
      queryHistory,
      addQueryHistory,
      exportsList,
      addExportItem,
      conversations,
      setConversations,
      voiceSettings,
      updateVoiceSettings,
      securitySettings,
      updateSecuritySettings,
      pendingSqlForEditor,
      setPendingSqlForEditor,
      commandPaletteOpen,
      setCommandPaletteOpen,
      toasts,
      pushToast,
      dismissToast,
      user,
      updateUserProfile,
    }),
    [
      workspaces,
      activeWorkspace,
      databases,
      activeDatabase,
      addDatabase,
      updateDatabase,
      removeDatabase,
      queryHistory,
      addQueryHistory,
      exportsList,
      addExportItem,
      conversations,
      voiceSettings,
      updateVoiceSettings,
      securitySettings,
      updateSecuritySettings,
      pendingSqlForEditor,
      commandPaletteOpen,
      toasts,
      pushToast,
      dismissToast,
      user,
      updateUserProfile,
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
