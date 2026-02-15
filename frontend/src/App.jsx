import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Nav, Navbar, Button, Form, InputGroup, Card, Badge, ListGroup, Spinner, Modal, Toast, ToastContainer } from 'react-bootstrap';
import DependencyGraph from './components/DependencyGraph';
import FileTree from './components/FileTree';
import {
  Share2, Zap, AlertTriangle, Lightbulb, Code, Search,
  Binary, Terminal, Box, ChevronRight, Layout, Info,
  Settings, User, Bell, Command, FileText, Cpu, Activity,
  Folder, GitBranch, Star, Eye, BookOpen, Shield, BarChart2,
  Inbox, Play, HelpCircle, Plus, ChevronDown, MessageSquare,
  Moon, Sun, Globe, Maximize
} from 'lucide-react';
import 'bootstrap/dist/css/bootstrap.min.css';

// Global Error Boundary Component to catch render crashes
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  componentDidCatch(error, errorInfo) { console.error("FATAL_REACT_ERROR:", error, errorInfo); }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '40px', background: '#0d1117', color: '#ff7b72', fontFamily: 'monospace', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
          <h1 style={{ fontSize: '24px', marginBottom: '20px' }}>⚠️ NeuralAudit Engine Crashed</h1>
          <p style={{ color: '#8b949e', maxWidth: '600px' }}>The UI encountered a fatal render error. This usually happens if the engine receives malformed data structure.</p>
          <pre style={{ background: '#161b22', padding: '20px', borderRadius: '8px', border: '1px solid #30363d', color: '#ff7b72', textAlign: 'left', maxWidth: '800px', overflow: 'auto', marginBottom: '20px' }}>
            {this.state.error?.toString()}
          </pre>
          <button onClick={() => window.location.reload()} style={{ background: '#238636', color: 'white', border: '0', padding: '10px 24px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>
            Hard Restart Dashboard
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}


function App() {
  const [data, setData] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [reasoning, setReasoning] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isStaging, setIsStaging] = useState(false);
  const [showFullscreen, setShowFullscreen] = useState(false);
  const [rootDir, setRootDir] = useState('..');
  const [selectedNode, setSelectedNode] = useState(null);
  const [activeTab, setActiveTab] = useState('topology');
  const [theme, setTheme] = useState('dark');
  const [history, setHistory] = useState([]);
  const [showToast, setShowToast] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const folderInputRef = React.useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', theme);
    document.body.className = theme === 'dark' ? 'bg-dark text-light' : 'bg-light text-dark';
  }, [theme]);

  useEffect(() => {
    console.log("ENGINE_INITIALIZED: NeuralAudit Senior Architect Edition");

    // Global Error Listener - Catch all background crashes
    const handleError = (e) => {
      console.error("GLOBAL_RUNTIME_ERROR:", e);
      alert(`Critical Runtime Error: ${e.message}\nFull details logged in DevTools (F12).`);
    };
    window.addEventListener('error', handleError);

    try {
      const savedHistory = localStorage.getItem('neural_history');
      if (savedHistory) setHistory(JSON.parse(savedHistory));
    } catch (e) {
      console.warn("HISTORY_RESTORE_FAILED:", e);
      localStorage.removeItem('neural_history');
    }

    console.log("NEURAL_AUDIT_DASHBOARD: Rendering...");
    return () => window.removeEventListener('error', handleError);
  }, []);

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');

  const addToHistory = (path) => {
    if (!path || path === '..') return;
    setHistory(prev => {
      const newHistory = [path, ...prev.filter(h => h !== path)].slice(0, 10);
      localStorage.setItem('neural_history', JSON.stringify(newHistory));
      return newHistory;
    });
  };

  const fetchAnalysis = async (targetPath = rootDir) => {
    setLoading(true);
    try {
      const resp = await fetch('http://localhost:8000/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ root_dir: targetPath })
      });
      console.log("AUDITING_TARGET:", targetPath);

      if (!resp.ok) {
        const errorData = await resp.json();
        throw new Error(errorData.detail || "Analysis failed");
      }

      const json = await resp.json();
      console.log("ANALYSIS_DATA_RECEIVED", json);

      // Safety check for data structure to prevent render crash
      if (!json || !Array.isArray(json.nodes)) {
        throw new Error("Invalid audit data: 'nodes' array is missing or malformed.");
      }

      if (json.nodes.length === 0) {
        alert("Engine found 0 files. Check if the path is correct and contains supported files (.py, .js, .php).\n\nPath sent: " + targetPath);
      }

      setData(json);
      setPreviewData(null);
      addToHistory(targetPath);
      setLoading(false); // Immediate UI update for the graph

      // Background AI Reasoning
      fetch('http://localhost:8000/reason', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ root_dir: targetPath })
      }).then(r => r.ok ? r.json() : null)
        .then(rj => rj && setReasoning(rj))
        .catch(e => console.error("REASONING_ERROR:", e));

    } catch (err) {
      console.error("ANALYSIS_EXECUTION_FAILED:", err);
      alert(`Engine Failure: ${err.message}`);
      setLoading(false);
    }
  };

  const handleNewProject = () => {
    try {
      setData(null);
      setPreviewData(null);
      setReasoning(null);
      setRootDir('');
      setSelectedNode(null);
    } catch (e) { alert(`Reset Error: ${e.message}`); }
  };

  const handleFolderSelect = (event) => {
    try {
      const files = event.target.files;
      if (files.length > 0) {
        setIsStaging(true);
        // Delay slightly to let the blur kick in before heavy processing
        setTimeout(() => {
          const pathHint = files[0].webkitRelativePath.split('/')[0];
          setRootDir(pathHint);

          // Build instant preview tree from staged files
          const stagedNodes = Array.from(files)
            .filter(f => !f.webkitRelativePath.includes('node_modules') &&
              !f.webkitRelativePath.includes('.git/') &&
              !f.webkitRelativePath.includes('vendor/'))
            .slice(0, 5000)
            .map(f => ({
              id: f.webkitRelativePath,
              type: 'file',
              name: f.name
            }));

          setPreviewData({ nodes: stagedNodes, total: files.length, filtered: true });
          setToastMsg(`Successfully staged ${files.length} files. Ready for Audit.`);
          setShowToast(true);
          setIsStaging(false);
        }, 100);
      }
    } catch (e) {
      alert(`Folder Selection Error: ${e.message}`);
      setIsStaging(false);
    }
  };

  const triggerFolderPicker = () => {
    folderInputRef.current.click();
  };

  const isRemote = String(rootDir || '').startsWith('http');

  return (
    <ErrorBoundary>
      <div className={`min-h-screen font-sans overflow-x-hidden ${theme === 'dark' ? 'bg-dark text-light' : 'bg-white text-dark'}`}>

        {/* GitHub Dashboard Header */}
        <nav className={`h-[64px] border-bottom d-flex align-items-center justify-content-between px-4 sticky-top z-40 ${theme === 'dark' ? 'bg-dark border-[#30363d]' : 'bg-light border-gray-200'}`}>
          <div className="d-flex align-items-center gap-3">
            <Button variant="link" className={`p-1 rounded-md border-0 d-flex align-items-center justify-content-center h-8 w-8 ${theme === 'dark' ? 'text-white hover:bg-[#30363d]' : 'text-dark hover:bg-gray-200'}`}>
              <Layout size={20} />
            </Button>
            <div className={`rounded d-flex align-items-center justify-content-center shadow-sm overflow-hidden ${theme === 'dark' ? 'bg-[#161b22]' : 'bg-white'}`} style={{ width: '32px', height: '32px' }}>
              <img src="/logo.png" alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
            <span className={`fw-semibold d-none d-md-inline ${theme === 'dark' ? 'text-white' : 'text-dark'}`}>NeuralAudit</span>
          </div>

          <div className="d-flex align-items-center gap-3 flex-1 justify-content-end max-w-[800px]">
            <div className="position-relative d-none d-lg-flex align-items-center flex-1 max-w-[400px]">
              <Search className="position-absolute start-0 ms-3 text-[#484f58]" size={16} />
              <InputGroup size="sm" className="w-100">
                <Form.Control
                  placeholder="Search or jump to..."
                  className={`${theme === 'dark' ? 'bg-[#0d1117] border-[#30363d] text-[#c9d1d9]' : 'bg-white border-gray-300 text-dark'} ps-5 py-1.5 focus:ring-0 shadow-none`}
                  style={{ fontSize: '14px', borderRadius: '6px' }}
                />
              </InputGroup>
            </div>

            <div className="d-flex align-items-center gap-2">
              <Button onClick={toggleTheme} variant="link" className={`p-2 rounded-md border h-8 w-8 d-flex align-items-center justify-content-center ${theme === 'dark' ? 'text-[#c9d1d9] border-[#30363d] hover:bg-[#30363d]' : 'text-dark border-gray-300 hover:bg-gray-100'}`}>
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </Button>
              <Button onClick={handleNewProject} variant="link" className={`p-2 rounded-md border h-8 w-8 d-flex align-items-center justify-content-center ${theme === 'dark' ? 'text-[#c9d1d9] border-[#30363d] hover:bg-[#30363d]' : 'text-dark border-gray-300 hover:bg-gray-100'}`}>
                <Plus size={16} title="New Project" />
              </Button>
              <div className={`rounded-circle d-flex align-items-center justify-content-center overflow-hidden h-8 w-8 cursor-pointer border ${theme === 'dark' ? 'bg-secondary border-[#30363d]' : 'bg-primary border-gray-300'}`}>
                <User size={18} className={theme === 'dark' ? 'text-dark' : 'text-white'} />
              </div>
            </div>
          </div>
        </nav>

        <Container fluid className="px-4 py-4 mt-2 position-relative">
          {/* ZEPTO-STYLE PREMIUM OVERLAY */}
          {(loading || isStaging) && (
            <div className="position-fixed top-0 start-0 w-100 h-100 z-index-100 d-flex flex-column align-items-center justify-content-center"
              style={{
                background: 'radial-gradient(circle, rgba(13,17,23,0.7) 0%, rgba(13,17,23,0.9) 100%)',
                backdropFilter: 'blur(20px) saturate(180%)',
                zIndex: 9999
              }}>
              <div className="mb-4 d-flex flex-column align-items-center">
                <img src="/logo.png" alt="NeuralAudit Logo" className="mb-3" style={{ height: '48px', objectFit: 'contain', filter: 'drop-shadow(0 0 10px rgba(31, 111, 235, 0.3))' }} />
                <div className="zepto-loader"></div>
              </div>
              <div className="text-white fw-bold font-mono tracking-widest text-uppercase animate-pulse" style={{ fontSize: '14px', letterSpacing: '0.3em' }}>
                {isStaging ? '⚔️ STAGING_LOCAL_ASSETS' : (isRemote && loading ? '�️ CLONING_REMOTE_REPOSITORY' : '�📡 ANALYZING_TOPOLOGY')}
              </div>
              <div className="mt-2 text-secondary small opacity-50">
                {isStaging ? 'Harvesting file metadata from your local system...' : 'Please wait while the engine maps the structure...'}
              </div>
            </div>
          )}

          <Row className={`g-4 ${(loading || isStaging) ? 'opacity-30' : ''}`} style={{ transition: 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)', pointerEvents: (loading || isStaging) ? 'none' : 'auto' }}>

            {/* LEFT SIDEBAR */}
            <Col lg={3} className="d-none d-lg-block">
              <div className="sticky-top" style={{ top: '80px' }}>
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <span className={`fw-bold fs-6 ${theme === 'dark' ? 'text-white' : 'text-dark'}`}>Explorer</span>
                  <Button variant="success" size="sm" onClick={handleNewProject}
                    className="d-flex align-items-center gap-1 py-1 px-3 fw-semibold border-0"
                    style={{ backgroundColor: '#238636' }}
                    title="Start a new analysis session and clear current data"
                  >
                    <Plus size={14} /> New
                  </Button>
                </div>

                <InputGroup size="sm" className="mb-3">
                  <InputGroup.Text className={theme === 'dark' ? 'bg-[#0d1117] border-[#30363d] text-[#484f58]' : 'bg-white border-gray-300'}>
                    {isRemote ? <Globe size={14} className="text-blue-500" /> : <Folder size={14} />}
                  </InputGroup.Text>
                  <Form.Control
                    placeholder="Local path or Public URL..."
                    className={`${theme === 'dark' ? 'bg-[#0d1117] border-[#30363d] text-[#c9d1d9]' : 'bg-white border-gray-300 text-dark'} py-1.5 focus:ring-0 shadow-none`}
                    style={{ fontSize: '13px' }}
                    value={rootDir}
                    onChange={(e) => setRootDir(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && fetchAnalysis(rootDir)}
                  />
                  <Button
                    variant="outline-secondary"
                    className={`border ${theme === 'dark' ? 'border-[#30363d] hover:bg-[#30363d]' : 'border-gray-200'}`}
                    onClick={triggerFolderPicker}
                    title="Select a local project folder from your computer"
                  >
                    <Folder size={14} />
                  </Button>
                </InputGroup>

                {/* Hidden folder input */}
                <input
                  type="file"
                  ref={folderInputRef}
                  style={{ display: 'none' }}
                  webkitdirectory="true"
                  onChange={handleFolderSelect}
                />

                <div className="mb-4">
                  <span className={`fw-bold fs-6 mb-2 d-block italic ${theme === 'dark' ? 'text-white' : 'text-dark'}`}>History</span>
                  <ListGroup className="mb-4 bg-transparent border-0 gap-1 scrollbar-hide" style={{ maxHeight: '200px', overflowY: 'auto' }}>
                    {history.map((h, i) => (
                      <ListGroup.Item
                        key={i}
                        onClick={() => { setRootDir(h); fetchAnalysis(h); }}
                        className={`bg-transparent border-0 px-2 py-1.5 rounded cursor-pointer small d-flex align-items-center gap-2 ${theme === 'dark' ? 'text-secondary hover:bg-[#30363d] hover:text-white' : 'text-dark hover:bg-gray-100'}`}
                      >
                        <Folder size={12} />
                        <span className="truncate" title={`Re-analyze: ${h}`}>{h}</span>
                      </ListGroup.Item>
                    ))}
                    {history.length === 0 && <div className="text-center py-2 opacity-30 x-small">No history</div>}
                  </ListGroup>

                  <hr className={`mb-4 ${theme === 'dark' ? 'border-[#30363d]' : 'border-gray-200'}`} />

                  <div className="d-flex align-items-center justify-content-between mb-3">
                    <span className={`fw-bold fs-6 italic ${theme === 'dark' ? 'text-white' : 'text-dark'}`}>Project Tree</span>
                    {previewData && <Badge bg="info" className="x-small">STAGED_PREVIEW</Badge>}
                    {data && <Badge bg="success" className="x-small">AUDITED</Badge>}
                  </div>
                  <Card className={`${theme === 'dark' ? 'bg-[#161b22] border-[#30363d]' : 'bg-white border-gray-200'} rounded-lg`}>
                    <div className="p-3">
                      {(data || previewData) ? (
                        <FileTree
                          nodes={data ? data.nodes : previewData.nodes}
                          onSelect={(id) => {
                            try { setSelectedNode(id); }
                            catch (err) { alert(`File Detail Error: ${err.message}`); }
                          }}
                        />
                      ) : (
                        <div className="text-center py-4 opacity-40">
                          <Terminal size={24} className="mx-auto mb-2" />
                          <span className="small font-mono text-[10px] d-block">NO_ACTIVE_SESSION</span>
                          <span className="x-small d-block mt-2 font-italic">Select a folder and click "Run Analysis" to see structure</span>
                        </div>
                      )}
                      {previewData && (
                        <div className="mt-2 pt-2 border-top border-secondary border-opacity-10 text-center">
                          <span className="x-small text-secondary italic opacity-60">
                            {previewData.filtered ? 'Source preview (hiding deps) ' : 'Previewing '}
                            {previewData.nodes.length} of {previewData.total} items
                          </span>
                        </div>
                      )}
                    </div>
                  </Card>
                </div>
              </div>
            </Col>

            {/* MAIN FEED */}
            <Col lg={6} md={12}>
              <div className="mb-4">
                <h2 className={`fs-5 fw-bold mb-3 ${theme === 'dark' ? 'text-white' : 'text-dark'}`}>Architectural Dashboard</h2>
                <Card className={`${theme === 'dark' ? 'bg-[#161b22] border-[#30363d]' : 'bg-white border-gray-200'} rounded-lg shadow-sm`}>
                  <div className={`px-4 py-3 d-flex align-items-center justify-content-between border-bottom ${theme === 'dark' ? 'border-[#30363d]' : 'border-gray-200'}`}>
                    <span className="fw-bold small">Neural Audit Engine</span>
                    <Badge bg={theme === 'dark' ? 'dark' : 'secondary'} className="border border-secondary font-mono">v4.4-STABLE</Badge>
                  </div>
                  <div className="p-4">
                    <div className={`d-flex align-items-center gap-3 border rounded-lg p-3 ${theme === 'dark' ? 'bg-[#0d1117] border-[#30363d]' : 'bg-light border-gray-200'}`}>
                      <div className={`p-3 rounded-circle ${theme === 'dark' ? 'bg-[#1f6feb]/10' : 'bg-primary/10'}`}>
                        <Cpu className="text-[#1f6feb]" size={28} />
                      </div>
                      <div className="flex-grow-1">
                        <div className="small text-secondary mb-1">Target Source: <span className="font-monospace text-blue-500">{isRemote ? 'REMOTE_REPO' : 'LOCAL_FS'}</span></div>
                        <div className="d-flex align-items-center gap-2">
                          <Button
                            variant="primary"
                            className="fw-bold border-0 px-4"
                            style={{ backgroundColor: '#1f6feb' }}
                            onClick={() => fetchAnalysis()}
                            disabled={loading}
                          >
                            {loading ? 'Initializing Engine...' : 'Run Analysis'}
                          </Button>
                          {isRemote && <Badge bg="info" className="text-white">GIT_CLONE</Badge>}
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 x-small text-secondary opacity-60">
                      Supports: GitHub, GitLab, Bitbucket, SourceForge & Local Directories
                    </div>
                  </div>
                </Card>
              </div>

              <Nav variant="tabs" activeKey={activeTab} onSelect={(k) => setActiveTab(k)} className={`border-bottom mb-4 gap-2 ${theme === 'dark' ? 'border-[#30363d]' : 'border-gray-200'}`}>
                <Nav.Item>
                  <Nav.Link eventKey="topology" className={`bg-transparent border-0 px-3 py-2 small fw-bold tracking-tight ${activeTab === 'topology' ? (theme === 'dark' ? 'text-white border-bottom border-danger' : 'text-primary border-bottom border-primary') : 'text-secondary opacity-60'}`} style={{ borderBottomWidth: activeTab === 'topology' ? '2px' : '0', borderBottomColor: theme === 'dark' ? '#f78166' : '#0d6efd' }}>
                    <Activity size={16} className="me-2" /> Topology
                  </Nav.Link>
                </Nav.Item>
                <Nav.Item>
                  <Nav.Link eventKey="violations" className={`bg-transparent border-0 px-3 py-2 small fw-bold tracking-tight ${activeTab === 'violations' ? (theme === 'dark' ? 'text-white border-bottom border-danger' : 'text-primary border-bottom border-primary') : 'text-secondary opacity-60'}`} style={{ borderBottomWidth: activeTab === 'violations' ? '2px' : '0', borderBottomColor: theme === 'dark' ? '#f78166' : '#0d6efd' }}>
                    <AlertTriangle size={16} className="me-2" /> Drifts <Badge bg="danger" pill className="ms-1">{reasoning?.violations?.length || 0}</Badge>
                  </Nav.Link>
                </Nav.Item>
                <Nav.Item>
                  <Nav.Link eventKey="suggestions" className={`bg-transparent border-0 px-3 py-2 small fw-bold tracking-tight ${activeTab === 'suggestions' ? (theme === 'dark' ? 'text-white border-bottom border-danger' : 'text-primary border-bottom border-primary') : 'text-secondary opacity-60'}`} style={{ borderBottomWidth: activeTab === 'suggestions' ? '2px' : '0', borderBottomColor: theme === 'dark' ? '#f78166' : '#0d6efd' }}>
                    <Zap size={16} className="me-2" /> Refactors <Badge bg="warning" text="dark" pill className="ms-1">{reasoning?.suggestions?.length || 0}</Badge>
                  </Nav.Link>
                </Nav.Item>
              </Nav>

              <Card className={`${theme === 'dark' ? 'bg-[#161b22] border-[#30363d]' : 'bg-white border-gray-200'} rounded-lg overflow-hidden shadow-sm`} style={{ minHeight: '850px' }}>
                <div className="position-absolute top-0 end-0 m-3 z-index-10">
                  <Button
                    variant="dark"
                    size="sm"
                    className="border-[#30363d] bg-[#0d1117] hover:bg-[#1f6feb] transition-colors"
                    onClick={() => setShowFullscreen(true)}
                    title="Open IMAX Fullscreen Audit"
                  >
                    <span className="me-2">[+]</span> Expand Topology
                  </Button>
                </div>
                <div style={{ height: '850px', width: '100%', backgroundColor: '#0d1117' }}>
                  {data ? (
                    <DependencyGraph
                      data={data}
                      selectedId={selectedNode}
                      onNodeClick={(id) => {
                        try { setSelectedNode(id); }
                        catch (err) { alert(`Graph interaction error: ${err.message}`); }
                      }}
                    />
                  ) : (
                    <div className="h-100 d-flex flex-column align-items-center justify-content-center opacity-20">
                      <Share2 size={48} className="mb-3" />
                      <span className="text-[10px] font-mono tracking-widest uppercase">READY_FOR_DEPLOYMENT</span>
                    </div>
                  )}
                </div>
              </Card>
            </Col>

            {/* RIGHT SIDEBAR */}
            <Col lg={3} className="d-none d-lg-block">
              <div className="sticky-top" style={{ top: '80px' }}>
                <h3 className={`fw-bold fs-6 mb-3 ${theme === 'dark' ? 'text-white' : 'text-dark'}`}>Registry Insights</h3>
                <Card className={`${theme === 'dark' ? 'bg-[#161b22] border-[#30363d]' : 'bg-white border-gray-200'} rounded-lg overflow-hidden mb-4`}>
                  <div className="p-3">
                    {reasoning?.patterns?.map((p, i) => (
                      <div key={i} className="mb-3 d-flex align-items-center gap-2">
                        <div className="p-1 bg-success bg-opacity-10 rounded text-success"><Shield size={14} /></div>
                        <div className="small fw-bold">{p} Pattern</div>
                      </div>
                    )) || <div className="small text-secondary italic">Awaiting reasoning engine...</div>}
                  </div>
                </Card>

                <h3 className={`fw-bold fs-6 mb-3 ${theme === 'dark' ? 'text-white' : 'text-dark'}`}>Entity Audit</h3>
                <Card className={`${theme === 'dark' ? 'bg-[#161b22] border-[#30363d]' : 'bg-white border-gray-200'} rounded-lg mb-4 shadow-sm`}>
                  <Card.Body className="p-3">
                    {selectedNode ? (
                      <div className="space-y-3">
                        <div className="d-flex align-items-start gap-2">
                          <FileCode size={18} className="text-blue-500 mt-1" />
                          <div className="min-w-0">
                            <div className="fw-bold truncate leading-none mb-1 uppercase tracking-tighter" style={{ fontSize: '12px' }}>{String(selectedNode).replace(/\\/g, '/').split('/').pop()}</div>
                            <div className="text-secondary font-monospace truncate" style={{ fontSize: '10px' }}>{String(selectedNode)}</div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-4 opacity-40">
                        <Info size={20} className="mb-2" />
                        <div className="small">Select a node</div>
                      </div>
                    )}
                  </Card.Body>
                </Card>
              </div>
            </Col>
          </Row>
        </Container>

        <footer className={`mt-5 border-top py-5 text-center ${theme === 'dark' ? 'bg-[#0d1117] border-[#30363d]' : 'bg-light border-gray-200'}`}>
          <div className="d-flex justify-content-center gap-4 opacity-50 mb-3">
            <div className="d-flex align-items-center gap-2 small fw-bold text-success">
              <div className="w-2 h-2 rounded-circle bg-success shadow-sm" /> ENGINE_READY
            </div>
            <div className="d-flex align-items-center gap-2 small fw-bold">
              <Binary size={14} /> V4.4.0
            </div>
          </div>
          <p className="x-small fw-black text-secondary tracking-[0.4em] uppercase">Explain-My-Codebase • Senior Architect Edition</p>
        </footer>



        {/* IMAX FULLSCREEN AUDIT MODAL */}
        <Modal
          show={showFullscreen}
          onHide={() => setShowFullscreen(false)}
          fullscreen={true}
          className="dark-modal p-0"
        >
          <Modal.Body className="p-0 position-relative w-100 h-100 bg-[#0d1117] overflow-hidden">
            <div className="position-absolute top-0 end-0 m-4 z-index-100">
              <Button
                variant="outline-light"
                size="sm"
                className="opacity-50 hover:opacity-100 border-0 fs-4"
                onClick={() => setShowFullscreen(false)}
              >
                &times;
              </Button>
            </div>
            {data ? (
              <DependencyGraph
                data={data}
                selectedId={selectedNode}
                onNodeClick={setSelectedNode}
              />
            ) : (
              <div className="h-100 d-flex flex-column align-items-center justify-content-center opacity-20">
                <Share2 size={64} className="mb-4" />
                <span className="font-mono tracking-widest uppercase">AUDIT_NOT_INITIALIZED</span>
              </div>
            )}
          </Modal.Body>
        </Modal>

        {/* Toast Notification */}
        <ToastContainer position="top-center" className="mt-4 pt-5">
          <Toast
            onClose={() => setShowToast(false)}
            show={showToast}
            delay={5000}
            autohide
            className={theme === 'dark' ? 'bg-[#1f6feb] text-white border-0 py-1' : 'bg-primary text-white'}
          >
            <Toast.Body className="d-flex align-items-center gap-2">
              <Box size={16} />
              <span className="fw-bold fw-semibold small">{toastMsg}</span>
            </Toast.Body>
          </Toast>
        </ToastContainer>

        <style dangerouslySetInnerHTML={{
          __html: `
        .dark-modal .modal-content { background: #0d1117; color: white; border: 1px solid #30363d; }
        .custom-scrollbar::-webkit-scrollbar { width: 5px; height: 5px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #30363d; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #484f58; }
        .x-small { font-size: 11px; }
        .text-blue-500 { color: #1f6feb !important; }
        .italic { font-style: italic; }
         .scrollbar-hide::-webkit-scrollbar { display: none; }
         [data-bs-theme='dark'] .card { --bs-card-bg: #161b22; --bs-card-border-color: #30363d; }
         [data-bs-theme='light'] .card { --bs-card-bg: #fff; --bs-card-border-color: #dee2e6; }
         
         .zepto-loader {
           width: 60px;
           height: 60px;
           border: 4px solid rgba(255, 255, 255, 0.1);
           border-top: 4px solid #1f6feb;
           border-radius: 50%;
           animation: zepto-spin 0.8s cubic-bezier(0.5, 0, 0.5, 1) infinite;
           box-shadow: 0 0 20px rgba(31, 111, 235, 0.2);
         }
         @keyframes zepto-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
         .animate-pulse { animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
         @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .5; } }
       `}} />
      </div>
    </ErrorBoundary>
  );
}

const FileCode = ({ size, className }) => <Code size={size} className={className} />;

export default App;
