import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './features/auth/pages/LoginPage';
import SignupPage from './features/auth/pages/SignupPage';
import HomePage from './features/home/pages/HomePage';
import SearchPage from './features/search/pages/SearchPage';
import CreatePostPage from './features/posts/pages/CreatePostPage';
import PostDetailPage from './features/posts/pages/PostDetailPage';
import EditPostPage from './features/posts/pages/EditPostPage';
import SavedPostsPage from './features/posts/pages/SavedPostsPage';
import BlogsPage from './features/blogs/pages/BlogsPage';
import BlogDetailPage from './features/blogs/pages/BlogDetailPage';
import EditBlogPage from './features/blogs/pages/EditBlogPage';
import CollectionsPage from './features/collections/pages/CollectionsPage';
import CollectionDetailPage from './features/collections/pages/CollectionDetailPage';
import CreateCollectionPage from './features/collections/pages/CreateCollectionPage';
import EditCollectionPage from './features/collections/pages/EditCollectionPage';
import BeforeZeroPage from './features/code/pages/BeforeZeroPage';
import CodeListPage from './features/code/pages/CodeListPage';
import CodeDetailPage from './features/code/pages/CodeDetailPage';
import CodeCreatePage from './features/code/pages/CodeCreatePage';
import CodeQuestionsPage from './features/code/pages/CodeQuestionsPage';
import CodeQuestionDetailPage from './features/code/pages/CodeQuestionDetailPage';
import CodeSavedPage from './features/code/pages/CodeSavedPage';
import EpisodeDetailPage from './features/episodes/pages/EpisodeDetailPage';
import ProfilePage from './features/users/pages/ProfilePage';
import UserProfilePage from './features/users/pages/UserProfilePage';
import { ToastProvider } from './components/ui/ToastProvider';
import ErrorBoundary from './components/ui/ErrorBoundary';
import { useUser } from './lib/UserContext';

const ProtectedRoute = ({ children }) => {
  const { token } = useUser();
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

const PublicRoute = ({ children }) => {
  const { token } = useUser();
  if (token) {
    return <Navigate to="/" replace />;
  }
  return children;
};

function App() {
  return (
    <Router>
      <ToastProvider>
        <ErrorBoundary>
          <Routes>
            <Route
              path="/login"
              element={
                <PublicRoute>
                  <LoginPage />
                </PublicRoute>
              }
            />
            <Route
              path="/signup"
              element={
                <PublicRoute>
                  <SignupPage />
                </PublicRoute>
              }
            />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <HomePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/search"
              element={
                <ProtectedRoute>
                  <SearchPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/posts/new"
              element={
                <ProtectedRoute>
                  <CreatePostPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/blogs"
              element={
                <ProtectedRoute>
                  <BlogsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/collections"
              element={
                <ProtectedRoute>
                  <CollectionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/collections/new"
              element={
                <ProtectedRoute>
                  <CreateCollectionPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/blogs/new"
              element={
                <ProtectedRoute>
                  <CreatePostPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/collections/:id"
              element={
                <ProtectedRoute>
                  <CollectionDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/blogs/:id"
              element={
                <ProtectedRoute>
                  <BlogDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/collections/:id/edit"
              element={
                <ProtectedRoute>
                  <EditCollectionPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/blogs/:id/edit"
              element={
                <ProtectedRoute>
                  <EditBlogPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/code"
              element={
                <ProtectedRoute>
                  <BeforeZeroPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/code/before-zero"
              element={
                <ProtectedRoute>
                  <BeforeZeroPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/code/new"
              element={
                <ProtectedRoute>
                  <CodeCreatePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/code/:type"
              element={
                <ProtectedRoute>
                  <CodeListPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/code/entries/:id"
              element={
                <ProtectedRoute>
                  <CodeDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/code/questions"
              element={
                <ProtectedRoute>
                  <CodeQuestionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/code/questions/:id"
              element={
                <ProtectedRoute>
                  <CodeQuestionDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/code/saved"
              element={
                <ProtectedRoute>
                  <CodeSavedPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/posts/:id"
              element={
                <ProtectedRoute>
                  <PostDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/posts/:id/edit"
              element={
                <ProtectedRoute>
                  <EditPostPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/posts/:postId/episodes/:episodeId"
              element={
                <ProtectedRoute>
                  <EpisodeDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/saved"
              element={
                <ProtectedRoute>
                  <SavedPostsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/users/:id"
              element={
                <ProtectedRoute>
                  <UserProfilePage />
                </ProtectedRoute>
              }
            />
          </Routes>
        </ErrorBoundary>
      </ToastProvider>
    </Router>
  );
}

export default App;
