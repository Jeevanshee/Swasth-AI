import React, { createContext, useState, useContext } from 'react';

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
    const [medications, setMedications] = useState([
        { id: 1, name: 'Vitamin D3', time: '08:00 AM' },
        { id: 2, name: 'Lisinopril', time: '08:00 PM' }
    ]);

    const addMedication = (name, time) => {
        setMedications(prev => [...prev, { id: Date.now(), name, time }]);
    };

    const deleteMedication = (id) => {
        setMedications(prev => prev.filter(m => m.id !== id));
    };

    // ── Shared Appointments State ──
    const [appointments, setAppointments] = useState([]);

    const addAppointment = (appt) => {
        setAppointments(prev => [...prev, { ...appt, id: Date.now() }]);
    };

    const updateAppointment = (id, updatedAppt) => {
        setAppointments(prev => prev.map(a => a.id === id ? { ...a, ...updatedAppt } : a));
    };

    const deleteAppointment = (id) => {
        setAppointments(prev => prev.filter(a => a.id !== id));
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
