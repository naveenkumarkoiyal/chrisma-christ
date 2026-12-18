import React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AnonymousChatPage, ChatsListPage } from './pages/AnonymousChatPage';
import {
  CreateGroupPage,
  GroupDetailsPage,
  GroupParticipantsPage,
  GroupSettingsPage,
  HomeDashboardPage,
  InvitationSharingPage,
  JoinGroupPage,
} from './pages/DashboardAndGroups';
import { NotificationCenterPage, UserProfilePage } from './pages/ProfileAndNotifications';
import {
  ChristmasShuffleAnimationPage,
  SecretRecipientRevealPage,
  ShuffleConfirmationPage,
} from './pages/ShuffleAndReveal';
import { AuthScreen, SplashScreen, WelcomeScreen } from './pages/SplashWelcomeAuth';

const RequireAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <SplashScreen />;
  if (!user) return <Navigate to="/auth?mode=login" replace />;
  return children;
};

export const App: React.FC = () => (
  <AuthProvider>
    <HashRouter>
      <Routes>
        {/* Public Auth & Onboarding Screens (1-3) */}
        <Route path="/" element={<SplashScreen />} />
        <Route path="/welcome" element={<WelcomeScreen />} />
        <Route path="/auth" element={<AuthScreen />} />

        {/* Protected Dashboard & Group Screens (4-9, 15) */}
        <Route path="/dashboard" element={<RequireAuth><HomeDashboardPage /></RequireAuth>} />
        <Route path="/groups/create" element={<RequireAuth><CreateGroupPage /></RequireAuth>} />
        <Route path="/groups/join" element={<RequireAuth><JoinGroupPage /></RequireAuth>} />
        <Route path="/groups/join/:code" element={<RequireAuth><JoinGroupPage /></RequireAuth>} />
        <Route path="/groups/:groupId" element={<RequireAuth><GroupDetailsPage /></RequireAuth>} />
        <Route path="/groups/:groupId/participants" element={<RequireAuth><GroupParticipantsPage /></RequireAuth>} />
        <Route path="/groups/:groupId/invite" element={<RequireAuth><InvitationSharingPage /></RequireAuth>} />
        <Route path="/groups/:groupId/settings" element={<RequireAuth><GroupSettingsPage /></RequireAuth>} />

        {/* Shuffle & Private Reveal Screens (10-12) */}
        <Route path="/groups/:groupId/shuffle-confirm" element={<RequireAuth><ShuffleConfirmationPage /></RequireAuth>} />
        <Route path="/groups/:groupId/shuffling" element={<RequireAuth><ChristmasShuffleAnimationPage /></RequireAuth>} />
        <Route path="/groups/:groupId/reveal" element={<RequireAuth><SecretRecipientRevealPage /></RequireAuth>} />

        {/* Anonymous Chat Screens (13) */}
        <Route path="/chats" element={<RequireAuth><ChatsListPage /></RequireAuth>} />
        <Route path="/chats/:conversationId" element={<RequireAuth><AnonymousChatPage /></RequireAuth>} />

        {/* Profile & Notification Center (14, 16) */}
        <Route path="/profile" element={<RequireAuth><UserProfilePage /></RequireAuth>} />
        <Route path="/notifications" element={<RequireAuth><NotificationCenterPage /></RequireAuth>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  </AuthProvider>
);

export default App;
