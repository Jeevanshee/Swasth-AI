import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
    LayoutDashboard,
    MessageSquare,
    Calendar,
    Activity,
    Utensils,
    FileText,
    User,
    Bell,
    Heart,
    History,
    Moon,
    Sun,
    LogOut
} from 'lucide-react';
import { useUser } from '../../context/UserContext';
import './Layout.css';

const Layout = () => {
    const { user, logout, medications, appointments } = useUser();
    const navigate = useNavigate();
    const [showNotif, setShowNotif] = useState(false);
    const [isDarkMode, setIsDarkMode] = useState(true);
    const [notifications, setNotifications] = useState([]);

    useEffect(() => {
        const checkNotifications = () => {
            const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
            const currentMins = now.getHours() * 60 + now.getMinutes();
            const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

            let newNotifs = [];

            // 1. Upcoming Appointments
            const upcomingAppts = appointments.filter(a => a.date >= today);
            if (upcomingAppts.length > 0) {
                newNotifs.push({
                    id: 'appt',
                    title: 'Upcoming Appointments',
                    desc: `You have ${upcomingAppts.length} scheduled appointment(s).`
                });
            }

            // 2. Medication Reminders (within 15 mins)
            medications.forEach(med => {
                if (!med.time) return;
                
                const match = med.time.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)?$/);
                if (!match) return; // Ignore unparseable
                
                let h = parseInt(match[1], 10);
                const m = parseInt(match[2], 10);
                const modifier = match[3] ? match[3].toUpperCase() : null;
                
                if (modifier === 'PM' && h < 12) h += 12;
                if (modifier === 'AM' && h === 12) h = 0;
                
                const medMins = h * 60 + m;
                const diff = medMins - currentMins;
                
                if (diff > 0 && diff <= 15) {
                    newNotifs.push({
                        id: `med-${med.id}`,
                        title: 'Medication Due Soon',
                        desc: `Take ${med.name} at ${med.time}.`
                    });
                } else if (diff <= 0 && diff >= -15) {
                    newNotifs.push({
                        id: `med-due-${med.id}`,
                        title: 'Medication Overdue',
                        desc: `You missed ${med.name} at ${med.time}. Take it now!`,
                        urgent: true
                    });
                }
            });

            setNotifications(newNotifs);
        };

        checkNotifications();
        const interval = setInterval(checkNotifications, 15000); // Eval every 15s
        return () => clearInterval(interval);
    }, [medications, appointments]);



    useEffect(() => {
        if (isDarkMode) {
            document.documentElement.classList.add('dark-theme');
            document.documentElement.classList.remove('light-theme');
        } else {
            document.documentElement.classList.add('light-theme');
            document.documentElement.classList.remove('dark-theme');
        }
    }, [isDarkMode]);

    const handleLogout = () => {
        logout();
        navigate('/');
    };

    return (
        <div className="layout-container">
            {/* Sidebar */}
            <aside className="sidebar">
                <div className="logo-section">
                    <div className="logo-icon">
                        <Activity size={28} />
                    </div>
                    <h1>Swasth AI</h1>
                </div>

                <nav className="nav-menu">
                    <NavLink to="/" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                        <LayoutDashboard size={20} />
                        <span>Dashboard</span>
                    </NavLink>
                    <NavLink to="/chat" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                        <MessageSquare size={20} />
                        <span>Chat Assistant</span>
                    </NavLink>
                    <NavLink to="/appointments" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                        <Calendar size={20} />
                        <span>Appointments</span>
                    </NavLink>
                    <NavLink to="/symptoms" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                        <Activity size={20} />
                        <span>Symptom Checker</span>
                    </NavLink>
                    <NavLink to="/diet" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                        <Utensils size={20} />
                        <span>Diet Planner</span>
                    </NavLink>
                    <NavLink to="/reports" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                        <FileText size={20} />
                        <span>Report Scanner</span>
                    </NavLink>
                </nav>

                <div className="bottom-menu">
                    <NavLink to="/profile" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                        <User size={20} />
                        <span>Profile</span>
                    </NavLink>
                    <NavLink to="/mental-health" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                        <Heart size={20} />
                        <span>Mental Health</span>
                    </NavLink>
                    <NavLink to="/chat-history" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                        <History size={20} />
                        <span>Chat History</span>
                    </NavLink>
                </div>
            </aside>

            {/* Main Content Area */}
            <main className="main-content">
                <header className="top-header">
                    <h2 className="page-title">Welcome Back, {user?.name?.split(' ')[0] || 'Guest'}</h2>
                    <div className="header-actions">
                        {/* Theme Toggle */}
                        <button className="icon-btn" onClick={() => setIsDarkMode(!isDarkMode)}>
                            {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
                        </button>

                        {/* Notifications Toggle */}
                        <div className="notification-wrapper" style={{ position: 'relative' }}>
                            <button
                                className="icon-btn"
                                onClick={() => setShowNotif(!showNotif)}
                            >
                                <Bell size={20} />
                                {notifications.length > 0 && <span className="notification-dot" style={{ background: '#ef4444' }}></span>}
                            </button>

                            {/* Simple Inline Notification Dropdown */}
                            {showNotif && (
                                <div className="notification-dropdown fade-in" style={{
                                    position: 'absolute',
                                    top: '120%',
                                    right: 0,
                                    width: '320px',
                                    padding: '1rem',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.75rem',
                                    zIndex: 100,
                                    maxHeight: '400px',
                                    overflowY: 'auto',
                                    backgroundColor: 'var(--surface)',
                                    border: '1px solid var(--border)',
                                    borderRadius: 'var(--radius-lg)',
                                    boxShadow: 'var(--shadow-lg)'
                                }}>
                                    <h4 style={{ margin: 0, paddingBottom: '0.5rem', borderBottom: '1px solid var(--border)', color: 'var(--text-primary)' }}>Notifications</h4>
                                    {notifications.length === 0 ? (
                                        <div className="notif-item" style={{ fontSize: '0.9rem', padding: '1rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                                            No new notifications
                                        </div>
                                    ) : (
                                        notifications.map(n => (
                                            <div key={n.id} style={{
                                                padding: '0.75rem',
                                                borderRadius: '0.5rem',
                                                background: n.urgent ? 'rgba(239, 68, 68, 0.1)' : 'rgba(255,255,255,0.05)',
                                                border: `1px solid ${n.urgent ? 'rgba(239, 68, 68, 0.3)' : 'rgba(255,255,255,0.1)'}`
                                            }}>
                                                <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: n.urgent ? '#ef4444' : '#34d399', marginBottom: '4px' }}>{n.title}</div>
                                                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{n.desc}</div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Profile Link */}
                        <NavLink to="/profile" className="user-avatar-link">
                            <div className="user-avatar">
                                {user?.name ? user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : 'G'}
                            </div>
                        </NavLink>

                        {/* Logout */}
                        <button className="icon-btn logout-top-btn" onClick={handleLogout} title="Logout" style={{ color: 'var(--error)' }}>
                            <LogOut size={20} />
                        </button>
                    </div>
                </header>

                <div className="content-scroll">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};

export default Layout;
