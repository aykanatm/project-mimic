import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Settings, 
  Trash2, 
  Activity, 
  Server, 
  ChevronRight,
  AlertCircle,
  Terminal,
  Search
} from 'lucide-react';
import { binService, Bin, RequestLog } from './api';
import { BrowserRouter as Router, Routes, Route, useNavigate } from 'react-router-dom';
import BinInspector from './BinInspector';

// --- Components ---

const StatusBadge = ({ status }: { status: number }) => {
  let color = 'bg-gray-500';
  if (status >= 200 && status < 300) color = 'bg-green-600';
  else if (status >= 400 && status < 500) color = 'bg-yellow-600';
  else if (status >= 500) color = 'bg-red-600';

  return (
    <span className={`px-2 py-1 rounded text-xs font-bold ${color} text-white`}>
      {status}
    </span>
  );
};

const Modal = ({ isOpen, onClose, title, children }: { 
  isOpen: boolean; 
  onClose: () => void; 
  title: string; 
  children: React.ReactNode 
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-4 border-b border-slate-700 flex justify-between items-center bg-slate-800/50">
          <h3 className="text-lg font-semibold text-slate-200">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            ✕
          </button>
        </div>
        <div className="p-6 overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
};

// --- Main App ---

function Dashboard() {
  const navigate = useNavigate();
  const [bins, setBins] = useState<Bin[]>([]);
  const [totalBins, setTotalBins] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedBinId, setSelectedBinId] = useState<string | null>(null);
  const [view, setView] = useState<'list' | 'config' | 'create'>('list');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [copiedCurlState, setCopiedCurlState] = useState<{ open: boolean, command: string }>({ 
    open: false, 
    command: '' 
  });

  // Debounce search input to avoid excessive API calls
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    fetchBins(currentPage, searchQuery);
  }, [currentPage, searchQuery]);

  const fetchBins = async (page: number, search = '') => {
    try {
      setLoading(true);
      const response = await binService.getBins(page, 10, search);
      setBins(response.data);
      setTotalBins(response.total);
      setError(null);
    } catch (err) {
      setError(`Failed to connect to the backend server at ${window.location.origin}. Is it running?`);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBin = async (config: any) => {
    try {
      await binService.createBin(config);
      await fetchBins(currentPage, searchQuery);
    } catch (err) {
      setError('Failed to create bin');
    }
  };

  const handleDeleteBin = async (id: string) => {
    if (!confirm('Are you sure you want to delete this bin?')) return;
    try {
      await binService.deleteBin(id);
      // FIX-09: clamp to the last valid page so a delete on the last page
      // doesn't land on an empty page; preserve the active search filter.
      const remaining = totalBins - 1;
      const lastPage = Math.max(1, Math.ceil(remaining / 10));
      const page = Math.min(currentPage, lastPage);
      if (page === currentPage) {
        await fetchBins(currentPage, searchQuery);
      } else {
        setCurrentPage(page);
      }
    } catch (err) {
      setError('Failed to delete bin');
    }
  };

  const copyCurl = async (id: string) => {
    const origin = window.location.origin;
    const bin = bins.find(b => b.id === id);
    const isFile = bin?.is_file_download === 1;
    
    const curl = isFile 
      ? `curl -L ${origin}/bin/${id}/request -o mock-file.bin`
      : `curl -X GET ${origin}/bin/${id}/request`;

    try {
      await navigator.clipboard.writeText(curl);
      setCopiedCurlState({ open: true, command: curl });
    } catch (err) {
      setError('Failed to copy to clipboard');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950">
      {/* Header */}
      <header className="sticky top-0 z-20 w-full bg-slate-950 border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-6 md:py-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <Server className="text-indigo-500 w-8 h-8" />
                <h1 className="text-3xl font-bold text-white tracking-tight">Mimic</h1>
              </div>
              <p className="text-slate-400">HTTP Request Inspector & Mock Server</p>
            </div>

            <button 
              onClick={() => setView('create')}
              className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg font-medium transition-all shadow-lg shadow-indigo-500/20"
            >
              <Plus size={18} /> Create New Bin
            </button>
          </div>

          <div className="relative group w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-indigo-400 transition-colors" size={18} />
            <input 
              type="text"
              placeholder="Search bins by description..."
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setCurrentPage(1); // Reset to page 1 on new search
              }}
              className="w-full pl-10 pr-4 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-200 placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
            />
          </div>
        </div>
      </header>

      <main className="px-4 md:px-8 max-w-6xl mx-auto py-8">
        {error && (
          <div className="mb-6 p-4 bg-red-900/30 border border-red-500/50 rounded-lg flex items-center gap-3 text-red-200">
            <AlertCircle size={20} /> {error}
          </div>
        )}

        {loading ? (
        <div className="flex items-center justify-center h-64 text-slate-500 animate-pulse">
          Loading bins...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {bins.length === 0 ? (
            <div className="text-center py-20 border-2 border-dashed border-slate-700 rounded-2xl text-slate-500">
              No bins found. Create one to start capturing requests!
            </div>
          ) : (
            <>
              <div className="overflow-hidden bg-slate-800 border border-slate-700 rounded-xl shadow-sm">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-900/50 text-slate-400 text-sm uppercase tracking-wider">
                      <th className="p-4 font-medium">Bin ID</th>
                      <th className="p-4 font-medium">Description</th>
                      <th className="p-4 font-medium">Mock Status</th>
                      <th className="p-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700">
                      {bins.map(bin => (
                        <tr 
                          key={bin.id} 
                          onClick={() => navigate(`/bin/${bin.id}`)}
                          className="hover:bg-slate-700/30 transition-colors group cursor-pointer"
                        >
                          <td className="p-4 font-mono text-sm text-indigo-300">
                            <span className="group-hover:underline">{bin.id}</span>
                          </td>
                          <td className="p-4 text-sm text-slate-400 italic">
                            {bin.description || 'No description provided'}
                          </td>
                          <td className="p-4">
                            <StatusBadge status={bin.mock_status || 200} />
                          </td>
                          <td className="p-4 text-right flex justify-end gap-2">
                          <button 
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              copyCurl(bin.id); 
                            }}
                            className="p-2 text-slate-400 hover:text-indigo-400 hover:bg-indigo-900/30 rounded-md transition-all"
                            title="Copy Sample Curl"
                          >
                            <Terminal size={18} />
                          </button>
                          <button 
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              setSelectedBinId(bin.id); 
                              setView('config'); 
                            }}
                            className="p-2 text-slate-400 hover:text-white hover:bg-slate-600 rounded-md transition-all"
                            title="Configure Mock"
                          >
                            <Settings size={18} />
                          </button>
                            <button 
                              onClick={(e) => { 
                                e.stopPropagation(); 
                                handleDeleteBin(bin.id); 
                              }}
                              className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-900/30 rounded-md transition-all"
                              title="Delete Bin"
                            >
                              <Trash2 size={18} />
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              {/* Table content only here */}
            </>
          )}
        </div>
      )}
      </main>

      {bins.length > 0 && !loading && (
        <footer className="sticky bottom-0 z-20 w-full bg-slate-950 border-t border-slate-800">
          <div className="max-w-6xl mx-auto px-4 md:px-8 py-4 flex items-center justify-between">
            <p className="text-sm text-slate-400">
              Showing <span className="text-slate-200">{bins.length}</span> of <span className="text-slate-200">{totalBins}</span> bins
            </p>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 rounded bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Previous
              </button>
              <span className="text-sm text-slate-400 font-medium">
                Page {currentPage} of {Math.ceil(totalBins / 10)}
              </span>
              <button 
                onClick={() => setCurrentPage(prev => prev + 1)}
                disabled={currentPage >= Math.ceil(totalBins / 10)}
                className="px-3 py-1 rounded bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Modals */}
      <CreateBinModal 
        isOpen={view === 'create'} 
        onClose={() => setView('list')} 
        onCreate={async (config) => {
          await handleCreateBin(config);
          setView('list');
        }}
      />

      <ConfigModal 
        isOpen={view === 'config'} 
        onClose={() => setView('list')} 
        binId={selectedBinId} 
        onSave={async (config) => {
          if (selectedBinId) {
            await binService.updateConfig(selectedBinId, config);
            await fetchBins(currentPage);
            setView('list');
          }
        }}
      />

      <Modal 
        isOpen={copiedCurlState.open} 
        onClose={() => setCopiedCurlState({ open: false, command: '' })} 
        title="Command Copied!"
      >
        <div className="space-y-4">
          <p className="text-slate-300 text-sm">The sample curl command has been copied to your clipboard:</p>
          <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 font-mono text-sm text-indigo-300 break-all">
            {copiedCurlState.command}
          </div>
          <div className="flex justify-end pt-2">
            <button 
              onClick={() => setCopiedCurlState({ open: false, command: '' })}
              className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2 rounded-lg font-medium transition-all"
            >
              Got it!
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/bin/:id" element={<BinInspector />} />
      </Routes>
    </Router>
  );
}

// --- Sub-components for Modals ---

function CreateBinModal({ isOpen, onClose, onCreate }: { 
  isOpen: boolean; 
  onClose: () => void; 
  onCreate: (config: any) => void 
}) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    description: '',
    mock_status: 200,
    mock_body: '{"message": "Success"}',
    mock_headers: '{"Content-Type": "application/json"}',
    is_file_download: false,
    is_streaming: false,
    file_size: 0
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      let parsedBody = formData.mock_body;
      if (formData.mock_body) {
        parsedBody = JSON.parse(formData.mock_body);
      }

      await onCreate({
        description: formData.description,
        mock_status: Number(formData.mock_status),
        mock_body: parsedBody,
        mock_headers: JSON.parse(formData.mock_headers),
        is_file_download: formData.is_file_download,
        is_streaming: formData.is_streaming,
        file_size: Number(formData.file_size)
      });
    } catch (err) {
      alert('Invalid JSON in body or headers');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create New Bin">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-2 mb-4 p-3 bg-slate-900/50 rounded-lg border border-slate-700">
          <input 
            type="checkbox" 
            id="is_file_download"
            checked={formData.is_file_download}
            onChange={e => setFormData({
              ...formData, 
              is_file_download: e.target.checked,
              mock_body: e.target.checked ? '{"message": "File download enabled"}' : formData.mock_body
            })}
            className="w-4 h-4 text-indigo-600 bg-slate-800 border-slate-600 rounded focus:ring-indigo-500"
          />
          <label htmlFor="is_file_download" className="text-sm font-medium text-slate-200 cursor-pointer">
            File Download
          </label>
        </div>

        {formData.is_file_download && (
          <div className="animate-in slide-in-from-top-2 duration-200 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">File Size in Bytes</label>
              <input 
                type="number" 
                value={formData.file_size}
                onChange={e => setFormData({...formData, file_size: parseInt(e.target.value) || 0})}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="e.g. 1024"
              />
            </div>
            <div className="flex items-center gap-2 p-3 bg-slate-900/50 rounded-lg border border-slate-700">
              <input 
                type="checkbox" 
                id="create_is_streaming"
                checked={formData.is_streaming}
                onChange={e => setFormData({...formData, is_streaming: e.target.checked})}
                className="w-4 h-4 text-indigo-600 bg-slate-800 border-slate-600 rounded focus:ring-indigo-500"
              />
              <label htmlFor="create_is_streaming" className="text-sm font-medium text-slate-200 cursor-pointer">
                Enable Streaming
              </label>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">Description</label>
            <input 
              type="text" 
              value={formData.description}
              onChange={e => setFormData({...formData, description: e.target.value})}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
              placeholder="e.g. User Profile API Mock"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">HTTP Status Code</label>
            <input 
              type="number" 
              value={formData.mock_status}
              onChange={e => {
                const parsed = parseInt(e.target.value);
                // FIX-01: keep the previous value when the field is cleared (parseInt('') -> NaN)
                setFormData({...formData, mock_status: Number.isNaN(parsed) ? formData.mock_status : parsed});
              }}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-400 mb-1">Response Body (JSON)</label>
          <textarea 
            rows={6}
            value={formData.mock_body}
            onChange={e => setFormData({...formData, mock_body: e.target.value})}
            disabled={formData.is_file_download}
            className={`w-full border rounded-lg p-2 text-white font-mono text-sm focus:ring-2 focus:ring-indigo-500 outline-none ${
              formData.is_file_download 
                ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed opacity-60' 
                : 'bg-slate-900 border-slate-700 text-white'
            }`}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-400 mb-1">Response Headers (JSON)</label>
          <textarea 
            rows={3}
            value={formData.mock_headers}
            onChange={e => setFormData({...formData, mock_headers: e.target.value})}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white font-mono text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>
        <div className="flex justify-end gap-3 pt-4">
          <button type="button" onClick={onClose} className="px-4 py-2 text-slate-400 hover:text-white transition-colors">Cancel</button>
          <button 
            type="submit" 
            disabled={loading}
            className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2 rounded-lg font-medium disabled:opacity-50 transition-all"
          >
            {loading ? 'Creating...' : 'Create Bin'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ConfigModal({ isOpen, onClose, binId, onSave }: { 
  isOpen: boolean; 
  onClose: () => void; 
  binId: string | null; 
  onSave: (config: any) => void 
}) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    description: '',
    mock_status: 200,
    mock_body: '',
    mock_headers: '{}',
    is_file_download: false,
    is_streaming: false,
    file_size: 0
  });

  useEffect(() => {
    if (isOpen && binId) {
      binService.getBin(binId).then(bin => {
        setFormData({
          description: bin.description || '',
          mock_status: bin.mock_status,
          mock_body: bin.mock_body || '',
          mock_headers: bin.mock_headers || '{}',
          is_file_download: !!bin.is_file_download,
          is_streaming: !!bin.is_streaming,
          file_size: bin.file_size || 0
        });
      }).catch(() => {
        console.error('Failed to fetch bin details');
      });
    }
  }, [binId, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      let parsedBody = formData.mock_body;
      if (formData.mock_body) {
        JSON.parse(formData.mock_body); // Validation
        parsedBody = JSON.parse(formData.mock_body);
      }

      await onSave({
        description: formData.description,
        mock_status: Number(formData.mock_status),
        mock_body: parsedBody,
        mock_headers: JSON.parse(formData.mock_headers),
        is_file_download: formData.is_file_download,
        is_streaming: formData.is_streaming,
        file_size: Number(formData.file_size)
      });
    } catch (err) {
      alert('Invalid JSON in body or headers');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Configure Mock Response">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-2 mb-4 p-3 bg-slate-900/50 rounded-lg border border-slate-700">
          <input 
            type="checkbox" 
            id="config_is_file_download"
            checked={formData.is_file_download}
            onChange={e => setFormData({
              ...formData, 
              is_file_download: e.target.checked,
              mock_body: e.target.checked ? '{"message": "File download enabled"}' : formData.mock_body
            })}
            className="w-4 h-4 text-indigo-600 bg-slate-800 border-slate-600 rounded focus:ring-indigo-500"
          />
          <label htmlFor="config_is_file_download" className="text-sm font-medium text-slate-200 cursor-pointer">
            File Download
          </label>
        </div>

        {formData.is_file_download && (
          <div className="animate-in slide-in-from-top-2 duration-200 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">File Size in Bytes</label>
              <input 
                type="number" 
                value={formData.file_size}
                onChange={e => setFormData({...formData, file_size: parseInt(e.target.value) || 0})}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="e.g. 1024"
              />
            </div>
            <div className="flex items-center gap-2 p-3 bg-slate-900/50 rounded-lg border border-slate-700">
              <input 
                type="checkbox" 
                id="config_is_streaming"
                checked={formData.is_streaming}
                onChange={e => setFormData({...formData, is_streaming: e.target.checked})}
                className="w-4 h-4 text-indigo-600 bg-slate-800 border-slate-600 rounded focus:ring-indigo-500"
              />
              <label htmlFor="config_is_streaming" className="text-sm font-medium text-slate-200 cursor-pointer">
                Enable Streaming
              </label>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">Description</label>
            <input 
              type="text" 
              value={formData.description}
              onChange={e => setFormData({...formData, description: e.target.value})}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
              placeholder="e.g. User Profile API Mock"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">HTTP Status Code</label>
            <input 
              type="number" 
              value={formData.mock_status}
              onChange={e => {
                const parsed = parseInt(e.target.value);
                // FIX-01: keep the previous value when the field is cleared (parseInt('') -> NaN)
                setFormData({...formData, mock_status: Number.isNaN(parsed) ? formData.mock_status : parsed});
              }}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-400 mb-1">Response Body (JSON)</label>
          <textarea 
            rows={6}
            value={formData.mock_body}
            onChange={e => setFormData({...formData, mock_body: e.target.value})}
            disabled={formData.is_file_download}
            className={`w-full border rounded-lg p-2 text-white font-mono text-sm focus:ring-2 focus:ring-indigo-500 outline-none ${
              formData.is_file_download 
                ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed opacity-60' 
                : 'bg-slate-900 border-slate-700 text-white'
            }`}
            placeholder='{"message": "Hello World"}'
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-400 mb-1">Response Headers (JSON)</label>
          <textarea 
            rows={3}
            value={formData.mock_headers}
            onChange={e => setFormData({...formData, mock_headers: e.target.value})}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white font-mono text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            placeholder='{"Content-Type": "application/json"}'
          />
        </div>
        <div className="flex justify-end gap-3 pt-4">
          <button type="button" onClick={onClose} className="px-4 py-2 text-slate-400 hover:text-white transition-colors">Cancel</button>
          <button 
            type="submit" 
            disabled={loading}
            className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2 rounded-lg font-medium disabled:opacity-50 transition-all"
          >
            {loading ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </form>
    </Modal>
  );
}