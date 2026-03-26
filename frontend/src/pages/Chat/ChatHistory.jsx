import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { MessageSquare, Search, Filter, History, Activity, Apple, FileText, ArrowRight, Play, Trash2 } from 'lucide-react';
import './ChatHistory.css';

const MOCK_HISTORY = [
    { id: 101, title: 'Headache symptoms analysis', type: 'Symptoms', group: 'Today', date: 'Today, 10:30 AM', messages: 14, status: 'Ongoing', aiSummary: 'Identifying possible tension headache triggers and tracking hydration metrics.' },
    { id: 102, title: 'Diet suggestions for Hypertension', type: 'Diet', group: 'This Week', date: '25 Mar, 04:15 PM', messages: 8, status: 'Completed', aiSummary: 'Provided Low-sodium DASH diet recommendations.' },
    { id: 103, title: 'Understanding CBC Report', type: 'Reports', group: 'This Week', date: '21 Mar, 09:00 AM', messages: 18, status: 'Needs Follow-up', aiSummary: 'Slightly elevated cholesterol observed; suggested specific test follow-up.' },
    { id: 104, title: 'Joint pain in morning', type: 'Symptoms', group: 'Older', date: '12 Feb, 08:20 AM', messages: 24, status: 'Completed', aiSummary: 'Evaluated arthritis-like symptoms and verified basic stretching routines.' }
];

const ChatHistory = () => {
    const navigate = useNavigate();
    const [historyLogs, setHistoryLogs] = useState([]);
    const [activeFilter, setActiveFilter] = useState('All');
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        const fetchSessions = async () => {
            const token = localStorage.getItem('token');
            if (!token) return;
            try {
                const res = await axios.get('http://localhost:8000/api/chat_sessions', {
                    headers: { Authorization: `Bearer ${token}` }
                });
                
                // Map backend ChatSession (id, title, message_count, updated_at) to frontend shape
                const mappedLogs = res.data.map(session => {
                    const dateObj = new Date(session.updated_at);
                    const isToday = new Date().toDateString() === dateObj.toDateString();
                    
                    const group = isToday ? 'Today' : 'Older';
                    const dateStr = isToday ? `Today, ${dateObj.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}` : dateObj.toLocaleDateString();

                    return {
                        id: session.id,
                        title: session.title,
                        type: 'Symptoms', // fallback type just for icon
                        group: group,
                        date: dateStr,
                        messages: session.message_count,
                        status: 'Completed',
                        aiSummary: session.title // Use title as summary for now
                    };
                });
                setHistoryLogs(mappedLogs);
            } catch (err) {
                console.error("Failed to load chat sessions", err);
            }
        };
        fetchSessions();
    }, []);

    const FILTERS = ['All', 'Recent', 'Symptoms', 'Diet', 'Reports'];

    // Filter logic
    const filteredHistory = historyLogs.filter(chat => {
        // Search
        const matchesSearch = chat.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                              chat.aiSummary.toLowerCase().includes(searchTerm.toLowerCase());
        
        // Tab Filter
        const matchesFilter = activeFilter === 'All' ? true : 
                              activeFilter === 'Recent' ? (chat.group === 'Today' || chat.group === 'This Week') :
                              chat.type === activeFilter;
                              
        return matchesSearch && matchesFilter;
    });

    // Grouping logic (preserve order Today -> This Week -> Older)
    const grouped = filteredHistory.reduce((acc, chat) => {
        if (!acc[chat.group]) acc[chat.group] = [];
        acc[chat.group].push(chat);
        return acc;
    }, {});

    const groupOrder = ['Today', 'This Week', 'Older'];

    // Icon mapping
    const getIcon = (type) => {
        if (type === 'Symptoms') return <Activity size={20} />;
        if (type === 'Diet') return <Apple size={20} />;
        if (type === 'Reports') return <FileText size={20} />;
        return <MessageSquare size={20} />;
    };

    // Status mapping
    const getStatusColor = (status) => {
        if (status === 'Completed') return '#10b981'; // green
        if (status === 'Ongoing') return '#38bdf8'; // blue
        if (status === 'Needs Follow-up') return '#ef4444'; // red
        return '#f59e0b'; // yellow
    };

    return (
        <div className="smart-history-container fade-in">
            {/* 1. HEADER (Search + Filters) */}
            <div className="history-header glass-panel">
                <div className="header-top-row">
                    <div className="header-title-box">
                        <div className="header-icon-box"><History size={24} /></div>
                        <div>
                            <h2>Your Health Conversations</h2>
                            <p>Review and continue your past health discussions</p>
                        </div>
                    </div>
                    <div className="header-actions-box">
                        <div className="search-wrapper">
                            <Search size={16} className="search-icon" />
                            <input 
                                type="text" 
                                placeholder="Search symptoms, chats..." 
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)} 
                            />
                        </div>
                        <button className="icon-btn outline-none border-none filter-circle-btn">
                            <Filter size={20} />
                        </button>
                    </div>
                </div>
                
                <div className="header-bottom-row">
                    <div className="filter-chips">
                        {FILTERS.map(f => (
                            <button 
                                key={f} 
                                className={`filter-chip ${activeFilter === f ? 'active' : ''}`}
                                onClick={() => setActiveFilter(f)}
                            >{f}</button>
                        ))}
                    </div>
                </div>
            </div>

            <div className="history-layout-main">
                
                {/* 2. RESUME LAST CONVERSATION */}
                {historyLogs.length > 0 && activeFilter === 'All' && !searchTerm && (
                    <div className="resume-card glass-panel hover-lift">
                        <div className="resume-badge">Resume Last Conversation</div>
                        <div className="resume-content">
                            <div className="resume-text">
                                <h3>{historyLogs[0].title}</h3>
                                <p>{historyLogs[0].aiSummary}</p>
                            </div>
                            <button className="primary-glow-btn" onClick={() => navigate(`/chat?session=${historyLogs[0].id}`)}>
                                Continue <Play size={16} fill="currentColor" />
                            </button>
                        </div>
                    </div>
                )}

                {/* 3 & 4. CHAT GROUPS & SMART CARDS */}
                {filteredHistory.length > 0 ? (
                    <div className="chat-groups-wrapper">
                        {groupOrder.map(groupName => {
                            if (!grouped[groupName] || grouped[groupName].length === 0) return null;
                            return (
                                <div key={groupName} className="chat-group">
                                    <h3 className="group-title">{groupName}</h3>
                                    <div className="chat-cards-list">
                                        {grouped[groupName].map(chat => {
                                            const statusColor = getStatusColor(chat.status);
                                            return (
                                                <div key={chat.id} className="smart-chat-card glass-panel hover-lift">
                                                    
                                                    <div className="card-left">
                                                        <div className="card-icon" style={{ color: statusColor, background: `${statusColor}15` }}>
                                                            {getIcon(chat.type)}
                                                        </div>
                                                    </div>
                                                    
                                                    <div className="card-center">
                                                        <h4>{chat.title}</h4>
                                                        <div className="ai-summary">
                                                            <span className="ai-badge">AI</span>
                                                            <p>{chat.aiSummary}</p>
                                                        </div>
                                                        <div className="card-meta">
                                                            <span>{chat.date}</span>
                                                            <span className="dot">•</span>
                                                            <span>{chat.messages} Messages</span>
                                                        </div>
                                                    </div>

                                                    <div className="card-right">
                                                        <div className="status-tag" style={{ color: statusColor, border: `1px solid ${statusColor}40`, background: `${statusColor}15` }}>
                                                            {chat.status}
                                                        </div>
                                                        <div className="card-hover-actions">
                                                            {chat.status === 'Needs Follow-up' && (
                                                                <button className="action-btn-sm red-btn" onClick={() => navigate('/appointments')}>Book Appointment</button>
                                                            )}
                                                            <button className="action-btn-sm text-btn" onClick={() => alert(`AI Summary:\n${chat.aiSummary}`)}>View Summary</button>
                                                            <button className="action-btn-sm primary-btn-sm" onClick={() => navigate(`/chat?session=${chat.id}`)}>
                                                                Continue <ArrowRight size={14} />
                                                            </button>
                                                            <button className="icon-btn outline-none border-none text-muted" style={{ marginLeft: '4px' }} onClick={(e) => {
                                                                e.stopPropagation();
                                                                setHistoryLogs(prev => prev.filter(c => c.id !== chat.id));
                                                            }} title="Delete Chat">
                                                                <Trash2 size={16} color="currentColor" />
                                                            </button>
                                                        </div>
                                                    </div>

                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                ) : (
                    /* EMPTY STATE */
                    <div className="empty-smart-state glass-panel">
                        <MessageSquare size={48} className="empty-icon" />
                        <h3>No conversations yet</h3>
                        <p>Start by checking your symptoms or discussing your health with our AI.</p>
                        <button className="primary-glow-btn" style={{ marginTop: '1rem' }} onClick={() => navigate('/chat')}>
                            Start Chat
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ChatHistory;
