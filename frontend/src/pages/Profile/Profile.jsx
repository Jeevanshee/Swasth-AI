import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
    User, Mail, Phone, MapPin, Edit2, LogOut, 
    Bell, Moon, AlertCircle, Stethoscope, Pill, Plus, Calendar, Users, 
    Clock, Activity, Droplet, Ruler, Scale, Fingerprint, Shield
} from 'lucide-react';
import { useUser } from '../../context/UserContext';
import './Profile.css';

const Profile = () => {
    const { user, updateUser, logout } = useUser();
    const [isEditing, setIsEditing] = useState(false);
    const [formData, setFormData] = useState(user);

    useEffect(() => {
        const fetchProfile = async () => {
            const token = localStorage.getItem('token');
            if (!token) return;
            try {
                const res = await axios.get('http://localhost:8000/api/profile', {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setFormData(prev => ({...prev, ...res.data}));
                updateUser(res.data);
            } catch (err) {
                console.error("Failed to fetch profile", err);
            }
        };
        fetchProfile();
    }, []);

    const handleSave = async () => {
        const token = localStorage.getItem('token');
        
        // Calculate BMI
        let calculatedBmi = null;
        if (formData.weight && formData.height) {
            const hMeters = parseFloat(formData.height) / 100;
            calculatedBmi = parseFloat((parseFloat(formData.weight) / (hMeters * hMeters)).toFixed(1));
        }
        
        const payload = {
            ...formData,
            bmi: calculatedBmi,
            conditions: healthLists.conditions.join(', ')
        };
        
        try {
            await axios.put('http://localhost:8000/api/profile', payload, {
                headers: { Authorization: `Bearer ${token}` }
            });
            updateUser(payload);
            setFormData(payload);
            setIsEditing(false);
        } catch (err) {
            console.error("Failed to save profile", err);
        }
    };

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    // Enhanced local state for Health Data to make them working
    const [healthLists, setHealthLists] = useState({
        conditions: ['Asthma', 'Seasonal Allergies'],
        allergies: ['Penicillin', 'Dust Mites', 'Lactose'],
        medications: ['Albuterol Inhaler', 'Cetirizine 10mg']
    });

    const handleAddHealthItem = (category) => {
        const newItem = window.prompt(`Enter new item for ${category}:`);
        if (newItem && newItem.trim()) {
            setHealthLists(prev => ({
                ...prev,
                [category]: [...prev[category], newItem.trim()]
            }));
        }
    };

    const handleRemoveHealthItem = (category, index) => {
        if (window.confirm('Are you sure you want to remove this item?')) {
            setHealthLists(prev => {
                const updatedList = [...prev[category]];
                updatedList.splice(index, 1);
                return { ...prev, [category]: updatedList };
            });
        }
    };

    return (
        <div className="profile-container fade-in">


            {/* Profile Header Card */}
            <div className="profile-header-card glass-panel-premium">
                <div className="ecg-background">
                    <svg viewBox="0 0 500 100" preserveAspectRatio="none">
                        <path d="M0,50 L100,50 L120,20 L140,80 L160,50 L250,50 L270,10 L290,90 L310,50 L500,50" 
                              fill="none" stroke="rgba(16, 185, 129, 0.08)" strokeWidth="2" strokeLinejoin="round" />
                    </svg>
                </div>
                
                <div className="header-content">
                    <div className="header-left">
                        <div className="avatar-wrapper">
                            <div className="big-avatar text-gradient pulse-hover">
                                {user?.name?.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
                            </div>
                        </div>
                        <div className="header-info">
                            <h1 className="user-name">{user?.name}</h1>
                            <p className="user-email">{user?.email}</p>
                        </div>
                    </div>
                    <div className="header-right">
                        <button className="edit-profile-btn smooth-btn" onClick={() => setIsEditing(true)}>
                            <Edit2 size={16} /> <span className="btn-text">Edit Profile</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* 70/30 Layout Grid */}
            <div className="profile-grid">
                
                {/* LEFT SIDE (70%) - Clinical Profile Summary */}
                <div className="left-column">
                    <h2 className="section-main-title">Clinical Profile Summary</h2>
                    
                    <div className="clinical-container glass-panel-premium">
                        
                        {/* Medical Essentials */}
                        <div className="essentials-grid">
                            <div className="essential-box hover-lift">
                                <div className="essential-icon i-calendar"><Calendar size={20} /></div>
                                <div className="essential-details">
                                    <span className="e-label">Age</span>
                                    <span className="e-value">{user?.age || '--'} yrs</span>
                                </div>
                            </div>
                            <div className="essential-box hover-lift">
                                <div className="essential-icon i-blood drop-icon"><Droplet size={20} /></div>
                                <div className="essential-details">
                                    <span className="e-label">Blood Type</span>
                                    <span className="e-value">{user?.bloodGroup || '--'}</span>
                                </div>
                            </div>
                            <div className="essential-box hover-lift">
                                <div className="essential-icon i-height"><Ruler size={20} /></div>
                                <div className="essential-details">
                                    <span className="e-label">Height</span>
                                    <span className="e-value">{user?.height || '--'} cm</span>
                                </div>
                            </div>
                            <div className="essential-box hover-lift">
                                <div className="essential-icon i-weight"><Scale size={20} /></div>
                                <div className="essential-details">
                                    <span className="e-label">Weight</span>
                                    <span className="e-value">{user?.weight || '--'} kg</span>
                                </div>
                            </div>
                        </div>

                        <div className="hr-divider"></div>

                        {/* Health Data Sections */}
                        <div className="health-data-list">
                            
                            {/* Conditions (Blue/Yellow - Medium) */}
                            <div className="health-section">
                                <div className="h-section-header">
                                    <h3 className="text-blue"><Activity size={18} /> Conditions</h3>
                                    <button className="add-btn add-blue smooth-btn" onClick={() => handleAddHealthItem('conditions')}><Plus size={14} /> Add</button>
                                </div>
                                <div className="chip-container">
                                    {healthLists.conditions.map((item, i) => (
                                        <div key={i} className="chip chip-blue glow-hover" onClick={() => handleRemoveHealthItem('conditions', i)} title="Click to remove">
                                            {item} <Plus size={12} style={{transform: 'rotate(45deg)', cursor: 'pointer', marginLeft: '4px'}} />
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Allergies (Red - High Priority) */}
                            <div className="health-section highlight-section">
                                <div className="h-section-header">
                                    <h3 className="text-red"><AlertCircle size={18} /> Allergies</h3>
                                    <button className="add-btn add-red smooth-btn" onClick={() => handleAddHealthItem('allergies')}><Plus size={14} /> Add</button>
                                </div>
                                <div className="chip-container">
                                    {healthLists.allergies.map((item, i) => (
                                        <div key={i} className="chip chip-red glow-hover" onClick={() => handleRemoveHealthItem('allergies', i)} title="Click to remove">
                                            {item} <Plus size={12} style={{transform: 'rotate(45deg)', cursor: 'pointer', marginLeft: '4px'}} />
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Medications (Green - Normal) */}
                            <div className="health-section">
                                <div className="h-section-header">
                                    <h3 className="text-green"><Pill size={18} /> Medications</h3>
                                    <button className="add-btn add-green smooth-btn" onClick={() => handleAddHealthItem('medications')}><Plus size={14} /> Add</button>
                                </div>
                                <div className="chip-container">
                                    {healthLists.medications.map((item, i) => (
                                        <div key={i} className="chip chip-green glow-hover" onClick={() => handleRemoveHealthItem('medications', i)} title="Click to remove">
                                            {item} <Plus size={12} style={{transform: 'rotate(45deg)', cursor: 'pointer', marginLeft: '4px'}} />
                                        </div>
                                    ))}
                                </div>
                            </div>

                        </div>
                    </div>
                </div>

                {/* RIGHT SIDE (30%) - Personal & Account Info */}
                <div className="right-column">
                    
                    {/* Personal Information */}
                    <div className="side-card glass-panel-premium hover-lift-slight">
                        <h3 className="card-title">Personal Information</h3>
                        <div className="info-list-clean">
                            <div className="info-row">
                                <User size={16} className="info-icon" />
                                <div className="info-text">
                                    <span className="info-label">Full Name</span>
                                    <span className="info-val">{user?.name}</span>
                                </div>
                            </div>
                            <div className="info-row">
                                <Mail size={16} className="info-icon" />
                                <div className="info-text">
                                    <span className="info-label">Email</span>
                                    <span className="info-val email-val">{user?.email}</span>
                                </div>
                            </div>
                            <div className="info-row">
                                <Phone size={16} className="info-icon" />
                                <div className="info-text">
                                    <span className="info-label">Phone</span>
                                    <span className="info-val">{user?.phone || '--'}</span>
                                </div>
                            </div>
                            <div className="info-row">
                                <Fingerprint size={16} className="info-icon" />
                                <div className="info-text">
                                    <span className="info-label">DOB</span>
                                    <span className="info-val">{user?.dob || '--'}</span>
                                </div>
                            </div>
                            <div className="info-row">
                                <Users size={16} className="info-icon" />
                                <div className="info-text">
                                    <span className="info-label">Gender</span>
                                    <span className="info-val">{user?.gender || '--'}</span>
                                </div>
                            </div>
                            <div className="info-row">
                                <MapPin size={16} className="info-icon" />
                                <div className="info-text">
                                    <span className="info-label">Address</span>
                                    <span className="info-val multi-line">{user?.address || '--'}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="side-card glass-panel-premium hover-lift-slight" style={{ marginTop: '0', padding: '1rem' }}>
                        <button className="logout-btn-clean smooth-btn" onClick={logout} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <LogOut size={16} /> <span style={{ marginLeft: '8px', fontWeight: 'bold' }}>Logout</span>
                        </button>
                    </div>

                </div>
            </div>

            {/* Edit Profile Modal */}
            {isEditing && (
                <div className="modal-overlay fade-in">
                    <div className="edit-modal glass-panel-premium slide-up">
                        <div className="modal-header">
                            <h2>Edit Profile</h2>
                            <button className="close-btn smooth-btn" onClick={() => setIsEditing(false)}>
                                <Plus size={24} style={{ transform: 'rotate(45deg)' }} />
                            </button>
                        </div>

                        <div className="modal-scroll-content custom-scrollbar">
                            <div className="form-section">
                                <h3>Personal Details</h3>
                                <div className="form-grid">
                                    <div className="form-group clean-input">
                                        <label>Full Name</label>
                                        <input name="name" value={formData.name || ''} onChange={handleChange} />
                                    </div>
                                    <div className="form-group clean-input">
                                        <label>Email</label>
                                        <input name="email" value={formData.email || ''} disabled className="disabled" />
                                    </div>
                                    <div className="form-group clean-input">
                                        <label>Phone</label>
                                        <input name="phone" value={formData.phone || ''} onChange={handleChange} />
                                    </div>
                                    <div className="form-group clean-input">
                                        <label>Address</label>
                                        <input name="address" value={formData.address || ''} onChange={handleChange} />
                                    </div>
                                    <div className="form-group clean-input">
                                        <label>Date of Birth</label>
                                        <input type="date" name="dob" value={formData.dob || ''} onChange={handleChange} />
                                    </div>
                                    <div className="form-group clean-input">
                                        <label>Gender</label>
                                        <select name="gender" value={formData.gender || ''} onChange={handleChange}>
                                            <option value="">Select</option>
                                            <option value="Male">Male</option>
                                            <option value="Female">Female</option>
                                            <option value="Other">Other</option>
                                            <option value="Prefer not to say">Prefer not to say</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            <div className="form-section">
                                <h3>Health Metrics</h3>
                                <div className="form-grid">
                                    <div className="form-group clean-input">
                                        <label>Age</label>
                                        <input name="age" type="number" value={formData.age || ''} onChange={handleChange} />
                                    </div>
                                    <div className="form-group clean-input">
                                        <label>Blood Group</label>
                                        <select name="bloodGroup" value={formData.bloodGroup || ''} onChange={handleChange}>
                                            <option value="">Select</option>
                                            <option value="A+">A+</option>
                                            <option value="A-">A-</option>
                                            <option value="B+">B+</option>
                                            <option value="B-">B-</option>
                                            <option value="O+">O+</option>
                                            <option value="O-">O-</option>
                                            <option value="AB+">AB+</option>
                                            <option value="AB-">AB-</option>
                                        </select>
                                    </div>
                                    <div className="form-group clean-input">
                                        <label>Height (cm)</label>
                                        <input name="height" value={formData.height || ''} onChange={handleChange} />
                                    </div>
                                    <div className="form-group clean-input">
                                        <label>Weight (kg)</label>
                                        <input name="weight" value={formData.weight || ''} onChange={handleChange} />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="modal-footer">
                            <button className="secondary-btn-clean smooth-btn" onClick={() => setIsEditing(false)}>Cancel</button>
                            <button className="primary-btn-clean smooth-btn" onClick={handleSave}>Save Changes</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Profile;
