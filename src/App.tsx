import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  Cloud,
  Home,
  Loader2,
  Lock,
  Menu,
  Plus,
  PlusCircle,
  Search,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AdminPinModal } from './components/AdminPinModal';
import { BrandLogo } from './components/BrandLogo';
import { DeleteConfirmationModal } from './components/DeleteConfirmationModal';
import { DisambiguationModal } from './components/DisambiguationModal';
import { DiscoverFeed } from './components/DiscoverFeed';
import { KnowledgePanel } from './components/KnowledgePanel';
import { NewsArticleModal } from './components/NewsArticleModal';
import { clearNewsDraft, NewsFormModal } from './components/NewsFormModal';
import {
  clearProfileDraft,
  ProfileFormModal,
} from './components/ProfileFormModal';
import { SearchBar } from './components/SearchBar';
import { SearchResultsView } from './components/SearchResultsView';
import { WelcomeModal } from './components/WelcomeModal';
import { SEED_NEWS, SEED_PROFILES } from './data/seedData';
import {
  ActiveTab,
  DEFAULT_NEWS_CATEGORIES,
  DeletedItem,
  NewsArticle,
  NewsCategory,
  NewsSortOrder,
  PersonProfile,
} from './types';
import {
  loadTrashFromCloud,
  moveNewsToTrashInCloud,
  moveProfileToTrashInCloud,
  replaceAllCloudData,
  restoreFromTrashInCloud,
  saveCategoriesToCloud,
  saveNewsToCloud,
  saveProfileToCloud,
  subscribeToCloudDatabase,
  syncLocalDatabaseToCloud,
} from './utils/cloudDb';
import { ImportedDatabaseData } from './utils/dataImport';
import {
  readLocalDatabaseRaw,
  requestPermanentStorage,
} from './utils/db';
import {
  ADMIN_EMAIL,
  auth,
  googleProvider,
  isVerifiedAdminUser,
} from './utils/firebase';
import {
  formatProfileSubtitle,
  hasDuplicateProfileName,
} from './utils/profileUtils';

const ADMIN_SESSION_KEY = 'the_fan_database_admin_mode';
const WELCOME_SEEN_KEY = 'tfd_welcome_seen_v1';
const NAV_STATE_STORAGE_KEY = 'tfd_nav_state_v1';

interface ProfileFormNavState {
  open: boolean;
  editProfileId?: string;
  prefilledName?: string;
}

interface PersistedNavState {
  activeTab: ActiveTab;
  selectedProfileId: string | null;
  selectedArticleId: string | null;
  searchQuery: string;
  selectedCategory: 'All' | NewsCategory;
  sortOrder: NewsSortOrder;
  selectedDateISO: string;
  showNewsForm: boolean;
  profileFormState: ProfileFormNavState;
}

const DEFAULT_NAV_STATE: PersistedNavState = {
  activeTab: 'home',
  selectedProfileId: null,
  selectedArticleId: null,
  searchQuery: '',
  selectedCategory: 'All',
  sortOrder: 'newest',
  selectedDateISO: 'all',
  showNewsForm: false,
  profileFormState: { open: false },
};

function readInitialNavState(isAdminInitial: boolean): PersistedNavState {
  try {
    const raw = sessionStorage.getItem(NAV_STATE_STORAGE_KEY);
    if (!raw) return DEFAULT_NAV_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedNavState>;

    const validTabs: ActiveTab[] = ['home', 'search', 'profile', 'admin'];
    let activeTab: ActiveTab =
      parsed.activeTab && validTabs.includes(parsed.activeTab)
        ? parsed.activeTab
        : 'home';
    if (activeTab === 'admin' && !isAdminInitial) {
      activeTab = 'home';
    }

    return {
      activeTab,
      selectedProfileId:
        typeof parsed.selectedProfileId === 'string'
          ? parsed.selectedProfileId
          : null,
      selectedArticleId:
        typeof parsed.selectedArticleId === 'string'
          ? parsed.selectedArticleId
          : null,
      searchQuery:
        typeof parsed.searchQuery === 'string' ? parsed.searchQuery : '',
      selectedCategory:
        typeof parsed.selectedCategory === 'string'
          ? parsed.selectedCategory
          : 'All',
      sortOrder: parsed.sortOrder === 'oldest' ? 'oldest' : 'newest',
      selectedDateISO:
        typeof parsed.selectedDateISO === 'string'
          ? parsed.selectedDateISO
          : 'all',
      showNewsForm: Boolean(parsed.showNewsForm),
      profileFormState:
        parsed.profileFormState &&
        typeof parsed.profileFormState.open === 'boolean'
          ? {
              open: parsed.profileFormState.open && isAdminInitial,
              editProfileId:
                typeof parsed.profileFormState.editProfileId === 'string'
                  ? parsed.profileFormState.editProfileId
                  : undefined,
              prefilledName:
                typeof parsed.profileFormState.prefilledName === 'string'
                  ? parsed.profileFormState.prefilledName
                  : undefined,
            }
          : { open: false },
    };
  } catch {
    return DEFAULT_NAV_STATE;
  }
}

export default function App() {
  const [isAdmin, setIsAdmin] = useState<boolean>(() =>
    isVerifiedAdminUser(auth.currentUser)
  );
  const [authReady, setAuthReady] = useState(false);

  const initialNav = useMemo(
    () => readInitialNavState(isAdmin),
    // Read strictly once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [profiles, setProfiles] = useState<PersonProfile[]>([]);
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [categories, setCategories] = useState<string[]>(DEFAULT_NEWS_CATEGORIES);
  const [deletedHistory, setDeletedHistory] = useState<DeletedItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPersisted, setIsPersisted] = useState(true);
  const [cloudSeeded, setCloudSeeded] = useState(false);
  const [pendingLocalSync, setPendingLocalSync] = useState(false);
  const [isSyncingLocalToCloud, setIsSyncingLocalToCloud] = useState(false);
  const [syncStatusMessage, setSyncStatusMessage] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>(initialNav.activeTab);
  const [searchQuery, setSearchQuery] = useState(initialNav.searchQuery);
  const [selectedCategory, setSelectedCategory] = useState<'All' | NewsCategory>(
    initialNav.selectedCategory
  );
  const [sortOrder, setSortOrder] = useState<NewsSortOrder>(
    initialNav.sortOrder
  );
  const [selectedDateISO, setSelectedDateISO] = useState<string>(
    initialNav.selectedDateISO
  );
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(
    initialNav.selectedProfileId
  );
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(
    initialNav.selectedArticleId
  );

  const [showWelcomeModal, setShowWelcomeModal] = useState<boolean>(() => {
    try {
      return localStorage.getItem(WELCOME_SEEN_KEY) !== 'true';
    } catch {
      return false;
    }
  });

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showNewsForm, setShowNewsForm] = useState(initialNav.showNewsForm);
  const [profileFormState, setProfileFormState] = useState<ProfileFormNavState>(
    initialNav.profileFormState
  );

  const [disambiguationState, setDisambiguationState] = useState<{
    targetName: string;
    matches: PersonProfile[];
  } | null>(null);

  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<
    | { type: 'profile'; profile: PersonProfile }
    | { type: 'news'; article: NewsArticle }
    | null
  >(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const hasStartedSyncRef = useRef(false);
  const localMigrationDataRef = useRef<{
    profiles: PersonProfile[];
    news: NewsArticle[];
    categories: string[];
  } | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  // Persist active navigation view, selected items, and open modal states
  useEffect(() => {
    try {
      const stateToPersist: PersistedNavState = {
        activeTab,
        selectedProfileId,
        selectedArticleId,
        searchQuery,
        selectedCategory,
        sortOrder,
        selectedDateISO,
        showNewsForm,
        profileFormState,
      };
      sessionStorage.setItem(
        NAV_STATE_STORAGE_KEY,
        JSON.stringify(stateToPersist)
      );
    } catch {
      // Ignore storage error
    }
  }, [
    activeTab,
    selectedProfileId,
    selectedArticleId,
    searchQuery,
    selectedCategory,
    sortOrder,
    selectedDateISO,
    showNewsForm,
    profileFormState,
  ]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // Guarantee body/root scroll is never stuck on hidden after any modal/viewer closes
  useEffect(() => {
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
  }, [
    activeTab,
    drawerOpen,
    showAdminModal,
    showNewsForm,
    profileFormState.open,
    selectedArticleId,
    disambiguationState,
    deleteConfirmTarget,
    showWelcomeModal,
  ]);

  useEffect(() => {
    if (!drawerOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [drawerOpen]);

  // Observe Firebase Auth state for verified Admin access
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const admin = isVerifiedAdminUser(user);
      setIsAdmin(admin);
      setAuthReady(true);
      try {
        localStorage.setItem(ADMIN_SESSION_KEY, String(admin));
      } catch {
        // Ignore storage error
      }
      if (admin) {
        loadTrashFromCloud()
          .then(setDeletedHistory)
          .catch(() => {});
      } else {
        setDeletedHistory([]);
      }
    });
    return unsubscribe;
  }, []);

  // Load local IndexedDB cache immediately, then subscribe to live Firestore worldwide sync
  useEffect(() => {
    let mounted = true;
    let unsubscribeCloud: (() => void) | null = null;

    const init = async () => {
      try {
        const [persisted, localRaw] = await Promise.all([
          requestPermanentStorage(),
          readLocalDatabaseRaw(),
        ]);
        if (!mounted) return;
        setIsPersisted(persisted);

        const hasCustomLocal =
          localRaw.hasAnyLocalData &&
          (localRaw.profiles.some((p) => !p.id.startsWith('seed-')) ||
            localRaw.news.some((n) => !n.id.startsWith('seed-')) ||
            localRaw.profiles.length > SEED_PROFILES.length);

        if (localRaw.hasAnyLocalData) {
          localMigrationDataRef.current = {
            profiles: localRaw.profiles,
            news: localRaw.news,
            categories: localRaw.categories ?? [...DEFAULT_NEWS_CATEGORIES],
          };
          setProfiles(localRaw.profiles);
          setNews(localRaw.news);
          if (localRaw.categories) {
            setCategories(localRaw.categories);
          }
          setIsLoading(false);
        }

        unsubscribeCloud = subscribeToCloudDatabase(
          (snapshot) => {
            if (!mounted) return;
            setCloudSeeded(snapshot.cloudSeeded);

            if (
              snapshot.cloudSeeded ||
              snapshot.profiles.length > 0 ||
              snapshot.news.length > 0
            ) {
              if (snapshot.cloudSeeded) {
                localMigrationDataRef.current = null;
                setPendingLocalSync(false);
              }
              setProfiles(
                snapshot.profiles.length > 0 || snapshot.cloudSeeded
                  ? snapshot.profiles
                  : (localMigrationDataRef.current?.profiles ?? SEED_PROFILES)
              );
              setNews(
                snapshot.news.length > 0 || snapshot.cloudSeeded
                  ? snapshot.news
                  : (localMigrationDataRef.current?.news ?? SEED_NEWS)
              );
              if (snapshot.categories && snapshot.categories.length > 0) {
                setCategories(snapshot.categories);
              }
              setIsLoading(false);
              return;
            }

            // Cloud is currently empty (not yet seeded)
            if (localRaw.hasAnyLocalData) {
              setProfiles(localRaw.profiles);
              setNews(localRaw.news);
              if (localRaw.categories) {
                setCategories(localRaw.categories);
              }
              if (hasCustomLocal) {
                setPendingLocalSync(true);
              }
            } else {
              setProfiles(SEED_PROFILES);
              setNews(SEED_NEWS);
              setCategories([...DEFAULT_NEWS_CATEGORIES]);
            }
            setIsLoading(false);
          },
          () => {
            if (!mounted) return;
            if (!localRaw.hasAnyLocalData) {
              setProfiles(SEED_PROFILES);
              setNews(SEED_NEWS);
            }
            setIsLoading(false);
          }
        );
      } catch {
        if (!mounted) return;
        setProfiles(SEED_PROFILES);
        setNews(SEED_NEWS);
        setIsLoading(false);
      }
    };

    void init();

    return () => {
      mounted = false;
      if (unsubscribeCloud) {
        unsubscribeCloud();
      }
    };
  }, []);

  // Automatically sync local IndexedDB database to Firestore as soon as Admin is authenticated
  useEffect(() => {
    if (
      !authReady ||
      !isAdmin ||
      cloudSeeded ||
      hasStartedSyncRef.current ||
      !localMigrationDataRef.current
    ) {
      return;
    }

    const dataToMigrate = localMigrationDataRef.current;
    const hasCustomData =
      dataToMigrate.profiles.some((p) => !p.id.startsWith('seed-')) ||
      dataToMigrate.news.some((n) => !n.id.startsWith('seed-')) ||
      dataToMigrate.profiles.length > SEED_PROFILES.length;

    if (!hasCustomData) return;

    hasStartedSyncRef.current = true;
    setIsSyncingLocalToCloud(true);
    setSyncStatusMessage('Syncing your saved database to global cloud...');

    syncLocalDatabaseToCloud(dataToMigrate, (msg) => setSyncStatusMessage(msg))
      .then(() => {
        localMigrationDataRef.current = null;
        setPendingLocalSync(false);
        setCloudSeeded(true);
        showToast(
          `Synced ${dataToMigrate.profiles.length} profiles & ${dataToMigrate.news.length} stories worldwide!`
        );
      })
      .catch(() => {
        hasStartedSyncRef.current = false;
        showToast('Could not finish cloud sync. Tap Sync to retry.');
      })
      .finally(() => {
        setIsSyncingLocalToCloud(false);
        setSyncStatusMessage(null);
      });
  }, [authReady, isAdmin, cloudSeeded, showToast]);

  const handleOneTapSyncToCloud = async () => {
    try {
      if (!isAdmin) {
        googleProvider.setCustomParameters({ prompt: 'select_account' });
        const result = await signInWithPopup(auth, googleProvider);
        if (!isVerifiedAdminUser(result.user)) {
          const email = result.user.email || 'this account';
          await signOut(auth);
          showToast(`Please sign in with ${ADMIN_EMAIL} (signed in as ${email}).`);
          return;
        }
      }
      const dataToMigrate = localMigrationDataRef.current;
      if (!dataToMigrate || hasStartedSyncRef.current) return;

      hasStartedSyncRef.current = true;
      setIsSyncingLocalToCloud(true);
      setSyncStatusMessage('Syncing your saved database to global cloud...');
      await syncLocalDatabaseToCloud(dataToMigrate, (msg) =>
        setSyncStatusMessage(msg)
      );
      localMigrationDataRef.current = null;
      setPendingLocalSync(false);
      setCloudSeeded(true);
      showToast(
        `Synced ${dataToMigrate.profiles.length} profiles & ${dataToMigrate.news.length} stories worldwide!`
      );
    } catch (err) {
      hasStartedSyncRef.current = false;
      showToast(
        err instanceof Error ? err.message : 'Could not sign in to sync.'
      );
    } finally {
      setIsSyncingLocalToCloud(false);
      setSyncStatusMessage(null);
    }
  };

  const selectedProfile =
    selectedProfileId
      ? profiles.find((p) => p.id === selectedProfileId) ?? null
      : null;

  const selectedArticle =
    selectedArticleId
      ? news.find((n) => n.id === selectedArticleId) ?? null
      : null;

  const editingProfile =
    profileFormState.editProfileId
      ? profiles.find((p) => p.id === profileFormState.editProfileId)
      : undefined;

  const setAdminMode = (enabled: boolean) => {
    if (!enabled) {
      void signOut(auth);
      setIsAdmin(false);
    }
    try {
      localStorage.setItem(ADMIN_SESSION_KEY, String(enabled));
    } catch {
      // Ignore storage error
    }
  };

  const handleOpenProfile = useCallback((profile: PersonProfile) => {
    setSelectedProfileId(profile.id);
    setActiveTab('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenArticle = useCallback((article: NewsArticle) => {
    setSelectedArticleId(article.id);
  }, []);

  const openCreateProfileForm = useCallback((prefilledName?: string) => {
    clearProfileDraft();
    setProfileFormState({ open: true, prefilledName });
  }, []);

  const openEditProfileForm = useCallback((profile: PersonProfile) => {
    clearProfileDraft();
    setProfileFormState({ open: true, editProfileId: profile.id });
  }, []);

  const openCreateNewsForm = useCallback(() => {
    clearNewsDraft();
    setShowNewsForm(true);
  }, []);

  const handleRedLinkClick = useCallback(
    (missingName: string) => {
      if (isAdmin) {
        openCreateProfileForm(missingName);
      } else {
        showToast(`"${missingName}" has no page yet. Log in as Admin to create it.`);
      }
    },
    [isAdmin, openCreateProfileForm, showToast]
  );

  const handleDisambiguate = useCallback(
    (targetName: string, matches: PersonProfile[]) => {
      setDisambiguationState({ targetName, matches });
    },
    []
  );

  const handleSaveProfile = async (profile: PersonProfile) => {
    try {
      const saved = await saveProfileToCloud(profile);
      setProfiles((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        const next = exists
          ? prev.map((p) => (p.id === saved.id ? saved : p))
          : [...prev, saved];
        return next.sort((a, b) => a.name.localeCompare(b.name));
      });
      setProfileFormState({ open: false });
      setSelectedProfileId(saved.id);
      setActiveTab('profile');
      showToast(`Saved ${saved.name} globally.`);
    } catch {
      showToast('Could not save profile to cloud. Make sure you are signed in as Admin.');
    }
  };

  const handleRequestDeleteProfile = useCallback(
    (profile: PersonProfile) => {
      if (!isAdmin) return;
      setDeleteConfirmTarget({ type: 'profile', profile });
    },
    [isAdmin]
  );

  const handlePublishNews = async (article: NewsArticle) => {
    try {
      const saved = await saveNewsToCloud(article);
      setNews((prev) => {
        const filtered = prev.filter((n) => n.id !== saved.id);
        return [saved, ...filtered].sort((a, b) => b.createdAt - a.createdAt);
      });
      setShowNewsForm(false);
      setActiveTab('home');
      setSelectedCategory('All');
      setSelectedDateISO('all');
      showToast('News story published globally.');
    } catch {
      showToast('Could not publish story to cloud. Please try again.');
    }
  };

  const handleRequestDeleteNews = (article: NewsArticle) => {
    if (!isAdmin) return;
    setDeleteConfirmTarget({ type: 'news', article });
  };

  const handleConfirmDelete = async () => {
    if (!isAdmin || !deleteConfirmTarget) return;

    try {
      if (deleteConfirmTarget.type === 'profile') {
        const target = deleteConfirmTarget.profile;
        const nextHistory = await moveProfileToTrashInCloud(
          target,
          deletedHistory
        );
        setProfiles((prev) => prev.filter((p) => p.id !== target.id));
        setDeletedHistory(nextHistory);
        setSelectedProfileId(null);
        setActiveTab('home');
        setDeleteConfirmTarget(null);
        showToast(
          `Deleted "${target.name}". You can restore it from Admin Trash.`
        );
      } else {
        const target = deleteConfirmTarget.article;
        const nextHistory = await moveNewsToTrashInCloud(
          target,
          deletedHistory
        );
        setNews((prev) => prev.filter((n) => n.id !== target.id));
        setDeletedHistory(nextHistory);
        setSelectedArticleId(null);
        setDeleteConfirmTarget(null);
        showToast('Story moved to Admin Trash.');
      }
    } catch {
      showToast('Could not delete item from cloud. Please try again.');
    }
  };

  const handleRestoreDeletedItem = async (item: DeletedItem) => {
    if (!isAdmin) return;
    try {
      const nextHistory = await restoreFromTrashInCloud(item, deletedHistory);
      setDeletedHistory(nextHistory);

      if (item.type === 'profile') {
        const restored = item.data;
        setProfiles((prev) => {
          const filtered = prev.filter((p) => p.id !== restored.id);
          return [...filtered, restored].sort((a, b) =>
            a.name.localeCompare(b.name)
          );
        });
        showToast(`Restored profile "${restored.name}".`);
      } else {
        const restored = item.data;
        setNews((prev) => {
          const filtered = prev.filter((n) => n.id !== restored.id);
          return [restored, ...filtered].sort((a, b) => b.createdAt - a.createdAt);
        });
        showToast(`Restored story "${restored.title}".`);
      }
    } catch {
      showToast('Could not restore item. Please try again.');
    }
  };

  const handleAddCategory = async (name: string) => {
    if (!isAdmin) return;
    const trimmed = name.trim();
    if (!trimmed) return;
    const exists = categories.some(
      (c) => c.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      showToast(`Category "${trimmed}" already exists.`);
      return;
    }
    const next = [...categories, trimmed];
    setCategories(next);
    try {
      await saveCategoriesToCloud(next, true);
      showToast(`Added category "${trimmed}".`);
    } catch {
      setCategories(categories);
      showToast('Could not save category to cloud.');
    }
  };

  const handleDeleteCategory = async (name: string) => {
    if (!isAdmin) return;
    if (categories.length <= 1) {
      showToast('At least one category must remain.');
      return;
    }
    const next = categories.filter((c) => c !== name);
    setCategories(next);
    if (selectedCategory === name) {
      setSelectedCategory('All');
    }
    try {
      await saveCategoriesToCloud(next, true);
      showToast(`Deleted category "${name}".`);
    } catch {
      setCategories(categories);
      showToast('Could not delete category from cloud.');
    }
  };

  const handleImportData = async (
    data: ImportedDatabaseData,
    onProgress?: (status: string) => void
  ) => {
    if (!isAdmin) return;
    const saved = await replaceAllCloudData(data, onProgress);
    clearProfileDraft();
    clearNewsDraft();
    localMigrationDataRef.current = null;
    setPendingLocalSync(false);
    setCloudSeeded(true);
    setProfiles(saved.profiles);
    setNews(saved.news);
    setCategories(saved.categories);
    setDeletedHistory([]);
    setSelectedProfileId(null);
    setSelectedArticleId(null);
    setSelectedCategory('All');
    setSelectedDateISO('all');
    setDeleteConfirmTarget(null);
    showToast(
      `Uploaded ${saved.profiles.length} ${saved.profiles.length === 1 ? 'profile' : 'profiles'}, ${saved.news.length} ${saved.news.length === 1 ? 'story' : 'stories'}, and ${saved.categories.length} categories globally.`
    );
  };

  const navigateHome = useCallback(() => {
    setSelectedProfileId(null);
    setActiveTab('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen overflow-x-clip bg-white text-[#202124] flex flex-col">
      {/* Compact Sticky Top Header (56px) */}
      <header className="sticky top-0 z-30 h-14 bg-white border-b border-[#F1F3F4]">
        <div className="max-w-6xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-4">
          {/* Left: Menu Icon */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="min-h-[44px] min-w-[44px] -ml-1 rounded-full flex items-center justify-center text-[#5F6368] hover:bg-[#F1F3F4] transition-colors cursor-pointer shrink-0"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Center: Playful Google-style Brand Logo */}
          <BrandLogo size="sm" onClick={navigateHome} />

          {/* Right: Admin / User Login Toggle */}
          <div className="flex items-center shrink-0">
            {isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  setAdminMode(false);
                  if (activeTab === 'admin') {
                    setActiveTab('home');
                  }
                  showToast('Signed out of Admin mode.');
                }}
                className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-[#E8F0FE] text-[#1967D2] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#D2E3FC] transition-colors cursor-pointer whitespace-nowrap"
                aria-label="Admin mode active, tap to sign out"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Admin</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowAdminModal(true)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-[#F1F3F4] text-[#3C4043] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#E8EAED] transition-colors cursor-pointer whitespace-nowrap"
                aria-label="Admin login"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Admin</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24">
        {/* One-tap Cloud Migration Banner when this device holds unsynced local IndexedDB records */}
        {(pendingLocalSync || isSyncingLocalToCloud) && (
          <div className="mb-5 rounded-3xl bg-[#E8F0FE] border border-[#D2E3FC] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#1A73E8] text-white flex items-center justify-center shrink-0">
                {isSyncingLocalToCloud ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Cloud className="w-5 h-5" />
                )}
              </div>
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[#174EA6]">
                  {isSyncingLocalToCloud
                    ? 'Syncing database to global cloud...'
                    : 'Ready to sync your saved data worldwide'}
                </p>
                <p className="text-xs text-[#1967D2]">
                  {syncStatusMessage ||
                    `${profiles.length} profiles, ${news.length} stories, and all photos from this device will be published globally for every visitor.`}
                </p>
              </div>
            </div>

            {!isSyncingLocalToCloud && (
              <button
                type="button"
                onClick={handleOneTapSyncToCloud}
                className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#1A73E8] text-white text-sm font-semibold hover:bg-[#1558D6] transition-colors shrink-0 cursor-pointer whitespace-nowrap"
              >
                Sync to Global Cloud
              </button>
            )}
          </div>
        )}

        {isLoading ? (
          <div className="max-w-2xl mx-auto py-12 space-y-4">
            <div className="h-14 rounded-full bg-[#F1F3F4] animate-pulse" />
            <div className="h-56 rounded-2xl bg-[#F1F3F4] animate-pulse" />
            <div className="h-56 rounded-2xl bg-[#F1F3F4] animate-pulse" />
          </div>
        ) : (
          <>
            {/* HOME VIEW (Google Search + Discover Feed) */}
            {activeTab === 'home' && (
              <div className="space-y-6">
                <div className="max-w-2xl mx-auto pt-2 pb-1 space-y-5">
                  <div className="flex justify-center">
                    <BrandLogo size="lg" onClick={navigateHome} />
                  </div>

                  <SearchBar
                    query={searchQuery}
                    onChangeQuery={setSearchQuery}
                    profiles={profiles}
                    news={news}
                    onSelectProfile={handleOpenProfile}
                    onSelectNews={handleOpenArticle}
                    onSubmitSearch={() => setActiveTab('search')}
                  />

                  {isAdmin && (
                    <div className="flex items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => openCreateProfileForm()}
                        className="min-h-[44px] px-5 py-2 rounded-full bg-[#E8F0FE] text-[#1967D2] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#D2E3FC] transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Create Profile</span>
                      </button>
                    </div>
                  )}
                </div>

                <DiscoverFeed
                  news={news}
                  categories={categories}
                  selectedCategory={selectedCategory}
                  onSelectCategory={setSelectedCategory}
                  sortOrder={sortOrder}
                  onChangeSortOrder={setSortOrder}
                  selectedDateISO={selectedDateISO}
                  onChangeDateISO={setSelectedDateISO}
                  onOpenArticle={handleOpenArticle}
                  onOpenCreateNews={openCreateNewsForm}
                />
              </div>
            )}

            {/* SEARCH VIEW */}
            {activeTab === 'search' && (
              <div className="space-y-6">
                <div className="max-w-2xl mx-auto">
                  <SearchBar
                    query={searchQuery}
                    onChangeQuery={setSearchQuery}
                    profiles={profiles}
                    news={news}
                    onSelectProfile={handleOpenProfile}
                    onSelectNews={handleOpenArticle}
                    onSubmitSearch={() => {}}
                    autoFocus
                  />
                </div>

                <SearchResultsView
                  query={searchQuery}
                  profiles={profiles}
                  news={news}
                  isAdmin={isAdmin}
                  onSelectProfile={handleOpenProfile}
                  onSelectNews={handleOpenArticle}
                  onCreateProfileWithName={(prefilledName) =>
                    openCreateProfileForm(prefilledName)
                  }
                />
              </div>
            )}

            {/* KNOWLEDGE PANEL / PROFILE VIEW */}
            {activeTab === 'profile' && selectedProfile && (
              <KnowledgePanel
                profile={selectedProfile}
                allProfiles={profiles}
                allNews={news}
                isAdmin={isAdmin}
                onBack={navigateHome}
                onEdit={openEditProfileForm}
                onDelete={handleRequestDeleteProfile}
                onNavigateProfile={handleOpenProfile}
                onCreateMissingProfile={handleRedLinkClick}
                onDisambiguate={handleDisambiguate}
                onOpenArticle={handleOpenArticle}
              />
            )}

            {/* Fallback if restored profile ID no longer exists */}
            {activeTab === 'profile' && !selectedProfile && (
              <div className="max-w-md mx-auto py-12 text-center space-y-4">
                <p className="text-base font-medium text-[#202124]">
                  This profile is no longer available.
                </p>
                <button
                  type="button"
                  onClick={navigateHome}
                  className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#1A73E8] text-white text-sm font-semibold cursor-pointer"
                >
                  Return Home
                </button>
              </div>
            )}

            {/* ADMIN DASHBOARD VIEW */}
            {activeTab === 'admin' && isAdmin && (
              <AdminDashboardView
                profiles={profiles}
                news={news}
                categories={categories}
                deletedHistory={deletedHistory}
                isPersisted={isPersisted}
                onCreateProfile={() => openCreateProfileForm()}
                onEditProfile={openEditProfileForm}
                onSelectProfile={handleOpenProfile}
                onOpenArticle={handleOpenArticle}
                onAddCategory={handleAddCategory}
                onDeleteCategory={handleDeleteCategory}
                onRestoreDeleted={handleRestoreDeletedItem}
                onImportData={handleImportData}
                onNotify={showToast}
                onLogout={() => {
                  setAdminMode(false);
                  setActiveTab('home');
                  showToast('Signed out of Admin mode.');
                }}
              />
            )}
          </>
        )}
      </main>

      {/* Sticky Bottom Navigation Bar (56px height to stay <= 15% mobile sticky cap) */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-[#E8EAED] pb-safe"
      >
        <div
          className={`max-w-xl mx-auto h-14 grid items-center ${
            isAdmin ? 'grid-cols-4' : 'grid-cols-3'
          }`}
        >
          <button
            type="button"
            onClick={navigateHome}
            className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              activeTab === 'home' ? 'text-[#1967D2]' : 'text-[#5F6368] hover:text-[#202124]'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[11px] font-medium whitespace-nowrap">Home</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('search')}
            className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              activeTab === 'search' ? 'text-[#1967D2]' : 'text-[#5F6368] hover:text-[#202124]'
            }`}
          >
            <Search className="w-5 h-5" />
            <span className="text-[11px] font-medium whitespace-nowrap">Search</span>
          </button>

          <button
            type="button"
            onClick={openCreateNewsForm}
            className="h-full flex flex-col items-center justify-center gap-0.5 text-[#5F6368] hover:text-[#1967D2] cursor-pointer transition-colors"
          >
            <PlusCircle className="w-5 h-5" />
            <span className="text-[11px] font-medium whitespace-nowrap">Create News</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                activeTab === 'admin' ? 'text-[#1967D2]' : 'text-[#5F6368] hover:text-[#202124]'
              }`}
            >
              <ShieldCheck className="w-5 h-5" />
              <span className="text-[11px] font-medium whitespace-nowrap">Admin</span>
            </button>
          )}
        </div>
      </nav>

      {/* Slide-Over Navigation Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col justify-between p-5 overflow-y-auto">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <BrandLogo
                  size="sm"
                  onClick={() => {
                    setDrawerOpen(false);
                    navigateHome();
                  }}
                />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="min-h-[44px] min-w-[44px] -mr-2 rounded-full flex items-center justify-center text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    navigateHome();
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-full flex items-center gap-3 text-sm font-medium text-[#202124] hover:bg-[#F1F3F4] cursor-pointer"
                >
                  <Home className="w-4 h-4 text-[#5F6368]" />
                  <span>Discover Home</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setActiveTab('search');
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-full flex items-center gap-3 text-sm font-medium text-[#202124] hover:bg-[#F1F3F4] cursor-pointer"
                >
                  <Search className="w-4 h-4 text-[#5F6368]" />
                  <span>Browse Directory</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    openCreateNewsForm();
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-full flex items-center gap-3 text-sm font-medium text-[#202124] hover:bg-[#F1F3F4] cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4 text-[#5F6368]" />
                  <span>Publish News Story</span>
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      openCreateProfileForm();
                    }}
                    className="w-full min-h-[44px] px-3.5 rounded-full flex items-center gap-3 text-sm font-semibold text-[#1967D2] bg-[#E8F0FE] hover:bg-[#D2E3FC] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Profile</span>
                  </button>
                )}
              </div>

              {/* Quick Profiles List */}
              <div className="pt-4 border-t border-[#E8EAED] space-y-2">
                <div className="px-3 text-xs font-medium text-[#5F6368]">
                  Profiles ({profiles.length})
                </div>
                <div className="space-y-1 max-h-64 overflow-y-auto">
                  {profiles.map((p) => {
                    const isDup = hasDuplicateProfileName(p.name, profiles);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setDrawerOpen(false);
                          handleOpenProfile(p);
                        }}
                        className="w-full min-h-[44px] px-3 py-1.5 rounded-xl flex items-center gap-2.5 text-sm text-[#3C4043] hover:bg-[#F1F3F4] text-left cursor-pointer"
                      >
                        <User className="w-4 h-4 text-[#5F6368] shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium text-[#202124]">
                            {p.name}
                          </div>
                          {isDup && (
                            <div className="text-[11px] text-[#5F6368] truncate">
                              {formatProfileSubtitle(p, profiles)}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E8EAED] space-y-2">
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setActiveTab('admin');
                  }}
                  className="w-full min-h-[44px] px-4 rounded-full bg-[#F1F3F4] text-sm font-medium text-[#202124] flex items-center justify-center gap-2 hover:bg-[#E8EAED] cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#1967D2]" />
                  <span>Open Admin Workspace</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setShowAdminModal(true);
                  }}
                  className="w-full min-h-[44px] px-4 rounded-full bg-[#F1F3F4] text-sm font-medium text-[#202124] flex items-center justify-center gap-2 hover:bg-[#E8EAED] cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  <span>Admin Login</span>
                </button>
              )}
              <p className="text-[11px] text-[#5F6368] text-center">
                Synced live across all devices worldwide.
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Full News Article Modal */}
      {!isLoading && selectedArticle && (
        <NewsArticleModal
          article={selectedArticle}
          profiles={profiles}
          isAdmin={isAdmin}
          onClose={() => setSelectedArticleId(null)}
          onNavigateProfile={handleOpenProfile}
          onCreateMissingProfile={handleRedLinkClick}
          onDisambiguate={handleDisambiguate}
          onDeleteArticle={handleRequestDeleteNews}
        />
      )}

      {/* Admin Delete Confirmation Modal */}
      {deleteConfirmTarget && isAdmin && (
        <DeleteConfirmationModal
          itemType={deleteConfirmTarget.type === 'profile' ? 'Profile' : 'News'}
          itemTitle={
            deleteConfirmTarget.type === 'profile'
              ? deleteConfirmTarget.profile.name
              : deleteConfirmTarget.article.title
          }
          onCancel={() => setDeleteConfirmTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      )}

      {/* Disambiguation Modal for unlinked duplicate [[Name]] links */}
      {disambiguationState && (
        <DisambiguationModal
          targetName={disambiguationState.targetName}
          matches={disambiguationState.matches}
          allProfiles={profiles}
          onSelectProfile={(profile) => {
            setDisambiguationState(null);
            setSelectedArticleId(null);
            handleOpenProfile(profile);
          }}
          onClose={() => setDisambiguationState(null)}
        />
      )}

      {/* Admin PIN Modal */}
      {showAdminModal && (
        <AdminPinModal
          onClose={() => setShowAdminModal(false)}
          onSuccess={() => {
            setAdminMode(true);
            setShowAdminModal(false);
            showToast('Admin mode unlocked.');
          }}
        />
      )}

      {/* Admin Create / Edit Profile Modal */}
      {!isLoading &&
        profileFormState.open &&
        isAdmin &&
        (!profileFormState.editProfileId || Boolean(editingProfile)) && (
          <ProfileFormModal
            initialProfile={editingProfile}
            prefilledName={profileFormState.prefilledName}
            allProfiles={profiles}
            onClose={() => setProfileFormState({ open: false })}
            onSave={handleSaveProfile}
          />
        )}

      {/* Public Create News Modal */}
      {!isLoading && showNewsForm && (
        <NewsFormModal
          profiles={profiles}
          categories={categories}
          isAdmin={isAdmin}
          onAddCategory={handleAddCategory}
          onDeleteCategory={handleDeleteCategory}
          onClose={() => setShowNewsForm(false)}
          onPublish={handlePublishNews}
        />
      )}

      {/* One-Time First-Visit Disclaimer Modal */}
      {showWelcomeModal && (
        <WelcomeModal
          onAccept={() => {
            try {
              localStorage.setItem(WELCOME_SEEN_KEY, 'true');
            } catch {
              // Ignore storage error
            }
            setShowWelcomeModal(false);
          }}
        />
      )}

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-full bg-[#202124] text-white text-sm font-medium shadow-lg whitespace-nowrap max-w-[90vw] truncate"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
