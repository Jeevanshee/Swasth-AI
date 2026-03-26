import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { useUser } from '../../context/UserContext';
import {
    Upload, FileText, AlertCircle, X, Activity,
    ShieldAlert, FileBarChart, HeartPulse,
    Eye, Lightbulb, TrendingUp, Lock,
    Download, Trash2, CheckCircle, Image as ImageIcon, File,
    Search, Filter, Utensils, FileSearch,
    Sparkles, AlertOctagon, Zap
} from 'lucide-react';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, LineChart, Line
} from 'recharts';
import './ReportScanner.css';

/* ───────────── Static Data ───────────── */
const TABS = [
    { id: 'reports',  label: 'Reports',     icon: <FileText size={16} /> },
    { id: 'insights', label: 'AI Insights', icon: <Lightbulb size={16} /> },
    { id: 'vault',    label: 'Vault',       icon: <Lock size={16} /> },
];

const REPORT_TYPES = {
    pdf:     { label: 'Medical Report',  color: '#3b82f6', icon: <FileText size={18} /> },
    jpg:     { label: 'X-Ray / Scan',    color: '#8b5cf6', icon: <ImageIcon size={18} /> },
    jpeg:    { label: 'X-Ray / Scan',    color: '#8b5cf6', icon: <ImageIcon size={18} /> },
    png:     { label: 'Medical Image',   color: '#06b6d4', icon: <ImageIcon size={18} /> },
    default: { label: 'Clinical Report', color: '#22c55e', icon: <File size={18} /> },
};

const SCAN_STEPS = [
    'Reading file structure…',
    'Extracting medical data…',
    'Cross-referencing findings…',
    'Generating AI insights…',
];

const vaultDocs = [];

/* ───────────── Helpers ───────────── */
const getReportType = (filename) => {
    const ext = filename?.split('.').pop()?.toLowerCase() || '';
    return REPORT_TYPES[ext] || REPORT_TYPES.default;
};
const formatDate = () => new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

/* ─────────────────────────────────────────────────────────────────
   SUMMARY PARSER
   Converts the structured AI text output into clean sections
───────────────────────────────────────────────────────────────── */
const parseSummary = (raw) => {
    if (!raw) return null;

    // Strip any <think>...</think> or "Thinking Process:" blocks
    let cleaned = raw
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/Thinking Process:[\s\S]*?(?=FINDINGS:|OVERVIEW:|SUMMARY:|$)/i, '')
        .replace(/\*\*/g, '')   // remove bold markdown
        .replace(/\*/g, '')     // remove italic markdown
        .trim();

    const extract = (label, nextLabels) => {
        const pattern = new RegExp(
            `${label}[:\\s]*([\\s\\S]*?)(?=${nextLabels.join('|')}|$)`,
            'i'
        );
        const m = cleaned.match(pattern);
        return m ? m[1].trim() : '';
    };

    const ALL = ['FINDINGS', 'WHAT IT MEANS', 'RISK LEVEL', 'RECOMMENDATIONS', 'DISCLAIMER'];

    const findings       = extract('FINDINGS',       ALL.slice(1));
    const whatItMeans    = extract('WHAT IT MEANS',  ALL.slice(2));
    const riskLevel      = extract('RISK LEVEL',     ALL.slice(3));
    const recommendations= extract('RECOMMENDATIONS',ALL.slice(4));

    // If sections not found, return raw cleaned text
    if (!findings && !whatItMeans) {
        return { raw: cleaned };
    }

    // Parse bullet lines
    const bullets = (text) =>
        text.split('\n')
            .map(l => l.replace(/^[-•–*]\s*/, '').trim())
            .filter(l => l.length > 4);

    const riskWord = riskLevel.toLowerCase().includes('high')   ? 'high'
                   : riskLevel.toLowerCase().includes('moderate')? 'moderate'
                   : riskLevel.toLowerCase().includes('low')     ? 'low'
                   : 'moderate';

    return {
        findings:        bullets(findings),
        whatItMeans:     bullets(whatItMeans),
        riskLevel:       riskWord,
        riskText:        riskLevel.split('\n')[0].trim() || riskWord,
        recommendations: bullets(recommendations),
    };
};

/* ─────────────────────────────────────────────────────────────────
   PARSED SUMMARY DISPLAY COMPONENT
───────────────────────────────────────────────────────────────── */
const SummaryDisplay = ({ summary }) => {
    if (!summary) return null;

    const parsed = parseSummary(summary);
    if (!parsed) return <p className="ap-raw-text">{summary}</p>;

    // Fallback — raw text if parsing didn't extract sections
    if (parsed.raw) {
        return <p className="ap-raw-text">{parsed.raw}</p>;
    }

    const riskColor = {
        high:     { bg: 'rgba(239,68,68,.12)',  border: 'rgba(239,68,68,.3)',  text: '#ef4444', label: '⚠️ High Risk'     },
        moderate: { bg: 'rgba(245,158,11,.12)', border: 'rgba(245,158,11,.3)', text: '#f59e0b', label: '⚡ Moderate Risk' },
        low:      { bg: 'rgba(34,197,94,.12)',  border: 'rgba(34,197,94,.3)',  text: '#22c55e', label: '✅ Low Risk'       },
    }[parsed.riskLevel] || { bg: 'rgba(245,158,11,.12)', border: 'rgba(245,158,11,.3)', text: '#f59e0b', label: '⚡ Moderate' };

    return (
        <div className="parsed-summary">

            {/* Risk Level Badge */}
            {parsed.riskText && (
                <div className="ps-risk-badge" style={{ background: riskColor.bg, border: `1px solid ${riskColor.border}`, color: riskColor.text }}>
                    <span className="ps-risk-label">{riskColor.label}</span>
                    <span className="ps-risk-text">{parsed.riskText}</span>
                </div>
            )}

            {/* Findings */}
            {parsed.findings?.length > 0 && (
                <div className="ps-section">
                    <div className="ps-section-head">
                        <div className="ps-section-icon" style={{ background: 'rgba(239,68,68,.1)', color: '#ef4444' }}>🔍</div>
                        <h5>Abnormal Findings</h5>
                    </div>
                    <div className="ps-bullets">
                        {parsed.findings.map((f, i) => (
                            <div key={i} className="ps-bullet ps-bullet-red">
                                <span className="ps-dot" />
                                <span>{f}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* What It Means */}
            {parsed.whatItMeans?.length > 0 && (
                <div className="ps-section">
                    <div className="ps-section-head">
                        <div className="ps-section-icon" style={{ background: 'rgba(59,130,246,.1)', color: '#3b82f6' }}>💡</div>
                        <h5>What It Means</h5>
                    </div>
                    <div className="ps-bullets">
                        {parsed.whatItMeans.map((m, i) => (
                            <div key={i} className="ps-bullet ps-bullet-blue">
                                <span className="ps-dot" />
                                <span>{m}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Recommendations */}
            {parsed.recommendations?.length > 0 && (
                <div className="ps-section">
                    <div className="ps-section-head">
                        <div className="ps-section-icon" style={{ background: 'rgba(34,197,94,.1)', color: '#22c55e' }}>✅</div>
                        <h5>Recommendations</h5>
                    </div>
                    <div className="ps-bullets">
                        {parsed.recommendations.map((r, i) => (
                            <div key={i} className="ps-bullet ps-bullet-green">
                                <span className="ps-step">{i + 1}</span>
                                <span>{r}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="ps-disclaimer">
                <AlertCircle size={12} />
                Always consult a qualified physician for official diagnosis and treatment.
            </div>
        </div>
    );
};

/* ───────────── Trend Data ───────────── */
const TREND_RANGES = {
    'last': [{ label: 'Jan', hemoglobin: 14.5, vitaminD: 18, cholesterol: 215, bloodSugar: 94 }],
    '3m': [
        { label: 'Nov', hemoglobin: 13.8, vitaminD: 20, cholesterol: 208, bloodSugar: 90 },
        { label: 'Dec', hemoglobin: 14.1, vitaminD: 17, cholesterol: 212, bloodSugar: 92 },
        { label: 'Jan', hemoglobin: 14.5, vitaminD: 18, cholesterol: 215, bloodSugar: 94 },
    ],
    '6m': [
        { label: 'Aug', hemoglobin: 13.0, vitaminD: 28, cholesterol: 195, bloodSugar: 86 },
        { label: 'Sep', hemoglobin: 13.5, vitaminD: 24, cholesterol: 200, bloodSugar: 88 },
        { label: 'Oct', hemoglobin: 13.2, vitaminD: 22, cholesterol: 202, bloodSugar: 89 },
        { label: 'Nov', hemoglobin: 13.8, vitaminD: 20, cholesterol: 208, bloodSugar: 90 },
        { label: 'Dec', hemoglobin: 14.1, vitaminD: 17, cholesterol: 212, bloodSugar: 92 },
        { label: 'Jan', hemoglobin: 14.5, vitaminD: 18, cholesterol: 215, bloodSugar: 94 },
    ],
    '1y': [
        { label: 'Feb', hemoglobin: 12.8, vitaminD: 32, cholesterol: 188, bloodSugar: 83 },
        { label: 'Apr', hemoglobin: 13.2, vitaminD: 29, cholesterol: 192, bloodSugar: 85 },
        { label: 'Jun', hemoglobin: 13.1, vitaminD: 25, cholesterol: 196, bloodSugar: 87 },
        { label: 'Aug', hemoglobin: 13.0, vitaminD: 28, cholesterol: 195, bloodSugar: 86 },
        { label: 'Oct', hemoglobin: 13.2, vitaminD: 22, cholesterol: 202, bloodSugar: 89 },
        { label: 'Dec', hemoglobin: 14.1, vitaminD: 17, cholesterol: 212, bloodSugar: 92 },
        { label: 'Jan', hemoglobin: 14.5, vitaminD: 18, cholesterol: 215, bloodSugar: 94 },
    ],
};

const TIME_FILTERS   = [
    { key: 'last', label: 'Last Report' },
    { key: '3m',   label: '3 Months'   },
    { key: '6m',   label: '6 Months'   },
    { key: '1y',   label: '1 Year'     },
];

const CHART_TOOLTIP_STYLE = {
    contentStyle: { background: 'rgba(10,15,30,0.96)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: '#fff', fontSize: '0.82rem' },
    labelStyle: { color: '#94a3b8', marginBottom: 4 },
    itemStyle:  { color: '#e2e8f0' },
    cursor:     { stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1 },
};

const CHART_AXIS = { stroke: 'rgba(148,163,184,0.5)', fontSize: 11, tickLine: false, axisLine: false };

const METRIC_STATS = [
    { key: 'hemoglobin',  label: 'Hemoglobin',  unit: 'g/dL',  ref: '13.5–17.5', color: '#3b82f6', current: 14.5, status: 'normal' },
    { key: 'vitaminD',    label: 'Vitamin D',   unit: 'ng/mL', ref: '30–100',    color: '#f59e0b', current: 18,   status: 'low'    },
    { key: 'cholesterol', label: 'Cholesterol', unit: 'mg/dL', ref: '<200',      color: '#ef4444', current: 215,  status: 'high'   },
    { key: 'bloodSugar',  label: 'Blood Sugar', unit: 'mg/dL', ref: '70–99',     color: '#22c55e', current: 94,   status: 'normal' },
];

/* ───────────── TrendsDashboard ───────────── */
const TrendsDashboard = () => {
    const [range, setRange] = useState('6m');
    const data = TREND_RANGES[range];

    const renderChart = (dataKey, color, name, unit) => (
        <ResponsiveContainer width="100%" height={180}>
            <LineChart data={data} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="label" {...CHART_AXIS} />
                <YAxis {...CHART_AXIS} />
                <Tooltip {...CHART_TOOLTIP_STYLE} formatter={(val) => [`${val} ${unit}`, name]} />
                <Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2.5}
                    dot={{ r: 4, fill: color, strokeWidth: 0 }}
                    activeDot={{ r: 6, fill: color, stroke: '#fff', strokeWidth: 2 }}
                    animationDuration={600} animationEasing="ease-out" />
            </LineChart>
        </ResponsiveContainer>
    );

    return (
        <div className="trends-dashboard">
            <div className="trends-header glass-panel">
                <div className="trends-header-left">
                    <div className="trends-header-icon"><TrendingUp size={24} /></div>
                    <div><h2>Health Analytics</h2><p>Track your lab values over time and spot patterns early.</p></div>
                </div>
                <div className="time-filters">
                    {TIME_FILTERS.map(f => (
                        <button key={f.key} className={`time-filter-btn ${range === f.key ? 'active' : ''}`} onClick={() => setRange(f.key)}>{f.label}</button>
                    ))}
                </div>
            </div>
            <div className="trends-stat-cards">
                {METRIC_STATS.map(m => (
                    <div key={m.key} className="tsc-card glass-panel">
                        <div className="tsc-label">{m.label}</div>
                        <div className="tsc-value" style={{ color: m.color }}>{m.current} <span className="tsc-unit">{m.unit}</span></div>
                        <div className="tsc-ref">Ref: {m.ref}</div>
                        <span className={`tsc-badge ${m.status}`}>{m.status === 'normal' ? '✓ Normal' : m.status === 'low' ? '↓ Low' : '↑ High'}</span>
                        <div className="tsc-bar-track"><div className="tsc-bar-fill" style={{ width: '60%', background: m.color }} /></div>
                    </div>
                ))}
            </div>
            <div className="charts-grid">
                {[
                    { key: 'hemoglobin',  color: '#3b82f6', label: 'Hemoglobin',  unit: 'g/dL',  icon: '🩸', ref: '13.5–17.5 g/dL' },
                    { key: 'vitaminD',    color: '#f59e0b', label: 'Vitamin D',   unit: 'ng/mL', icon: '☀️', ref: '30–100 ng/mL'   },
                    { key: 'cholesterol', color: '#ef4444', label: 'Cholesterol', unit: 'mg/dL', icon: '🫀', ref: '<200 mg/dL'      },
                    { key: 'bloodSugar',  color: '#22c55e', label: 'Blood Sugar', unit: 'mg/dL', icon: '🍬', ref: '70–99 mg/dL'    },
                ].map(c => (
                    <div key={c.key} className="chart-card glass-panel">
                        <div className="chart-card-header">
                            <div className="chart-card-title"><span className="chart-icon">{c.icon}</span><span>{c.label}</span></div>
                            <div className="chart-card-ref">Ref: {c.ref}</div>
                        </div>
                        <div className="chart-card-body">{renderChart(c.key, c.color, c.label, c.unit)}</div>
                        <div className="chart-card-footer">
                            <span className="legend-dot" style={{ background: c.color }} />
                            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{c.label} ({c.unit})</span>
                        </div>
                    </div>
                ))}
            </div>
            <div className="insights-disclaimer"><AlertCircle size={14} /><p>Data shown is based on uploaded reports. Values may vary across labs.</p></div>
        </div>
    );
};

/* ═══════════════════════════════════════════════════════════
   MAIN COMPONENT
═══════════════════════════════════════════════════════════ */
const ReportScanner = () => {
    const { user } = useUser();
    const [vaultDocs, setVaultDocs] = useState([]);
    const [activeTab, setActiveTab]     = useState('reports');
    const [isDragging, setIsDragging]   = useState(false);
    const [scanStep, setScanStep]       = useState(0);
    const [analyzing, setAnalyzing]     = useState(false);
    const [reports, setReports]         = useState([]);
    const [viewReport, setViewReport]   = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterType, setFilterType]   = useState('All');
    const [inputType, setInputType]     = useState('file');
    const [textInput, setTextInput]     = useState('');
    const [loadingMessage, setLoadingMessage] = useState('');
    const inputRef = useRef();

    /* ── Drag handlers ── */
    const handleDrag = (e) => {
        e.preventDefault(); e.stopPropagation();
        setIsDragging(e.type === 'dragenter' || e.type === 'dragover');
    };
    const handleDrop = (e) => {
        e.preventDefault(); e.stopPropagation();
        setIsDragging(false);
        const f = e.dataTransfer.files?.[0];
        if (f) handleFile(f);
    };
    const handleFileSelect = (e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]); };

    useEffect(() => {
        if (activeTab === 'vault' && user?.email && user.email !== 'Guest') {
            const fetchVault = async () => {
                try {
                    const res = await axios.get(`http://localhost:8000/api/reports?user_email=${user.email}`);
                    setVaultDocs(res.data.reports || []);
                } catch (err) {
                    console.error("Failed to fetch vault docs", err);
                }
            };
            fetchVault();
        }
    }, [activeTab, user]);

    /* ─────────────────────────────────────────────────────────
       NVIDIA SUMMARY  —  structured prompt for clean output
    ───────────────────────────────────────────────────────── */
    const summarizeReport = async (reportText, options = {}) => {
        const { markerContextBlock = '', deficiencies = [], warnings = [], markers = [] } = options;

        if (!reportText?.trim()) return 'No report text available for summarization.';

        // Build the structured system prompt
        const systemPrompt = `You are a professional medical report analyst. Your job is to read medical reports and produce clear, structured summaries that patients can understand.

STRICT RULES:
- Do NOT show your thinking process or reasoning
- Do NOT use markdown symbols like ** or *
- Do NOT include any preamble or introduction
- Output ONLY the structured summary in this exact format:

FINDINGS:
- List every abnormal or flagged value with actual numbers and reference ranges
- One finding per line starting with a dash

WHAT IT MEANS:
- Explain each finding in simple patient-friendly language
- Mention which organ or system is affected
- One explanation per line starting with a dash

RISK LEVEL: [Write only: Low / Moderate / High] — followed by one sentence explaining why

RECOMMENDATIONS:
- List 3 to 5 specific actionable steps the patient should take
- Mention which specialist to consult if needed
- One recommendation per line starting with a dash

DISCLAIMER: This is AI-generated analysis. Always consult a qualified physician for official diagnosis and treatment.`;

        const userMessage = markerContextBlock
            ? `${markerContextBlock}\nAnalyze this medical report thoroughly and provide a complete structured summary:\n\n${reportText}`
            : `Analyze this medical report thoroughly and provide a complete structured summary:\n\n${reportText}`;

        try {
            setLoadingMessage('Generating structured AI summary…');

            const response = await fetch('http://localhost:8000/api/reports/summarize-text', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    text: String(reportText),
                    system_prompt: systemPrompt,
                    user_message: userMessage,
                    marker_context_block: markerContextBlock,
                    deficiencies,
                    warnings,
                    markers,
                    // NVIDIA model parameters for clean output
                    temperature: 0.2,
                    max_tokens: 1500,
                    enable_thinking: false,
                }),
            });

            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.detail || `Summary failed (${response.status})`);

            const raw = payload.summary || 'Analysis complete.';

            // Strip any thinking tags that leaked through
            return raw
                .replace(/<think>[\s\S]*?<\/think>/gi, '')
                .replace(/Thinking Process:[\s\S]*?(?=FINDINGS:|$)/i, '')
                .trim();

        } catch (error) {
            console.error('NVIDIA summary error:', error);
            return 'Model timeout or error — please try again.';
        } finally {
            setLoadingMessage('');
        }
    };

    /* ── Text paste submit ── */
    const handleTextSubmit = async (e) => {
        if (e) e.stopPropagation();
        if (!textInput.trim()) return;
        setAnalyzing(true);
        setLoadingMessage('Analyzing pasted report…');

        const summary = await summarizeReport(textInput);

        const lowerText = textInput.toLowerCase();
        let extDeficiencies = [];
        if (lowerText.includes('vitamin d') && lowerText.includes('low'))      extDeficiencies.push('Low Vitamin D');
        if (lowerText.includes('iron')      && lowerText.includes('low'))      extDeficiencies.push('Iron Deficiency');
        if (lowerText.includes('b12')       && lowerText.includes('low'))      extDeficiencies.push('Low B12');
        if (lowerText.includes('hemoglobin')&& lowerText.includes('low'))      extDeficiencies.push('Low Hemoglobin');

        const newReport = {
            id: Date.now(),
            name: 'Pasted Medical Text',
            date: formatDate(),
            type: 'Text Document',
            typeColor: '#34d399',
            size: '-',
            status: 'Analyzed',
            summary,
            metrics: [],
            deficiencies: extDeficiencies,
            suggestions: [],
            warnings: [],
            healthScore: 85,
        };

        setReports(prev => [newReport, ...prev]);
        setTextInput('');
        setInputType('file');
        setAnalyzing(false);
    };

    /* ── File upload flow ── */
    const handleFile = async (file) => {
        if (!file.name.toLowerCase().endsWith('.pdf')) {
            alert('Only PDF files are supported. Please upload a .pdf file.');
            return;
        }

        setAnalyzing(true);
        setScanStep(0);

        let step = 0;
        const interval = setInterval(() => {
            step += 1;
            if (step < SCAN_STEPS.length) setScanStep(step);
            else clearInterval(interval);
        }, 900);

        try {
            const formData = new FormData();
            formData.append('file', file);
            if (user?.email && user.email !== 'Guest') {
                formData.append('user_email', user.email);
            }

            const response = await fetch('http://localhost:8000/analyze-report', {
                method: 'POST',
                body: formData,
            });

            clearInterval(interval);

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.detail || `Backend error: ${response.status}`);
            }

            const data = await response.json();

            let finalSummary = data.summary || 'Analysis complete.';

            if (data.extracted_text) {
                const markersContext = Array.isArray(data.markers) && data.markers.length
                    ? data.markers.map(m => `- ${m.name}: ${m.value}`).join('\n')
                    : '';
                const markerContextBlock = markersContext
                    ? `Validated lab values from this report (use these exact numbers):\n${markersContext}\n\n`
                    : '';

                const aiSummary = await summarizeReport(String(data.extracted_text), {
                    markerContextBlock,
                    deficiencies: Array.isArray(data.deficiencies) ? data.deficiencies : [],
                    warnings:     Array.isArray(data.warnings)     ? data.warnings     : [],
                    markers:      Array.isArray(data.markers)      ? data.markers      : [],
                });

                if (aiSummary && aiSummary !== 'Model timeout or error — please try again.') {
                    finalSummary = aiSummary;
                }
            }

            setScanStep(0);
            const type = getReportType(file.name);
            const newReport = {
                id: Date.now(),
                name: file.name,
                date: formatDate(),
                type: type.label,
                typeColor: type.color,
                size: (file.size / 1024 / 1024).toFixed(2) + ' MB',
                status: 'Analyzed',
                summary: finalSummary,
                metrics:      data.markers      || [],
                deficiencies: data.deficiencies || [],
                suggestions:  data.suggestions  || [],
                warnings:     data.warnings     || [],
                healthScore:  data.health_score || 85,
            };

            setReports(prev => [newReport, ...prev]);
            if (inputRef.current) inputRef.current.value = '';

        } catch (err) {
            console.error('Report analysis error:', err);
            clearInterval(interval);
            alert(`Error: ${err.message}\n\nMake sure the Python backend is running:\ncd backend && uvicorn main:app --reload`);
        } finally {
            setAnalyzing(false);
        }
    };

    const deleteReport = (id) => {
        setReports(prev => prev.filter(r => r.id !== id));
        if (viewReport?.id === id) setViewReport(null);
    };

    /* ══════════════════════════════════════════════
       RENDER
    ═════════════════════════════════════════════ */
    return (
        <div className="hr-container fade-in">

            {/* ── Page Header ── */}
            <div className="hr-header">
                <div className="hr-header-text">
                    <h1>Health Records &amp; Reports</h1>
                    <p>Upload your medical reports and get instant AI-powered summaries.</p>
                </div>
                <div className="hr-actions">
                    <button className="hr-btn hr-btn-upload" onClick={() => { setActiveTab('reports'); setTimeout(() => inputRef.current?.click(), 100); }}>
                        <Upload size={16} /> Upload Report
                    </button>
                </div>
            </div>

            {/* ── Tabs ── */}
            <div className="hr-tabs">
                {TABS.map(tab => (
                    <button key={tab.id} className={`hr-tab ${activeTab === tab.id ? 'active' : ''}`} onClick={() => setActiveTab(tab.id)}>
                        {tab.icon} {tab.label}
                    </button>
                ))}
            </div>

            <div className="hr-tab-content fade-in" key={activeTab}>

                {/* ══ REPORTS TAB ══ */}
                {activeTab === 'reports' && (
                    <div className="reports-tab">

                        {/* Upload Zone */}
                        <div
                            className={`upload-zone ${isDragging ? 'drag-active' : ''} ${analyzing ? 'is-scanning' : ''}`}
                            onDragEnter={handleDrag} onDragLeave={handleDrag} onDragOver={handleDrag} onDrop={handleDrop}
                            onClick={() => !analyzing && inputType === 'file' && inputRef.current?.click()}
                        >
                            <input type="file" ref={inputRef} hidden accept=".pdf,.jpg,.jpeg,.png" onChange={handleFileSelect} />

                            {analyzing ? (
                                <div className="scan-state">
                                    <div className="scan-orbit">
                                        <div className="scan-ring ring-1" />
                                        <div className="scan-ring ring-2" />
                                        <div className="scan-ring ring-3" />
                                        <Activity size={32} className="scan-icon" />
                                    </div>
                                    <h3 className="scan-title">{loadingMessage || 'Analyzing report with AI…'}</h3>
                                    <p className="scan-step">{SCAN_STEPS[scanStep]}</p>
                                    <div className="scan-bar-wrap"><div className="scan-bar" style={{ animationDuration: '2.6s' }} /></div>
                                </div>
                            ) : (
                                <div className="upload-prompt" style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                    {/* Toggle */}
                                    <div className="input-type-toggle" onClick={e => e.stopPropagation()}>
                                        <button className={`toggle-btn ${inputType === 'file' ? 'active' : ''}`} onClick={e => { e.stopPropagation(); setInputType('file'); }}>
                                            <Upload size={15} /> Upload File
                                        </button>
                                        <button className={`toggle-btn ${inputType === 'text' ? 'active' : ''}`} onClick={e => { e.stopPropagation(); setInputType('text'); }}>
                                            <FileText size={15} /> Paste Text
                                        </button>
                                    </div>

                                    {inputType === 'file' ? (
                                        <>
                                            <div className="upload-circle"><Upload size={36} /></div>
                                            <h3>Drag & drop your medical report<br />or click to upload</h3>
                                            <p className="upload-hint">Supports PDF, JPG, PNG · Up to 20 MB</p>
                                            <div className="upload-badges">
                                                <span className="file-badge">📄 PDF</span>
                                                <span className="file-badge">🖼 Images</span>
                                                <span className="file-badge">🩺 Lab Reports</span>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="text-paste-area" onClick={e => e.stopPropagation()}>
                                            <textarea
                                                value={textInput}
                                                onChange={e => setTextInput(e.target.value)}
                                                placeholder="Paste your medical report text here…&#10;&#10;e.g. Blood test results, thyroid report, lipid panel…"
                                                className="paste-textarea"
                                            />
                                            <button className="hr-btn hr-btn-upload paste-submit-btn"
                                                onClick={handleTextSubmit}
                                                disabled={!textInput.trim() || analyzing}>
                                                <Zap size={15} /> Analyze Report
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Report Cards */}
                        {reports.length > 0 && (
                            <div className="report-cards-section">
                                <h3 className="rcs-title">Uploaded Reports <span className="rcs-count">{reports.length}</span></h3>
                                <div className="report-cards-list">
                                    {reports.map(rpt => (
                                        <div key={rpt.id} className={`report-card glass-panel ${viewReport?.id === rpt.id ? 'selected' : ''}`}>
                                            <div className="rc-left">
                                                <div className="rc-type-icon" style={{ background: rpt.typeColor + '22', color: rpt.typeColor }}>
                                                    <FileText size={20} />
                                                </div>
                                                <div className="rc-info">
                                                    <h4 className="rc-name">{rpt.name}</h4>
                                                    <div className="rc-meta">
                                                        <span className="rc-type-badge" style={{ background: rpt.typeColor + '22', color: rpt.typeColor }}>{rpt.type}</span>
                                                        <span className="rc-date">📅 {rpt.date}</span>
                                                        <span className="rc-size">💾 {rpt.size}</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="rc-right">
                                                <span className="rc-status-badge"><CheckCircle size={13} /> {rpt.status}</span>
                                                <div className="rc-actions">
                                                    <button className="rc-btn rc-btn-view" onClick={() => setViewReport(viewReport?.id === rpt.id ? null : rpt)}>
                                                        <Eye size={15} /> {viewReport?.id === rpt.id ? 'Hide' : 'View Analysis'}
                                                    </button>
                                                    <button className="rc-btn rc-btn-delete" onClick={() => deleteReport(rpt.id)}><Trash2 size={15} /></button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* ── Analysis Panel ── */}
                                {viewReport && (
                                    <div className="analysis-panel glass-panel-pro fade-in">
                                        <div className="ap-header">
                                            <div className="ap-title">
                                                <Sparkles size={18} color="var(--accent-primary)" />
                                                <h3>AI Analysis — {viewReport.name}</h3>
                                            </div>
                                            <button className="icon-close-btn" onClick={() => setViewReport(null)}><X size={18} /></button>
                                        </div>

                                        <div className="ap-body">

                                            {/* ── STRUCTURED SUMMARY ── */}
                                            <div className="ap-card ap-summary stagger-1">
                                                <h4><Sparkles size={16} style={{ color: 'var(--accent-primary)' }} /> AI Report Summary</h4>
                                                <SummaryDisplay summary={viewReport.summary} />
                                            </div>

                                            {/* ── KEY MARKERS ── */}
                                            {viewReport.metrics?.length > 0 && (
                                                <div className="ap-card ap-metrics stagger-2">
                                                    <h4><Activity size={16} style={{ color: '#22c55e' }} /> Key Markers Extracted</h4>
                                                    <div className="metrics-grid">
                                                        {viewReport.metrics.map((m, i) => (
                                                            <div key={i} className={`metric-box ${m.status?.toLowerCase() || 'normal'}`}>
                                                                <span className="metric-label">{m.name}</span>
                                                                <span className="metric-val">{m.value}</span>
                                                                <span className="status-badge-inline">{m.status?.toUpperCase() || 'NORMAL'}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Chart removed per user request */}

                                            {/* ── DEFICIENCIES ── */}
                                            {viewReport.deficiencies?.length > 0 && (
                                                <div className="ap-card ap-risk stagger-4">
                                                    <h4><AlertOctagon size={16} style={{ color: '#ef4444' }} /> Health Risk Indicators</h4>
                                                    <div className="risk-list">
                                                        {viewReport.deficiencies.map((d, i) => (
                                                            <div key={i} className="risk-item-new">
                                                                <div className="ri-badge">⚠️</div>
                                                                <div>
                                                                    <div className="ri-title">{d}</div>
                                                                    <div className="ri-sub">Flagged as abnormal — consult your physician.</div>
                                                                </div>
                                                                <span className="ri-flag">Flagged</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <div className="disclaimer">
                                            <AlertCircle size={14} />
                                            <p>AI-generated summary. Consult a qualified physician for official diagnosis.</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {reports.length === 0 && !analyzing && (
                            <div className="empty-reports">
                                <FileText size={40} style={{ color: 'var(--text-muted)', opacity: 0.4 }} />
                                <p>No reports uploaded yet. Upload or paste a medical report above to get started.</p>
                            </div>
                        )}
                    </div>
                )}

                {/* ══ INSIGHTS TAB ══ */}
                {activeTab === 'insights' && (
                    <div className="insights-dashboard">
                        {reports.length === 0 ? (
                            <div className="empty-state">
                                <Lightbulb size={48} style={{ opacity: 0.4 }} />
                                <h3>No Insights Available</h3>
                                <p>Upload a medical report to generate AI-driven health insights.</p>
                                <button className="hr-btn hr-btn-upload" style={{ marginTop: '1rem' }} onClick={() => setActiveTab('reports')}>Go to Upload</button>
                            </div>
                        ) : (
                            <>
                                <div className="insights-banner glass-panel">
                                    <div className="insights-banner-left">
                                        <div className="insights-banner-icon"><Lightbulb size={26} /></div>
                                        <div><h2>AI Report Insights</h2><p>Analysis for {reports[0].name}</p></div>
                                    </div>
                                    <span className="insights-updated-tag">Analyzed: {reports[0].date}</span>
                                </div>

                                {/* Health Score */}
                                <div className="ins-section glass-panel">
                                    <div className="ins-section-header">
                                        <div className="ins-section-icon" style={{ background: 'rgba(59,130,246,0.15)', color: '#3b82f6' }}><HeartPulse size={20} /></div>
                                        <h3>Overall Health Score</h3>
                                    </div>
                                    <div className="health-score-wrap">
                                        <div className="health-score-num" style={{ color: (reports[0].healthScore || 85) >= 70 ? '#22c55e' : '#f59e0b' }}>
                                            {reports[0].healthScore || 85}<span>/100</span>
                                        </div>
                                        <div className="health-score-bar-track">
                                            <div className="health-score-bar-fill" style={{ width: `${reports[0].healthScore || 85}%`, background: (reports[0].healthScore || 85) >= 70 ? '#22c55e' : '#f59e0b' }} />
                                        </div>
                                        <p className="health-score-label">{(reports[0].healthScore || 85) >= 70 ? '✅ Good' : '⚠️ Needs Attention'}</p>
                                    </div>
                                    {/* Show structured summary in insights too */}
                                    <div style={{ marginTop: '1rem' }}>
                                        <SummaryDisplay summary={reports[0].summary} />
                                    </div>
                                </div>

                                {reports[0].metrics?.length > 0 && (
                                    <div className="ins-section glass-panel">
                                        <div className="ins-section-header">
                                            <div className="ins-section-icon" style={{ background: 'rgba(99,102,241,0.15)', color: '#6366f1' }}><FileBarChart size={20} /></div>
                                            <h3>Extracted Lab Markers</h3>
                                        </div>
                                        <div className="findings-grid">
                                            {reports[0].metrics.map((f, i) => (
                                                <div key={i} className={`finding-card ${f.status?.toLowerCase() || 'normal'}`}>
                                                    <div className="finding-top">
                                                        <span className="finding-name">{f.name}</span>
                                                        <span className={`finding-badge ${f.status?.toLowerCase() || 'normal'}`}>{f.status?.toUpperCase() || 'NORMAL'}</span>
                                                    </div>
                                                    <div className="finding-value">{f.value}</div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {reports[0].deficiencies?.length > 0 && (
                                    <div className="ins-section glass-panel">
                                        <div className="ins-section-header">
                                            <div className="ins-section-icon" style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444' }}><AlertCircle size={20} /></div>
                                            <h3>Detected Deficiencies</h3>
                                        </div>
                                        <div className="pill-list">
                                            {reports[0].deficiencies.map((d, i) => (<span key={i} className="pill pill-red">❗ {d}</span>))}
                                        </div>
                                    </div>
                                )}

                                {reports[0].warnings?.length > 0 && (
                                    <div className="ins-section glass-panel">
                                        <div className="ins-section-header">
                                            <div className="ins-section-icon" style={{ background: 'rgba(245,158,11,0.15)', color: '#f59e0b' }}><ShieldAlert size={20} /></div>
                                            <h3>Health Warnings</h3>
                                        </div>
                                        <div className="pill-list">
                                            {reports[0].warnings.map((w, i) => (<span key={i} className="pill pill-yellow">⚠️ {w}</span>))}
                                        </div>
                                    </div>
                                )}

                                {reports[0].suggestions?.length > 0 && (
                                    <div className="ins-section glass-panel">
                                        <div className="ins-section-header">
                                            <div className="ins-section-icon" style={{ background: 'rgba(34,197,94,0.15)', color: '#22c55e' }}><Utensils size={20} /></div>
                                            <h3>Dietary Suggestions</h3>
                                        </div>
                                        <ul className="suggestions-list">
                                            {reports[0].suggestions.map((s, i) => (
                                                <li key={i}><CheckCircle size={15} style={{ color: '#22c55e', flexShrink: 0 }} /> {s}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                <div className="insights-disclaimer">
                                    <AlertCircle size={14} />
                                    <p>⚕️ This analysis is AI-generated and not a substitute for professional medical advice.</p>
                                </div>
                            </>
                        )}
                    </div>
                )}

                {/* ══ VAULT TAB ══ */}
                {activeTab === 'vault' && (
                    <div className="hr-tab-panel vault-panel">
                        <div className="vault-controls glass-panel">
                            <div className="search-box">
                                <Search size={18} className="search-icon" />
                                <input type="text" placeholder="Search documents..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
                            </div>
                            <div className="filter-dropdown">
                                <Filter size={18} className="filter-icon" />
                                <select value={filterType} onChange={e => setFilterType(e.target.value)}>
                                    <option value="All">All Types</option>
                                    <option value="PDF">PDF Reports</option>
                                    <option value="Image">Medical Images</option>
                                </select>
                            </div>
                        </div>
                        {vaultDocs.length === 0 ? (
                            <div className="empty-vault">
                                <FileSearch size={48} />
                                <p>No documents in vault yet.</p>
                            </div>
                        ) : (
                            <div className="report-cards-list" style={{ marginTop: '1.5rem' }}>
                                {vaultDocs.map(doc => (
                                    <div key={doc.id} className="report-card glass-panel" style={{ cursor: 'default' }}>
                                        <div className="rc-left">
                                            <div className="rc-type-icon" style={{ background: '#3b82f622', color: '#3b82f6' }}>
                                                <FileText size={20} />
                                            </div>
                                            <div className="rc-info">
                                                <h4 className="rc-name">{doc.filename}</h4>
                                                <div className="rc-meta">
                                                    <span className="rc-type-badge" style={{ background: '#3b82f622', color: '#3b82f6' }}>{doc.category || 'Clinical Report'}</span>
                                                    <span className="rc-date">📅 {new Date(doc.upload_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="rc-right">
                                            <div style={{ color: doc.health_score >= 70 ? '#22c55e' : '#f59e0b', fontWeight: 600, marginRight: '1rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                <Activity size={15}/> HP: {doc.health_score}/100
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

            </div>
        </div>
    );
};

export default ReportScanner;
