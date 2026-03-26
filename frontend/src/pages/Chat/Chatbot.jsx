import React, { useState, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { Send, Sparkles, Edit3 } from 'lucide-react';
import './Chatbot.css';

const DISEASE_DATA = {
    influenza: {
        name: "Influenza (Flu)",
        symptoms: "Fever, chills, muscle aches, cough, congestion, runny nose, headaches, and fatigue.",
        causes: "Influenza viruses that infect the nose, throat, and lungs.",
        prevention: "Annual flu vaccination, washing hands often, covering mouth when coughing, and avoiding close contact with sick people."
    },
    common_cold: {
        name: "Common Cold",
        symptoms: "Runny or stuffy nose, sore throat, cough, congestion, slight body aches, or a mild headache.",
        causes: "Viruses (most commonly rhinoviruses) spread through droplets or contact.",
        prevention: "Regular hand washing, avoid touching face, and staying away from sick individuals."
    },
    malaria: {
        name: "Malaria",
        symptoms: "Fever, chills, headache, nausea, and vomiting. Symptoms often appear 10-15 days after the mosquito bite.",
        causes: "Plasmodium parasite transmitted by the bite of infected female Anopheles mosquitoes.",
        prevention: "Use mosquito nets, insect repellent, wear long sleeves, and take antimalarial medication if traveling to high-risk areas."
    },
    dengue: {
        name: "Dengue",
        symptoms: "High fever, severe headache, pain behind the eyes, joint and muscle pain, fatigue, nausea, and skin rash.",
        causes: "Dengue virus transmitted by Aedes mosquitoes.",
        prevention: "Eliminate standing water where mosquitoes breed, use repellents, and wear protective clothing."
    },
    typhoid: {
        name: "Typhoid",
        symptoms: "Prolonged high fever, fatigue, headache, nausea, abdominal pain, and constipation or diarrhea.",
        causes: "Salmonella Typhi bacteria spread through contaminated food and water.",
        prevention: "Vaccination, drinking safe water, eating cooked food, and maintaining good hygiene."
    },
    diabetes: {
        name: "Diabetes",
        symptoms: "Increased thirst, frequent urination, hunger, fatigue, and blurred vision.",
        causes: "Insulin resistance (Type 2) or lack of insulin production (Type 1). Genetics and lifestyle factors play a role.",
        prevention: "Maintain a healthy weight, eat a balanced diet, exercise regularly, and avoid smoking."
    },
    hypertension: {
        name: "Hypertension (High BP)",
        symptoms: "Often has no symptoms, but can cause headaches, shortness of breath, or nosebleeds in severe cases.",
        causes: "Unhealthy diet (high salt), lack of exercise, obesity, and stress.",
        prevention: "Reduce salt intake, exercise daily, manage stress, and maintain a healthy weight."
    },
    migraine: {
        name: "Migraine",
        symptoms: "Severe throbbing pain (usually on one side), sensitivity to light/sound, nausea, and visual disturbances.",
        causes: "Hormonal changes, stress, certain foods, or sleep irregularities.",
        prevention: "Identify and avoid triggers, manage stress, stay hydrated, and maintain regular sleep patterns."
    },
    arthritis: {
        name: "Arthritis",
        symptoms: "Joint pain, stiffness, swelling, and decreased range of motion.",
        causes: "Wear and tear (Osteoarthritis) or autoimmune response (Rheumatoid Arthritis).",
        prevention: "Stay active, maintain a healthy weight, and protect joints from injury."
    },
    asthma: {
        name: "Asthma",
        symptoms: "Shortness of breath, chest tightness, wheezing, and coughing (especially at night).",
        causes: "Airborne allergens (pollen, dust), respiratory infections, physical activity, or cold air.",
        prevention: "Identify and avoid triggers, take prescribed medications, and get vaccinated for flu."
    }
};

const CARE_GUIDES = {
    injury: "If you have a minor injury (cut/scrape): Clean the wound with water, apply an antiseptic, and cover with a bandage. For sprains: Use the R.I.C.E method (Rest, Ice, Compression, Elevation). If bleeding is severe or doesn't stop, seek medical help immediately.",
    skin: "For healthy skin: Cleanse gently, moisturize daily, and apply sunscreen (SPF 30+). Drink plenty of water and eat a balanced diet rich in fruits and vegetables. Avoid harsh chemicals and smoking."
};

const QUICK_PROMPTS = [
    "I have a bad headache",
    "Symptoms of Malaria",
    "First aid for a cut",
    "How to prevent Hypertension"
];

const Chatbot = () => {
    const [messages, setMessages] = useState([{
        id: 'welcome-msg',
        sender: 'bot',
        text: "Hello! I am Swasth AI. How can I assist you with your health today?",
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }]);
    const [inputText, setInputText] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const messagesEndRef = useRef(null);
    const textareaRef = useRef(null);
    const [searchParams, setSearchParams] = useSearchParams();
    const sessionId = searchParams.get('session');

    useEffect(() => {
        const fetchHistory = async () => {
            if (!sessionId) return;
            const token = localStorage.getItem('token');
            if (!token) return;
            try {
                const res = await axios.get(`http://localhost:8000/api/chat_sessions/${sessionId}/messages`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                if (res.data.length > 0) {
                    const mappedMessages = res.data.map(msg => ({
                        id: msg.id,
                        sender: msg.role === 'user' ? 'user' : 'bot',
                        text: msg.content,
                        time: new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    }));
                    setMessages(mappedMessages);
                }
            } catch (err) {
                console.error("Failed to load chat history", err);
            }
        };
        fetchHistory();
    }, [sessionId]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, isTyping]);

    const handleInput = (e) => {
        setInputText(e.target.value);
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
        }
    };

    const processMessage = async (textToProcess) => {
        if (!textToProcess.trim()) return;
        
        const userMessage = {
            id: Date.now(),
            sender: 'user',
            text: textToProcess,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };

        setMessages(prev => {
            if (prev.length === 1 && prev[0].id === 'welcome-msg') {
                return [userMessage];
            }
            return [...prev, userMessage];
        });
        setInputText('');
        if (textareaRef.current) textareaRef.current.style.height = 'auto';
        setIsTyping(true);

        const token = localStorage.getItem('token');
        let currentSessionId = sessionId;

        try {
            // Create session if it doesn't exist AND we are logged in
            if (!currentSessionId && token) {
                const sessRes = await axios.post('http://localhost:8000/api/chat_sessions', 
                    { title: textToProcess.substring(0, 30) + "..." },
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                currentSessionId = sessRes.data.id;
                setSearchParams({ session: currentSessionId });
            }

            // Save user message to DB
            if (currentSessionId && token) {
                await axios.post(`http://localhost:8000/api/chat_sessions/${currentSessionId}/messages`, 
                    { role: 'user', content: textToProcess },
                    { headers: { Authorization: `Bearer ${token}` } }
                );
            }

            const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
            const history = messages.filter(m => m.id !== 'welcome-msg').map(m => ({
                role: m.sender === 'user' ? 'user' : 'assistant',
                content: m.text
            }));
            
            const res = await fetch(`${API_BASE}/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query: textToProcess, history })
            });
            
            if (!res.ok) throw new Error('Network response was not ok');
            const data = await res.json();
            const replyText = data.response || "I'm sorry, I couldn't process that.";

            // Save bot message to DB
            if (currentSessionId && token) {
                await axios.post(`http://localhost:8000/api/chat_sessions/${currentSessionId}/messages`, 
                    { role: 'assistant', content: replyText },
                    { headers: { Authorization: `Bearer ${token}` } }
                );
            }

            const botMessage = {
                id: Date.now() + 1,
                sender: 'bot',
                text: replyText,
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            };

            setMessages(prev => [...prev, botMessage]);
        } catch (error) {
            console.error('Chat error:', error);
            const errorMessage = {
                id: Date.now() + 1,
                sender: 'bot',
                text: "Sorry, I am having trouble connecting to the Swasth AI server right now.",
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            };
            setMessages(prev => [...prev, errorMessage]);
        } finally {
            setIsTyping(false);
        }
    };

    const handleSendMessage = () => {
        if (!inputText.trim()) return;
        processMessage(inputText);
    };

    const clearChat = () => {
        setSearchParams({});
        setMessages([{
            id: 'welcome-msg',
            sender: 'bot',
            text: "Hello! I am Swasth AI. How can I assist you with your health today?",
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }]); 
    };

    return (
        <div className="chat-container fade-in">
            {/* Minimalist Floating Header */}
            <div className="chat-header">
                <div className="empty-spacer"></div>
                <div className="header-actions-chat">
                    <button className="icon-btn new-chat-btn" onClick={clearChat}>
                        <Edit3 size={16} />
                        New Chat
                    </button>
                </div>
            </div>

            {/* Main Centered Messaging Feed */}
            <div className="messages-area">
                
                {/* ChatGPT Style Empty State Dashboard */}
                {messages.length === 1 && messages[0].id === 'welcome-msg' && (
                    <div className="empty-dashboard">
                        <div className="hero-icon">
                            <Sparkles size={28} />
                        </div>
                        <h2>How can I help you today?</h2>
                        <div className="dashboard-prompts-grid">
                            {QUICK_PROMPTS.map((prompt, idx) => (
                                <button key={idx} className="prompt-card" onClick={() => processMessage(prompt)}>
                                    {prompt}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {messages.map((msg) => (
                    <React.Fragment key={msg.id}>
                        <div className={`message-wrapper ${msg.sender} fade-in`}>
                            <div className="message-content">
                                <div className={`msg-avatar ${msg.sender}`}>
                                    {msg.sender === 'bot' && <Sparkles size={16} />}
                                </div>
                                <div className="chat-bubble">
                                    <div className="msg-text">
                                        {msg.text.split('\n').map((line, i) => (
                                            <p key={i} style={{ minHeight: line === '' ? '0.5em' : 'auto' }}>
                                                {line.split(/(\*\*.*?\*\*)/).map((part, j) => {
                                                    if (part.startsWith('**') && part.endsWith('**')) {
                                                        return <strong key={j}>{part.slice(2, -2)}</strong>;
                                                    }
                                                    return part;
                                                })}
                                            </p>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </React.Fragment>
                ))}

                {isTyping && (
                    <div className="message-wrapper bot fade-in">
                        <div className="message-content">
                            <div className="msg-avatar bot">
                                <Sparkles size={16} />
                            </div>
                            <div className="chat-bubble typing">
                                <span className="text-muted">Thinking...</span>
                            </div>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input Floating Dock */}
            <div className="input-area-wrapper">
                <div className="chat-form">
                    <textarea
                        ref={textareaRef}
                        rows={1}
                        placeholder="Message Swasth AI..."
                        value={inputText}
                        onChange={handleInput}
                        onKeyDown={handleKeyDown}
                        disabled={isTyping}
                    />
                    <button onClick={handleSendMessage} className="send-btn" disabled={!inputText.trim() || isTyping}>
                        <Send size={14} />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Chatbot;
