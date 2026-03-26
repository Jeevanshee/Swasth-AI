import React, { createContext, useState, useContext, useEffect } from 'react';
import axios from 'axios';

const UserContext = createContext();

export const UserProvider = ({ children }) => {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [user, setUser] = useState({
        name: 'Guest',
        email: '',
        phone: '',
        address: '',
        age: '',
        bloodGroup: '',
        height: '',
        weight: ''
    });

    // ── Shared Medications State ──
    const [medications, setMedications] = useState([]);

    const addMedication = async (name, time) => {
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            const res = await axios.post('http://localhost:8000/api/medications', 
                { name, scheduled_time: time },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setMedications(prev => [...prev, { id: res.data.id, name, time }]);
        } catch (e) {
            console.error("Failed to add med", e);
        }
    };

    const deleteMedication = async (id) => {
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            await axios.delete(`http://localhost:8000/api/medications/${id}`, { headers: { Authorization: `Bearer ${token}` } });
            setMedications(prev => prev.filter(m => m.id !== id));
        } catch (e) {
            console.error("Failed to delete med", e);
        }
    };

    // ── Shared Appointments State ──
    const [appointments, setAppointments] = useState([]);

    const addAppointment = async (appt) => {
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            // Mapping frontend appt fields to backend schema: doctor_name, specialty, date, location, notes
            const payload = {
                doctor_name: appt.doctor || 'Unknown',
                specialty: appt.specialty,
                date: appt.date ? new Date(`${appt.date}T${appt.time || '00:00'}`).toISOString() : null,
                location: appt.location,
                notes: appt.notes
            };
            const res = await axios.post('http://localhost:8000/api/appointments', payload, { headers: { Authorization: `Bearer ${token}` } });
            // Map back to frontend expected structure
            setAppointments(prev => [...prev, { ...appt, id: res.data.id }]);
        } catch (e) {
            console.error("Failed to add appt", e);
        }
    };

    const updateAppointment = (id, updatedAppt) => {
        setAppointments(prev => prev.map(a => a.id === id ? { ...a, ...updatedAppt } : a));
    };

    const deleteAppointment = async (id) => {
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            await axios.delete(`http://localhost:8000/api/appointments/${id}`, { headers: { Authorization: `Bearer ${token}` } });
            setAppointments(prev => prev.filter(a => a.id !== id));
        } catch (e) {
            console.error("Failed to delete appt", e);
        }
    };

    // ── Shared Health Metrics State ──
    const [healthMetrics, setHealthMetrics] = useState({
        waterGlasses: 0,
        sleepHours: 0,
        mood: '',          // "Great" | "Good" | "Okay" | "Poor"
        foodLog: [],
        weight: null,      // kg
        height: null,      // cm
    });

    const updateHealthMetrics = (data) => {
        setHealthMetrics(prev => ({ ...prev, ...data }));
    };

    const addFoodEntry = (entry) => {
        setHealthMetrics(prev => ({
            ...prev,
            foodLog: [...prev.foodLog, { ...entry, id: Date.now() }]
        }));
    };

    const removeFoodEntry = (id) => {
        setHealthMetrics(prev => ({
            ...prev,
            foodLog: prev.foodLog.filter(f => f.id !== id)
        }));
    };

    // ── Auth ──
    useEffect(() => {
        if (isAuthenticated) {
            const fetchGlobalData = async () => {
                const token = localStorage.getItem('token');
                if (!token) return;
                try {
                    const [medRes, apptRes] = await Promise.all([
                        axios.get('http://localhost:8000/api/medications', { headers: { Authorization: `Bearer ${token}` } }),
                        axios.get('http://localhost:8000/api/appointments', { headers: { Authorization: `Bearer ${token}` } })
                    ]);
                    
                    setMedications(medRes.data.map(m => ({ id: m.id, name: m.name, time: m.scheduled_time })));
                    
                    setAppointments(apptRes.data.map(a => {
                        const d = a.date ? new Date(a.date) : new Date();
                        const dateStr = d.toISOString().split('T')[0];
                        const timeStr = d.toTimeString().split(' ')[0].substring(0,5);
                        return { id: a.id, doctor: a.doctor_name, date: dateStr, time: timeStr, specialty: a.specialty, status: a.status };
                    }));
                } catch (e) {
                    console.error("Failed fetching global config", e);
                }
            };
            fetchGlobalData();
        }
    }, [isAuthenticated]);

    const login = (userData) => {
        setUser(prev => ({ ...prev, ...userData }));
        setIsAuthenticated(true);
    };

    const logout = () => {
        setIsAuthenticated(false);
        setUser({ name: 'Guest' });
        setAppointments([]);
        setMedications([]);
        setHealthMetrics({ waterGlasses: 0, sleepHours: 0, mood: '', foodLog: [], weight: null, height: null });
    };

    const updateUser = (newUserData) => {
        setUser(prev => ({ ...prev, ...newUserData }));
    };

    return (
        <UserContext.Provider value={{
            user, isAuthenticated, login, logout, updateUser,
            medications, addMedication, deleteMedication,
            appointments, addAppointment, updateAppointment, deleteAppointment,
            healthMetrics, updateHealthMetrics, addFoodEntry, removeFoodEntry
        }}>
            {children}
        </UserContext.Provider>
    );
};

export const useUser = () => useContext(UserContext);
