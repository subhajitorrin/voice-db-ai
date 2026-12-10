'use client';

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { INITIAL_CONVERSATIONS, INITIAL_DATABASES } from '@/data/acme-commerce';
import type {
  ConversationSession,
  DatabaseConnection,
  SecuritySettings,
  ToastNotification,
  VoiceSettings,
} from '@/types';
import { createId } from '@/lib/utils';

interface AppContextValue {
  databases: DatabaseConnection[];
  activeDatabase: DatabaseConnection;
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

  const activeDatabase = useMemo(
    () => databases.find((d) => d.id === activeDatabaseId) ?? databases[0],
    [databases, activeDatabaseId]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      databases,
      activeDatabase,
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
