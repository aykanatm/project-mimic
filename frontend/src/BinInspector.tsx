import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { binService as service, RequestLog as LogType } from './api';
import { 
  Server as ServerIcon, 
  ArrowLeft as ArrowLeftIcon,
  Copy,
  Check,
  Trash2
} from 'lucide-react';

// FIX-03: captured bodies may be non-JSON (text/plain, form) — pretty-print JSON
// when valid, otherwise show the raw string.
function prettyBody(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

export default function BinInspector() {
  const { id } = useParams<{ id: string }>();
  const [requests, setRequests] = useState<LogType[]>([]);
  const [binDescription, setBinDescription] = useState<string | null>(null);
  const [isBinFile, setIsBinFile] = useState(false);
  const [selectedReq, setSelectedReq] = useState<LogType | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showClearModal, setShowClearModal] = useState(false);

  const handleCopy = async () => {
    const origin = window.location.origin;
    
    const curl = isBinFile 
      ? `curl -L ${origin}/bin/${id}/request -o mock-file.bin`
      : `curl -X GET ${origin}/bin/${id}/request`;
    
    try {
      await navigator.clipboard.writeText(curl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy', err);
      alert('Clipboard access denied. Please check browser permissions.');
    }
  };

  const handleClearAllClick = () => {
    setShowClearModal(true);
  };

  const confirmClearRequests = async () => {
    if (!id) return;
    setShowClearModal(false);
    try {
      await service.clearRequests(id);
      const data = await service.getRequests(id);
      setRequests(data);
    } catch (err) {
      console.error('Failed to clear requests', err);
      alert('Failed to clear requests. Please try again.');
    }
  };

  useEffect(() => {
    if (id) {
      const fetchBinDetails = async () => {
        try {
          const bin = await service.getBin(id!);
          setBinDescription(bin.description);
          setIsBinFile(bin.is_file_download === 1);
        } catch (err) {
          console.error('Failed to fetch bin details', err);
        }
      };

      const fetchReqs = async () => {
        try {
          const data = await service.getRequests(id!);
          setRequests(data);
        } catch (err) {
          console.error('Failed to fetch requests', err);
        } finally {
          setLoading(false);
        }
      };

      fetchBinDetails();
      fetchReqs();
      const interval = setInterval(fetchReqs, 3000);
      return () => clearInterval(interval);
    }
  }, [id]);

  if (!id) return <div className="text-white p-8">No Bin ID provided.</div>;
  if (loading) return <div className="text-white p-8 animate-pulse">Loading requests...</div>;

  return (
    <div className="min-h-screen bg-slate-900 text-slate-200 p-4 md:p-8 relative">
      <header className="max-w-screen-2xl mx-auto flex items-center justify-between mb-8">
        <Link 
          to="/" 
          className="flex items-center gap-2 text-indigo-400 hover:text-indigo-300 transition-colors group"
        >
          <ArrowLeftIcon size={20} className="group-hover:-translate-x-1 transition-transform" />
          Back to Dashboard
        </Link>
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3">
            <ServerIcon className="text-indigo-500 w-6 h-6" />
            <h1 className="text-xl font-bold text-white">
              {binDescription || 'Unnamed Bin'} <span className="font-mono text-indigo-400 text-lg opacity-80">({id})</span>
            </h1>
          </div>

          <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-lg p-1 pl-3 shadow-inner">
            <span className="text-xs font-mono text-indigo-300 truncate max-w-[200px] md:max-w-sm">
              {isBinFile 
                ? `curl -L ${window.location.origin}/bin/${id}/request -o mock-file.bin`
                : `curl -X GET ${window.location.origin}/bin/${id}/request`}
            </span>
            <button 
              onClick={handleCopy}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-md transition-all relative"
              title="Copy Curl Command"
            >
              {copied ? <Check size={16} className="text-green-400" /> : <Copy size={16} />}
            </button>
          </div>
          <button 
            onClick={handleClearAllClick}
            className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-all"
            title="Clear All Requests"
          >
            <Trash2 size={20} />
          </button>
        </div>
      </header>

      <main className="max-w-screen-2xl mx-auto flex gap-6 h-[80vh]">
        {/* Request List */}
        <div className="w-1/3 border-r border-slate-700 overflow-y-auto pr-4 space-y-2">
          {requests.length === 0 ? (
            <p className="text-slate-500 text-sm italic">No requests captured yet...</p>
          ) : (
            requests.map(req => (
              <div 
                key={req.id} 
                onClick={() => setSelectedReq(req)}
                className={`p-3 rounded-lg cursor-pointer transition-all border ${
                  selectedReq?.id === req.id 
                    ? 'bg-indigo-600/20 border-indigo-500 text-white' 
                    : 'bg-slate-800 border-transparent text-slate-400 hover:border-slate-600 hover:bg-slate-700'
                }`}
              >
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-bold uppercase">{req.method}</span>
                  <span className="text-[10px] opacity-60">{new Date(req.timestamp).toLocaleTimeString()}</span>
                </div>
                <div className="text-xs truncate font-mono">{req.url}</div>
              </div>
            ))
          )}
        </div>

        {/* Detail View */}
        <div className="w-2/3 overflow-y-auto pl-4">
          {selectedReq ? (
            <div className="space-y-6">
              <div>
                <h4 className="text-xs font-bold text-slate-500 uppercase mb-2 tracking-widest">Request Details</h4>
                <div className="flex items-center gap-2 p-3 bg-slate-800 rounded-lg border border-slate-700">
                  <span className="px-2 py-1 bg-indigo-600 text-white text-xs font-bold rounded">{selectedReq.method}</span>
                  <span className="text-sm font-mono text-indigo-300 truncate">{selectedReq.url}</span>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-500 uppercase mb-2 tracking-widest">Headers</h4>
                <div className="bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
                  <table className="w-full text-xs font-mono">
                    <tbody className="divide-y divide-slate-700">
                      {Object.entries(JSON.parse(selectedReq.headers || '{}')).map(([k, v]) => (
                        <tr key={k}>
                          <td className="p-2 text-indigo-400 bg-slate-900/50 w-1/3">{k}</td>
                          <td className="p-2 text-slate-300 break-all">{String(v)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-500 uppercase mb-2 tracking-widest">Query Parameters</h4>
                <div className="bg-slate-800 rounded-lg border border-slate-700 p-3 font-mono text-xs text-slate-300">
                  {selectedReq.query_params || 'None'}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-500 uppercase mb-2 tracking-widest">Body</h4>
                <div className="bg-slate-800 rounded-lg border border-slate-700 p-3 font-mono text-xs text-slate-300 whitespace-pre-wrap overflow-x-auto">
                  {selectedReq.body ? (
                    <pre>{prettyBody(selectedReq.body)}</pre>
                  ) : (
                    <span className="italic opacity-50">No body content</span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-slate-500 italic text-sm">
              Select a request to view details
            </div>
          )}
        </div>
      </main>

      <ConfirmationModal 
        isOpen={showClearModal} 
        onClose={() => setShowClearModal(false)} 
        onConfirm={confirmClearRequests} 
        title="Clear All Requests"
        message="Are you sure you want to clear all captured requests for this bin? This action cannot be undone."
      />
    </div>
  );
}

function ConfirmationModal({ isOpen, onClose, onConfirm, title, message }: { 
  isOpen: boolean; 
  onClose: () => void; 
  onConfirm: () => void; 
  title: string; 
  message: string; 
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200">
        <div className="p-4 border-b border-slate-700 flex justify-between items-center bg-slate-800/50">
          <h3 className="text-lg font-semibold text-slate-200">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            ✕
          </button>
        </div>
        <div className="p-6">
          <div className="flex items-start gap-4 mb-6">
            <div className="p-2 bg-red-500/10 text-red-500 rounded-lg">
              <Trash2 size={20} />
            </div>
            <p className="text-slate-300 text-sm leading-relaxed">
              {message}
            </p>
          </div>
          <div className="flex justify-end gap-3">
            <button 
              onClick={onClose} 
              className="px-4 py-2 text-sm font-medium text-slate-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button 
              onClick={onConfirm} 
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-500 rounded-lg transition-all shadow-lg shadow-red-900/20"
            >
              Clear All
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
