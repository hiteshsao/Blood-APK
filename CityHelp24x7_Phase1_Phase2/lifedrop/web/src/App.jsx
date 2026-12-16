import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { SosProvider } from './context/SosContext';
import ProtectedRoute from './components/ProtectedRoute';
import TopAlertBar from './components/TopAlertBar';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import DonorSosPopup from './components/DonorSosPopup';
import BroadcastPopup from './components/BroadcastPopup';

import Home from './pages/Home';
import Directory from './pages/Directory';
import SavedListings from './pages/SavedListings';
import IntroSplash from './components/IntroSplash';
import FindDonors from './pages/FindDonors';
import BloodRequests from './pages/BloodRequests';
import EmergencySos from './pages/EmergencySos';
import Register from './pages/Register';
import Login from './pages/Login';
import Profile from './pages/Profile';
import DonorDashboard from './pages/DonorDashboard';
import RecipientDashboard from './pages/RecipientDashboard';
import PrivacyPolicy from './pages/PrivacyPolicy';
import Terms from './pages/Terms';
import NotFound from './pages/NotFound';
import ForgotPassword from './pages/ForgotPassword';
import VerifyEmail from './pages/VerifyEmail';
import Admin from './pages/Admin';
import Business from './pages/Business';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <SosProvider>
            <div className="flex flex-col min-h-screen bg-white text-slate-900 antialiased">
              <IntroSplash />
              <TopAlertBar />
              <Navbar />
              <DonorSosPopup />
              <BroadcastPopup />
            <main className="flex-1">
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<Home />} />
                <Route path="/services" element={<Navigate to="/directory" replace />} />
                <Route path="/directory" element={<Directory />} />
                <Route
                  path="/directory/saved"
                  element={
                    <ProtectedRoute>
                      <SavedListings />
                    </ProtectedRoute>
                  }
                />
                <Route path="/requests" element={<BloodRequests />} />
                <Route path="/register" element={<Register />} />
                <Route path="/login" element={<Login />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute require="admin">
                      <Admin />
                    </ProtectedRoute>
                  }
                />
                <Route path="/emergency-sos" element={<EmergencySos />} />
                <Route path="/privacy" element={<PrivacyPolicy />} />
                <Route path="/terms" element={<Terms />} />

                {/* Donor Role Protected Routes */}
                <Route
                  path="/donor/dashboard"
                  element={
                    <ProtectedRoute require="donor">
                      <DonorDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route path="/donor" element={<Navigate to="/donor/dashboard" replace />} />

                {/* Recipient Role Protected Routes */}
                <Route
                  path="/recipient/dashboard"
                  element={
                    <ProtectedRoute require="requester">
                      <RecipientDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route path="/recipient" element={<Navigate to="/recipient/dashboard" replace />} />
                <Route
                  path="/find-donors"
                  element={
                    <ProtectedRoute require="requester">
                      <FindDonors />
                    </ProtectedRoute>
                  }
                />

                {/* Launch your business / Business Dashboard */}
                <Route
                  path="/business"
                  element={
                    <ProtectedRoute>
                      <Business />
                    </ProtectedRoute>
                  }
                />

                {/* Authenticated User Profile */}
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <Profile />
                    </ProtectedRoute>
                  }
                />

                {/* 404 Not Found Catch-All */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </main>
            <Footer />
          </div>
        </SosProvider>
      </ToastProvider>
    </AuthProvider>
    </BrowserRouter>
  );
}
