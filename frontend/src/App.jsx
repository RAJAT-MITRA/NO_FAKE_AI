import React, { useState } from 'react';
import { ShieldCheck, ShieldAlert, Activity, Search, Link as LinkIcon, FileText, Loader2, BrainCircuit, Globe, BarChart3 } from 'lucide-react';
import './App.css'; // Importing your custom stylesheet

const Navbar = () => (
  <nav className="navbar">
    <div className="nav-brand">
      <div className="nav-icon-box">
        <BrainCircuit size={24} color="white" />
      </div>
      <span>NoFake AI</span>
    </div>
    <div className="nav-links">
      <a href="#" className="nav-link">Home</a>
      <a href="#" className="nav-link" style={{ color: 'var(--accent-primary)' }}>Detector</a>
      <a href="#" className="nav-link">API Docs</a>
      <a href="#" className="nav-link">About</a>
    </div>
    <button className="nav-btn">Contact Sales</button>
  </nav>
);

const StatsSection = () => (
  <div className="stats-grid">
    <div className="stat-card">
      <div className="stat-icon"><Activity size={20} color="var(--color-real)" /></div>
      <div>
        <div className="stat-label">Accuracy Rate</div>
        <div className="stat-value">98.4%</div>
      </div>
    </div>
    <div className="stat-card">
      <div className="stat-icon"><BarChart3 size={20} color="var(--accent-primary)" /></div>
      <div>
        <div className="stat-label">Articles Analyzed</div>
        <div className="stat-value">1.2M+</div>
      </div>
    </div>
    <div className="stat-card">
      <div className="stat-icon"><Globe size={20} color="var(--accent-purple)" /></div>
      <div>
        <div className="stat-label">Live Sources</div>
        <div className="stat-value">Real-time</div>
      </div>
    </div>
  </div>
);

export default function App() {
  const [inputType, setInputType] = useState('url'); // 'url' or 'text'
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleAnalyze = async () => {
    if (!inputValue) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      // Determines payload based on whether user is sending a URL or raw text
      const payload = inputType === 'url' ? { url: inputValue } : { text: inputValue }; 
      
      const response = await fetch('http://localhost:8000/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      const data = await response.json();
      if (data.error) setError(data.error);
      else setResult(data);
    } catch (err) {
      setError("Failed to connect to the backend server. Make sure Uvicorn is running on port 8000!");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navbar />

      <main>
        {/* Hero Section */}
        <header className="hero-container">
          <div className="hero-badge">
            <span style={{ display: 'inline-block', width: '8px', height: '8px', backgroundColor: 'var(--accent-primary)', borderRadius: '50%' }}></span>
            Live Web Grounding Active
          </div>
          <h1 className="hero-title">
            Detect Fake News with <br/>
            <span className="hero-title-gradient">AI Precision</span>
          </h1>
          <p className="hero-subtitle">
            Enter a news link or paste an article. Our advanced neural network cross-references live data to identify misinformation, bias, and sensationalism in milliseconds.
          </p>
        </header>

        {/* Detector Interface */}
        <div className="detector-wrapper">
          <div className="detector-card">
            
            <div className="input-tabs">
              <button 
                className={`tab-btn ${inputType === 'url' ? 'active' : ''}`}
                onClick={() => setInputType('url')}
              >
                <LinkIcon size={16} /> URL Link
              </button>
              <button 
                className={`tab-btn ${inputType === 'text' ? 'active' : ''}`}
                onClick={() => setInputType('text')}
              >
                <FileText size={16} /> Raw Text
              </button>
            </div>

            {inputType === 'url' ? (
              <input 
                type="url" 
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="https://www.news-site.com/article..."
                className="detector-input"
              />
            ) : (
              <textarea 
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Paste the raw article text here..."
                className="detector-textarea"
              />
            )}

            <button 
              className="btn-primary" 
              onClick={handleAnalyze}
              disabled={loading || !inputValue}
            >
              {loading ? (
                <><Loader2 size={20} className="spin-anim" /> Analyzing Data...</>
              ) : (
                <><Search size={20} /> Run Analysis</>
              )}
            </button>
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <div className="error-banner">
            <ShieldAlert size={24} />
            <div>
              <strong>Analysis Error:</strong> {error}
            </div>
          </div>
        )}

        {/* Result Display */}
        {result && (
          <div className="result-wrapper">
            <div className={`result-card ${result.prediction === 'REAL' ? 'result-real' : 'result-fake'}`}>
              
              <div className="result-header">
                <div className="result-prediction-block">
                  <div className="result-icon">
                    {result.prediction === 'REAL' ? <ShieldCheck size={36} /> : <ShieldAlert size={36} />}
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', fontWeight: '600' }}>AI Prediction</div>
                    <div className={`result-title ${result.prediction === 'REAL' ? 'text-real' : 'text-fake'}`}>
                      {result.prediction === 'REAL' ? 'Authentic' : 'Fabricated'}
                    </div>
                  </div>
                </div>

                <div className="confidence-box">
                  <div className="confidence-label">Confidence Score</div>
                  <div className="confidence-score">
                    {result.confidence}<span style={{ color: 'var(--text-muted)', fontSize: '1rem', marginLeft: '4px' }}>%</span>
                  </div>
                </div>
              </div>

              <div className="reasoning-box">
                <div className="reasoning-title">
                  <BrainCircuit size={18} /> Reasoning Engine Output
                </div>
                <div className="reasoning-text">
                  {result.reasoning}
                </div>
              </div>

            </div>
          </div>
        )}

        <StatsSection />
      </main>

      <footer className="footer">
        <p>© 2026 NoFake AI Detection. Powered by Gemini 2.5 Flash.</p>
      </footer>
    </>
  );
}