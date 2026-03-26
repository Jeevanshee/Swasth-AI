import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Activity, Heart, Ruler, Scale, Calendar, AlertCircle, FileText,
    MessageSquare, ChevronRight, Zap, ArrowRight, Brain, User, CheckCircle, Apple
} from 'lucide-react';
import { useUser } from '../../context/UserContext';
import './Dashboard.css';

// Helpers
function getGreeting() {
    const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
    const h = now.getHours();
    if (h < 12) return 'Good Morning';
    if (h < 17) return 'Good Afternoon';
    return 'Good Evening';
}

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function fmtDate(dateStr) {
    if (!dateStr) return { day: '', month: '' };
    const d = new Date(dateStr + 'T00:00:00');
    return { day: d.getDate(), month: MONTHS[d.getMonth()] };
}

// Subcomponents
function VitalCard({ title, value, unit, status, color, icon }) {
    return (
        <div className="vital-card glass-panel hover-lift">
            <div className="vital-header">
                <span className="vital-icon" style={{ color: color }}>{icon}</span>
                <span className="vital-status" style={{ color: color, backgroundColor: `${color}15` }}>{status}</span>
            </div>
            <div className="vital-body">
                <div className="vital-value">{value}<span className="vital-unit">{unit}</span></div>
                <div className="vital-title">{title}</div>
            </div>
        </div>
    );
}

function ActionCard({ title, desc, icon, to, navigate, color }) {
    return (
        <button className="action-card hover-lift" onClick={() => navigate(to)}>
            <div className="action-icon" style={{ color: color, backgroundColor: `${color}15` }}>{icon}</div>
            <div className="action-text">
                <h4>{title}</h4>
                <p>{desc}</p>
            </div>
            <ChevronRight size={18} className="action-arrow" />
        </button>
    );
}

const Dashboard = () => {
    const { user, appointments, healthMetrics, updateHealthMetrics, medications, addMedication, deleteMedication } = useUser();
    const navigate = useNavigate();

    // Upcoming appts
    const nowIST = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
    const today = `${nowIST.getFullYear()}-${String(nowIST.getMonth() + 1).padStart(2, '0')}-${String(nowIST.getDate()).padStart(2, '0')}`;
    const upcomingAppts = [...appointments].filter(a => a.date >= today).sort((a,b) => new Date(a.date) - new Date(b.date));
    const nextAppt = upcomingAppts.length > 0 ? upcomingAppts[0] : null;

    // Body Metrics Actions
    const handleUpdateWeight = () => {
        const w = prompt('Enter your weight (kg):');
        if (w && !isNaN(w) && w > 0) updateHealthMetrics({ weight: Number(w) });
    };
    const handleUpdateHeight = () => {
        const h = prompt('Enter your height (cm):');
        if (h && !isNaN(h) && h > 0) updateHealthMetrics({ height: Number(h) });
    };

    // BMI Calculation
    const weight = healthMetrics.weight || null;
    const height = healthMetrics.height || null;
    let bmi = null;
    let bmiLabel = '—';
    let bmiColor = '#64748b'; // Gray
    if (weight && height) {
        const hM = height / 100;
        bmi = (weight / (hM * hM)).toFixed(1);
        if (bmi < 18.5) { bmiLabel = 'Underweight'; bmiColor = '#38bdf8'; }
        else if (bmi < 25) { bmiLabel = 'Normal'; bmiColor = '#10b981'; } // Green
        else if (bmi < 30) { bmiLabel = 'Overweight'; bmiColor = '#f59e0b'; } // Yellow
        else { bmiLabel = 'Obese'; bmiColor = '#ef4444'; } // Red
    }

    // Mock Medical Records
    const recentRecords = [
        { title: 'Blood Work (CBC)', date: '10 May 2026', status: 'Normal', color: '#10b981' },
        { title: 'Lipid Panel', date: '02 Mar 2026', status: 'Attention Required', color: '#f59e0b', aiSummary: true }
    ];

    // Dynamic AI Insights - Simple, informative bits
    const aiInsights = [
        `Your BMI (${bmi || 'Not set'}) falls into the ${bmiLabel.toLowerCase()} category.`,
        "Vitals have not been updated in 2 weeks. Please refresh them.",
        nextAppt ? `Reminder: You have a scheduled clinical consultation with ${nextAppt.doctor}.` : "Consider booking a general checkup to maintain a healthy baseline."
    ];

    return (
        <div className="dashboard-container fade-in">
            
            <div className="dashboard-grid">
                
                {/* ── LEFT COLUMN (70%) ── */}
                <div className="left-column">
                    
                    {/* Hero Section */}
                    <section className="hero-card glass-panel hover-lift">
                        <div className="hero-left">
                            <div className="hero-title">Your Health Overview</div>
                            <h1 className="hero-greeting">{getGreeting()}, {user?.name?.split(' ')[0]}</h1>
                        </div>
                        <div className="hero-right">
                            <ul className="hero-insights">
                                <li>BMI is currently {bmiLabel.toLowerCase()}.</li>
                                <li>No recent clinical checkup found.</li>
                                <li>Vitals rest at normal baselines.</li>
                            </ul>
                        </div>
                    </section>

                    {/* Medication Reminders (Replaced Vitals) */}
                    <section className="dashboard-section">
                        <div className="section-header">
                            <h2>Medication Reminders</h2>
                            <button className="text-btn" onClick={() => {
                                const name = prompt('Enter medication name:');
                                if (!name) return;
                                const time = prompt('Enter time to take (e.g., 08:00 AM or 08:00 PM):');
                                if (!time) return;
                                addMedication(name, time);
                            }}>+ Add Medication</button>
                        </div>
                        <div className="vitals-grid">
                            {medications.length === 0 ? (
                                <div className="vital-card glass-panel" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '2rem', cursor: 'default' }}>
                                    <p style={{ color: 'var(--text-secondary)' }}>No scheduled medications added.</p>
                                </div>
                            ) : (
                                medications.map(med => (
                                    <div key={med.id} className="vital-card glass-panel hover-lift" style={{ position: 'relative' }}>
                                        <div className="vital-header">
                                            <span className="vital-icon" style={{ color: '#10b981' }}><Apple size={18}/></span>
                                            <span className="vital-status" style={{ color: '#10b981', backgroundColor: '#10b98115' }}>Scheduled</span>
                                        </div>
                                        <div className="vital-body">
                                            <div className="vital-value" style={{ fontSize: '1.4rem' }}>{med.time}</div>
                                            <div className="vital-title">{med.name}</div>
                                        </div>
                                        <button 
                                            onClick={() => deleteMedication(med.id)}
                                            style={{ position: 'absolute', top: '15px', right: '15px', background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: '50px', cursor: 'pointer', padding: '3px 8px', fontSize: '0.65rem' }}
                                        >Remove</button>
                                    </div>
                                ))
                            )}
                        </div>
                    </section>

                    {/* Body Metrics */}
                    <section className="dashboard-section">
                        <div className="section-header">
                            <h2>Body Metrics</h2>
                            <span className="formula-text">BMI = weight / height²</span>
                        </div>
                        <div className="body-metrics-grid">
                            <div className="metric-card glass-panel hover-lift">
                                <span className="metric-label">Weight</span>
                                <div className="metric-value">{weight || '—'} <span className="metric-unit">kg</span></div>
                                <button className="update-btn" onClick={handleUpdateWeight}>Update Weight</button>
                            </div>
                            <div className="metric-card glass-panel hover-lift">
                                <span className="metric-label">Height</span>
                                <div className="metric-value">{height || '—'} <span className="metric-unit">cm</span></div>
                                <button className="update-btn" onClick={handleUpdateHeight}>Update Height</button>
                            </div>
                            <div className="metric-card bmi-card glass-panel hover-lift">
                                <span className="metric-label">BMI</span>
                                <div className="metric-value" style={{ color: bmiColor }}>{bmi || '—'}</div>
                                <div className="bmi-status" style={{ color: bmiColor, backgroundColor: `${bmiColor}15` }}>{bmiLabel}</div>
                                <div className="progress-bar-container">
                                    <div className="progress-bar" style={{ width: bmi ? `${Math.min((bmi/40)*100, 100)}%` : '0%', backgroundColor: bmiColor }}></div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Appointments */}
                    <section className="dashboard-section">
                        <div className="section-header">
                            <h2>Appointments</h2>
                        </div>
                        <div className="appointments-card glass-panel hover-lift">
                            {nextAppt ? (
                                <div className="appt-info">
                                    <div className="appt-date">
                                        <span className="appt-day">{fmtDate(nextAppt.date).day}</span>
                                        <span className="appt-month">{fmtDate(nextAppt.date).month}</span>
                                    </div>
                                    <div className="appt-details">
                                        <h4>{nextAppt.doctor}</h4>
                                        <p>{nextAppt.specialty} • {nextAppt.time}</p>
                                    </div>
                                    <div className="appt-badge">Next Appointment</div>
                                </div>
                            ) : (
                                <div className="appt-empty">
                                    <h4>No appointments scheduled</h4>
                                    <p>Book a consultation to stay on track.</p>
                                </div>
                            )}
                            <div className="appt-actions">
                                <span className="ai-hint"><Brain size={14}/> Recommended checkup: General Physician</span>
                                <button className="primary-glow-btn" onClick={() => navigate('/appointments')}>Book Appointment</button>
                            </div>
                        </div>
                    </section>
                </div>


                {/* ── RIGHT COLUMN (30%) ── */}
                <div className="right-column">
                    
                    {/* Action Center */}
                    <section className="dashboard-section">
                        <div className="section-header">
                            <h2>What would you like to do?</h2>
                        </div>
                        <div className="action-center-grid">
                            <ActionCard color="#f59e0b" icon={<Activity size={20}/>} title="Check Symptoms" desc="AI-driven assessment" to="/symptoms" navigate={navigate} />
                            <ActionCard color="#c084fc" icon={<MessageSquare size={20}/>} title="AI Chat" desc="Ask health-related questions" to="/chat" navigate={navigate} />
                            <ActionCard color="#10b981" icon={<Apple size={20}/>} title="Diet Planner" desc="Personalized nutrition info" to="/diet" navigate={navigate} />
                            <ActionCard color="#ec4899" icon={<User size={20}/>} title="Mental Health" desc="Wellness check-in" to="/mental-health" navigate={navigate} />
                        </div>
                    </section>

                    {/* AI Insights */}
                    <section className="dashboard-section">
                        <div className="section-header">
                            <h2>AI Insights</h2>
                            <span className="ai-powered-badge"><Brain size={12}/> AI Powered</span>
                        </div>
                        <div className="insights-list glass-panel hover-lift">
                            {aiInsights.map((text, idx) => (
                                <div key={idx} className="insight-row">
                                    <div className="insight-bullet"></div>
                                    <p>{text}</p>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Medical Records */}
                    <section className="dashboard-section">
                        <div className="section-header">
                            <h2>Medical Records</h2>
                            <button className="text-btn" onClick={() => navigate('/reports')}>View All</button>
                        </div>
                        <div className="records-list glass-panel hover-lift">
                            {recentRecords.map((rec, idx) => (
                                <div key={idx} className="record-item">
                                    <div className="record-icon"><FileText size={18} /></div>
                                    <div className="record-info">
                                        <h4>{rec.title}</h4>
                                        <span className="record-date">{rec.date}</span>
                                    </div>
                                    <div className="record-tags">
                                        <span className="status-tag" style={{ color: rec.color, backgroundColor: `${rec.color}15` }}>{rec.status}</span>
                                        {rec.aiSummary && <span className="ai-tag"><Brain size={12}/> AI Summary</span>}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                </div>
            </div>
        </div>
    );
};

export default Dashboard;
