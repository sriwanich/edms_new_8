import React, { useEffect, useMemo } from 'react';
import { useStudioStore } from './store/useStudioStore';
import { DashboardView } from './components/DashboardView';
import { EditorView } from './components/EditorView';
import { NewDesignModal } from './components/NewDesignModal';
import { ShareModal } from './components/ShareModal';
import { ImportModal } from './components/ImportModal';
import { ToastContainer } from './components/ToastContainer';
import type { DashboardTab } from './types';

const VALID_TABS: DashboardTab[] = [
  'recent',
  'my_designs',
  'shared_with_me',
  'shared_by_me',
  'favorites',
  'templates',
  'archived',
  'trash',
];

function normalizeTab(raw: string | null): DashboardTab | null {
  if (!raw) return null;
  if (raw === 'projects') return 'my_designs';
  return VALID_TABS.includes(raw as DashboardTab) ? (raw as DashboardTab) : null;
}

export const App: React.FC = () => {
  const mode = useStudioStore((s) => s.mode);
  const dashboardTab = useStudioStore((s) => s.dashboardTab);
  const activeProject = useStudioStore((s) => s.activeProject);
  const loadWorkspace = useStudioStore((s) => s.loadWorkspace);
  const setDashboardTab = useStudioStore((s) => s.setDashboardTab);
  const setNewDesignModalOpen = useStudioStore((s) => s.setNewDesignModalOpen);
  const setDarkMode = useStudioStore((s) => s.setDarkMode);
  const openProject = useStudioStore((s) => s.openProject);
  const acceptInvitationByToken = useStudioStore((s) => s.acceptInvitationByToken);
  const closeEditor = useStudioStore((s) => s.closeEditor);

  const isEmbedded = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('embed') === '1';
  }, []);

  useEffect(() => {
    if (isEmbedded && typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-embedded', 'true');
    }
    const params = new URLSearchParams(window.location.search);
    const themeParam = params.get('theme');
    if (themeParam === 'dark' || themeParam === 'light') {
      setDarkMode(themeParam === 'dark');
    }
    const tab = normalizeTab(params.get('tab'));
    if (tab) {
      setDashboardTab(tab);
    }
    if (params.get('action') === 'new') {
      setNewDesignModalOpen(true);
    }
    const projectId = params.get('project');
    const inviteToken = params.get('invite');
    const linkToken = params.get('linkToken') || undefined;

    void (async () => {
      await loadWorkspace();
      if (inviteToken) {
        await acceptInvitationByToken(inviteToken);
      } else if (projectId) {
        await openProject(projectId, linkToken);
      }
    })();
  }, [isEmbedded, loadWorkspace, setDashboardTab, setNewDesignModalOpen, setDarkMode, openProject, acceptInvitationByToken]);

  useEffect(() => {
    if (!isEmbedded || typeof window === 'undefined') return;
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'EDMS_THEME_CHANGE') {
        setDarkMode(msg.theme === 'dark');
      } else if (msg.type === 'EDMS_DESIGN_NAV') {
        const mappedTab = normalizeTab(msg.tab || null);
        if (mappedTab) {
          if (useStudioStore.getState().mode === 'editor') {
            closeEditor();
          }
          setDashboardTab(mappedTab);
        }
        if (msg.action === 'new') {
          if (useStudioStore.getState().mode === 'editor') {
            closeEditor();
          }
          setNewDesignModalOpen(true);
        }
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [isEmbedded, setDarkMode, setDashboardTab, setNewDesignModalOpen, closeEditor]);

  useEffect(() => {
    if (!isEmbedded || typeof window === 'undefined' || window.parent === window) return;
    try {
      window.parent.postMessage(
        {
          type: 'EDMS_DESIGN_STATE',
          mode,
          tab: dashboardTab,
          projectId: activeProject?.id || null,
          projectName: activeProject?.name || '',
        },
        window.location.origin
      );
    } catch {}
  }, [isEmbedded, mode, dashboardTab, activeProject?.id, activeProject?.name]);

  return (
    <>
      {mode === 'editor' ? (
        <EditorView isEmbedded={isEmbedded} />
      ) : (
        <DashboardView isEmbedded={isEmbedded} />
      )}
      <NewDesignModal />
      <ShareModal />
      {mode === 'dashboard' && <ImportModal />}
      <ToastContainer />
    </>
  );
};

export default App;
