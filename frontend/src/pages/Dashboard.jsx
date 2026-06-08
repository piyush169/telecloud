import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, File, Download, LogOut, HardDrive } from 'lucide-react';

export default function Dashboard() {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);
  const navigate = useNavigate();
  const token = localStorage.getItem('telecloud_token');

  const fetchFiles = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/files`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setFiles(await res.json());
    } catch (err) {
      console.error("Failed to fetch files");
    }
  };

  useEffect(() => {
    fetchFiles();
  }, []);

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/files/upload`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      
      if (res.ok) {
        fetchFiles(); // Refresh list
      } else {
        alert('Upload failed');
      }
    } catch (err) {
      alert('Network error during upload');
    }
    setUploading(false);
    fileInputRef.current.value = ''; // reset input
  };

  const handleDownload = async (fileId, fileName) => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/files/download/${fileId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!res.ok) throw new Error("Download failed");
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      alert('Failed to securely download file.');
    }
  };

  const logout = () => {
    localStorage.removeItem('telecloud_token');
    navigate('/');
  };

  return (
    <div className="max-w-5xl mx-auto p-6">
      <header className="flex justify-between items-center mb-10 pb-6 border-b border-slate-800">
        <div className="flex items-center gap-3 text-2xl font-bold text-white">
          <HardDrive className="text-blue-500" />
          TeleCloud Workspace
        </div>
        <button onClick={logout} className="text-slate-400 hover:text-white flex items-center gap-2 transition-colors">
          <LogOut size={18} /> Disconnect
        </button>
      </header>

      {/* Upload Zone */}
      <div 
        className="border-2 border-dashed border-slate-700 bg-slate-800/50 hover:bg-slate-800 transition-colors rounded-2xl p-12 text-center cursor-pointer mb-10 group"
        onClick={() => !uploading && fileInputRef.current.click()}
      >
        <input 
          type="file" 
          className="hidden" 
          ref={fileInputRef} 
          onChange={handleUpload} 
          disabled={uploading}
        />
        <div className="bg-slate-900 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
          <UploadCloud size={32} className={uploading ? "text-slate-500 animate-pulse" : "text-blue-400"} />
        </div>
        <h3 className="text-xl font-medium text-white mb-2">
          {uploading ? 'Encrypting & Transmitting to Telegram...' : 'Click or drag artifact to upload'}
        </h3>
        <p className="text-slate-500">Files up to 2.0 GB are supported natively via MTProto</p>
      </div>

      {/* File List */}
      <div>
        <h2 className="text-lg font-semibold text-slate-300 mb-4">Secured Artifacts</h2>
        {files.length === 0 ? (
          <p className="text-slate-500 text-center py-10 bg-slate-800/20 rounded-xl">No managed storage artifacts identified.</p>
        ) : (
          <div className="grid gap-3">
            {files.map(file => (
              <div key={file.id} className="flex items-center justify-between p-4 bg-slate-800 rounded-xl border border-slate-700 hover:border-slate-600 transition-colors">
                <div className="flex items-center gap-4">
                  <File className="text-slate-400" size={24} />
                  <div>
                    <p className="font-medium text-slate-200">{file.file_name}</p>
                    <p className="text-sm text-slate-500">{(file.size / 1024 / 1024).toFixed(2)} MB • {new Date(file.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
                <button 
                  onClick={() => handleDownload(file.id, file.file_name)}
                  className="bg-blue-600/20 text-blue-400 hover:bg-blue-600 hover:text-white p-2 rounded-lg transition-colors"
                >
                  <Download size={20} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}