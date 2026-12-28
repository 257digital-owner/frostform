import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { FACTORY_MODELS } from '../data';
import { DEFAULT_RESCALE } from '../types';
import type { ModelRescale, ModelSpec, ToastMessage, User } from '../types';

const STORAGE_KEY = 'frostform-v1';

interface Persisted {
  user: User | null;
  customModels: ModelSpec[];
  selectedId: string;
  likes: Record<string, boolean>;
  rescales?: Record<string, ModelRescale>;
}

function loadInitial(): Partial<Persisted> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<Persisted>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

interface AppContextValue {
  user: User | null;
  models: ModelSpec[];
  selectedId: string;
  selectedModel: ModelSpec;
  likes: Record<string, boolean>;
  authMode: 'login' | 'signup' | null;
  aboutOpen: boolean;
  menuOpen: boolean;
  toast: ToastMessage | null;
  openAuth: (mode: 'login' | 'signup') => void;
  closeAuth: () => void;
  signIn: (user: User) => void;
  signOut: () => void;
  openAbout: () => void;
  closeAbout: () => void;
  openMenu: () => void;
  closeMenu: () => void;
  selectModel: (id: string) => void;
  addModel: (model: ModelSpec) => void;
  deleteModel: (id: string) => void;
  setModelRescale: (id: string, patch: Partial<ModelRescale>) => void;
  resetModelRescale: (id: string) => void;
  toggleLike: (id: string) => void;
  isLiked: (id: string, baseLikes?: number) => boolean;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(loadInitial);
  const [user, setUser] = useState<User | null>(initial.user ?? null);
  const [customModels, setCustomModels] = useState<ModelSpec[]>(initial.customModels ?? []);
  const [selectedId, setSelectedId] = useState<string>(initial.selectedId ?? 'factory-relic');
  const [likes, setLikes] = useState<Record<string, boolean>>(initial.likes ?? {});
  const [rescales, setRescales] = useState<Record<string, ModelRescale>>(initial.rescales ?? {});
  const [authMode, setAuthMode] = useState<'login' | 'signup' | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const models = useMemo(
    () => [...customModels, ...FACTORY_MODELS].map((model) => (
      rescales[model.id] ? { ...model, rescale: rescales[model.id] } : model
    )),
    [customModels, rescales],
  );
  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedId) ?? FACTORY_MODELS.find((m) => m.id === 'factory-relic')!,
    [models, selectedId],
  );

  useEffect(() => {
    try {
      // Reference images can be large data URLs; keep them in memory only.
      const slimModels = customModels.map((model) => ({ ...model, imageDataUrl: undefined }));
      const payload: Persisted = { user, customModels: slimModels, selectedId, likes, rescales };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Storage can be unavailable in private mode; the app still works in memory.
    }
  }, [user, customModels, selectedId, likes, rescales]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'default') => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  const openAuth = useCallback((mode: 'login' | 'signup') => {
    setMenuOpen(false);
    setAuthMode(mode);
  }, []);
  const closeAuth = useCallback(() => setAuthMode(null), []);
  const signIn = useCallback((nextUser: User) => {
    setUser(nextUser);
    setAuthMode(null);
  }, []);
  const signOut = useCallback(() => {
    setUser(null);
    showToast('You have been signed out.');
  }, [showToast]);

  const openAbout = useCallback(() => {
    setMenuOpen(false);
    setAboutOpen(true);
  }, []);
  const closeAbout = useCallback(() => setAboutOpen(false), []);
  const openMenu = useCallback(() => setMenuOpen(true), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  const selectModel = useCallback((id: string) => setSelectedId(id), []);
  const addModel = useCallback((model: ModelSpec) => {
    setCustomModels((prev) => [model, ...prev].slice(0, 40));
    setSelectedId(model.id);
  }, []);
  const deleteModel = useCallback(
    (id: string) => {
      setCustomModels((prev) => prev.filter((m) => m.id !== id));
      setSelectedId((current) => (current === id ? 'factory-relic' : current));
      showToast('Model removed from your library.');
    },
    [showToast],
  );

  const setModelRescale = useCallback((id: string, patch: Partial<ModelRescale>) => {
    setRescales((prev) => {
      const current = prev[id] ?? DEFAULT_RESCALE;
      return { ...prev, [id]: { ...current, ...patch } };
    });
  }, []);
  const resetModelRescale = useCallback((id: string) => {
    setRescales((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const toggleLike = useCallback((id: string) => {
    setLikes((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);
  const isLiked = useCallback((id: string) => Boolean(likes[id]), [likes]);

  const value: AppContextValue = {
    user,
    models,
    selectedId,
    selectedModel,
    likes,
    authMode,
    aboutOpen,
    menuOpen,
    toast,
    openAuth,
    closeAuth,
    signIn,
    signOut,
    openAbout,
    closeAbout,
    openMenu,
    closeMenu,
    selectModel,
    addModel,
    deleteModel,
    setModelRescale,
    resetModelRescale,
    toggleLike,
    isLiked,
    showToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
