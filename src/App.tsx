import { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation, useParams, Navigate } from 'react-router-dom';
import { HeroWave } from "@/components/ui/ai-input-hero";
import { ProjectSetup } from "./components/ProjectSetup";
import { StageSelection } from "./components/StageSelection";
import { StageDetail } from "./components/StageDetail";
import { AntigravityGuide } from "./components/AntigravityGuide";
import { store, Project } from "./lib/store";
import { Loader2 } from "lucide-react";

import { HowItWorks } from "./components/HowItWorks";
import { Features } from "./components/Features";
import { FAQ } from "./components/FAQ";
import { Resources } from "./components/Resources";
import { CaseStudies } from "./components/CaseStudies";
import { AuthStage } from "./components/AuthStage";
import { Footer } from "./components/Footer";
import { ThemeProvider } from './context/ThemeContext';

import { 
  auth, 
  onAuthStateChanged, 
  User, 
  signInWithPopup, 
  googleProvider, 
  signOut 
} from './lib/firebase';

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState<User | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [isLoadingProject, setIsLoadingProject] = useState(false);
  const [projectData, setProjectData] = useState<any>({
    name: '',
    problem: '',
    timeLeft: '24',
    type: 'Online Hackathon',
    prizeCategory: 'AI/ML Track',
    judgingFocus: ['Innovation', 'Technical Complexity'],
    teamSize: '2-3 people',
    isTeam: true,
    teamId: ''
  });

  const [pendingAction, setPendingAction] = useState<{ path: string; data?: any } | null>(null);

  // Handle Shared Link Import
  useEffect(() => {
    const handleImport = async () => {
      const params = new URLSearchParams(window.location.search);
      const shareCode = params.get('share');
      if (shareCode) {
        const importedId = await store.importProject(shareCode);
        if (importedId) {
          const projects = await store.getProjects();
          const project = projects.find((p: any) => p.id === importedId);
          if (project) {
            setProjectId(importedId);
            setProjectData(project);
            navigate(`/project/${importedId}`);
            // Cleanup URL
            window.history.replaceState({}, '', window.location.pathname);
          }
        }
      }
    };
    handleImport();
  }, [navigate]);

  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
    });
    return () => unsubscribe();
  }, []);

  // Sync state with URL for projects
  useEffect(() => {
    const pathParts = location.pathname.split('/');
    if (pathParts[1] === 'project' && pathParts[2]) {
      const id = pathParts[2];
      if (id !== projectId) {
        setIsLoadingProject(true);
        store.getProjects().then(projects => {
          const project = projects.find(p => p.id === id);
          if (project) {
            setProjectId(id);
            setProjectData(project);
          }
          setIsLoadingProject(false);
        }).catch((err) => {
          console.error("Failed to load project:", err);
          setIsLoadingProject(false);
        });
      }
    }
  }, [location.pathname, projectId]);

  const handleLogin = async () => {
    if (!auth) {
      alert("Authentication is currently disabled. Please check your Firebase environment variables.");
      return;
    }
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/');
  };

  const requireAuth = (action: () => void, path: string, data?: any) => {
    if (!user) {
      setPendingAction({ path, data });
      navigate('/auth');
    } else {
      action();
    }
  };

  useEffect(() => {
    if (user && pendingAction) {
       const action = pendingAction;
       setPendingAction(null);
       if (action.path === '/setup') {
          setProjectData((prev: any) => ({ ...prev, problem: action.data }));
          navigate('/setup');
       } else {
          navigate(action.path);
       }
    }
  }, [user, pendingAction, navigate]);

  const handlePromptSubmit = (value: string) => {
    requireAuth(() => {
      setProjectData((prev: any) => ({ ...prev, problem: value }));
      navigate('/setup');
    }, '/setup', value);
  };

  const handleJoinTeam = async (teamId: string) => {
    try {
      const project = await store.findProjectByTeamId(teamId);
      if (project) {
        await store.saveProject(project);
        setProjectId(project.id);
        setProjectData(project);
        navigate(`/project/${project.id}`);
        alert(`Successfully joined: ${project.name}`);
      } else {
        const isConfigured = await store.isConfigured();
        alert(isConfigured ? "Invalid Team ID." : "Collaboration is not configured. Please add Supabase credentials.");
      }
    } catch (err: any) {
      console.error("Join Error:", err);
      alert(`Access failed: ${err.message || 'Unknown error'}`);
    }
  };

  const handleResumeProject = (project: any) => {
    requireAuth(() => {
      setProjectId(project.id);
      setProjectData(project);
      navigate(`/project/${project.id}`);
    }, `/project/${project.id}`, project);
  };

  const handleDeleteProject = async (id: string) => {
    if (confirm("Are you sure you want to delete this project?")) {
      await store.deleteProject(id);
      if (projectId === id) {
        setProjectId(null);
        navigate('/');
      }
      window.dispatchEvent(new CustomEvent('project-list-updated'));
    }
  };

  const handleSetupComplete = async (data: any) => {
    const newId = crypto.randomUUID();
    const newProject = {
      id: newId,
      ...data,
      createdAt: Date.now(),
      lastModified: Date.now()
    };
    await store.saveProject(newProject);
    setProjectId(newId);
    
    // Refresh to get the generated teamId
    const allProjects = await store.getProjects();
    const savedProject = allProjects.find(p => p.id === newId);
    setProjectData(savedProject || newProject);
    navigate(`/project/${newId}`);
  };

  // Loading Skeleton
  const ProjectLoadingSkeleton = () => (
    <div className="min-h-[80vh] flex flex-col items-center justify-center animate-in fade-in duration-500">
      <Loader2 className="w-10 h-10 text-indigo-500 animate-spin mb-6" />
      <div className="space-y-3 flex flex-col items-center">
        <div className="h-6 w-48 bg-gray-200 dark:bg-gray-800 rounded-full animate-pulse"></div>
        <div className="h-4 w-64 bg-gray-100 dark:bg-gray-800/50 rounded-full animate-pulse"></div>
      </div>
    </div>
  );

  const StageSelectionWrapper = () => {
    const { projectId: pid } = useParams();
    
    // Show skeleton if loading or if we are still fetching the correct project
    if (isLoadingProject || projectId !== pid) {
      return <ProjectLoadingSkeleton />;
    }

    return (
      <StageSelection
        projectName={projectData.name || "Your Project"}
        onSelectStage={(id) => navigate(`/project/${pid}/${id}`)}
        onHome={() => navigate('/')}
        onOpenResources={() => navigate('/resources')}
        projectId={pid || ''}
        project={projectData}
      />
    );
  };

  // Helper for detail stage
  const StageDetailWrapper = () => {
    const { projectId: pid, stageId } = useParams();
    if (!stageId) return <Navigate to={`/project/${pid}`} />;

    if (isLoadingProject || projectId !== pid) {
      return <ProjectLoadingSkeleton />;
    }

    return (
      <StageDetail
        stageId={stageId}
        onBack={() => navigate(`/project/${pid}`)}
        onOpenResources={() => navigate('/resources')}
        project={{ id: pid || 'temp', ...projectData }}
      />
    );
  };

  const showFooter = ['/', '/how-it-works', '/features', '/faq', '/resources', '/case-studies'].includes(location.pathname);

  return (
    <ThemeProvider>
      <div className="font-sans antialiased min-h-screen bg-white dark:bg-gray-900 text-gray-900 dark:text-white">
        <Routes>
          <Route path="/" element={
            <HeroWave
              onJoinTeam={handleJoinTeam}
              onPromptSubmit={handlePromptSubmit}
              onResumeProject={handleResumeProject}
              onDeleteProject={handleDeleteProject}
              onOpenGuide={() => requireAuth(() => navigate('/guide'), '/guide')}
              onOpenFeatures={() => requireAuth(() => navigate('/features'), '/features')}
              onOpenHowItWorks={() => requireAuth(() => navigate('/how-it-works'), '/how-it-works')}
              onOpenFAQ={() => requireAuth(() => navigate('/faq'), '/faq')}
              onOpenResources={() => requireAuth(() => navigate('/resources'), '/resources')}
              onOpenCaseStudies={() => requireAuth(() => navigate('/case-studies'), '/case-studies')}
              user={user}
              onLogin={handleLogin}
              onLogout={handleLogout}
            />
          } />
          
          <Route path="/auth" element={
            <AuthStage onLogin={handleLogin} onBack={() => { setPendingAction(null); navigate('/'); }} />
          } />

          <Route path="/setup" element={
            <ProjectSetup initialProblem={projectData.problem} onComplete={handleSetupComplete} onBack={() => navigate('/')} />
          } />

          <Route path="/project/:projectId" element={<StageSelectionWrapper />} />

          <Route path="/project/:projectId/:stageId" element={<StageDetailWrapper />} />
          
          <Route path="/guide" element={<AntigravityGuide onBack={() => navigate('/')} />} />
          <Route path="/how-it-works" element={<HowItWorks onBack={() => navigate('/')} />} />
          <Route path="/features" element={<Features onBack={() => navigate('/')} />} />
          <Route path="/faq" element={<FAQ onBack={() => navigate('/')} />} />
          <Route path="/resources" element={<Resources onBack={() => navigate('/')} />} />
          <Route path="/case-studies" element={<CaseStudies onBack={() => navigate('/')} />} />
          
          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>

        {showFooter && (
          <Footer
            onOpenHowItWorks={() => navigate('/how-it-works')}
            onOpenFeatures={() => navigate('/features')}
            onOpenResources={() => navigate('/resources')}
            onOpenGuide={() => navigate('/guide')}
            onOpenFAQ={() => navigate('/faq')}
            onOpenCaseStudies={() => navigate('/case-studies')}
          />
        )}
      </div>
    </ThemeProvider>
  );
}

export default App;
