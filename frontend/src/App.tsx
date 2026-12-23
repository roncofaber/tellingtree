import { useEffect, useState, type ComponentType } from "react";
import {
  createBrowserRouter, createRoutesFromElements, Navigate, Route, RouterProvider, useParams, useRouteError,
} from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import { queryClient } from "@/lib/queryClient";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { Layout } from "@/components/layout/Layout";

// Keyed by record, so edit state never carries over from one record to the next
function keyedBy(param: string, Page: ComponentType) {
  return function KeyedPage() {
    return <Page key={useParams()[param]} />;
  };
}

const treePage = async () => ({ Component: (await import("@/pages/tree/TreeDetailPage")).TreeDetailPage });

let missingScript: unknown;
window.addEventListener("vite:preloadError", (event) => { missingScript = event.payload; });

const RELOADED_AT = "reloaded-for-update";

function RouteError() {
  const error = useRouteError();
  // After an update, an open page refers to scripts the server no longer has. The time stops a reload loop
  const [reload] = useState(() =>
    error === missingScript && Date.now() - Number(sessionStorage.getItem(RELOADED_AT)) > 60_000);

  useEffect(() => {
    if (!reload) return;
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
    window.location.reload();
  }, [reload]);

  if (reload) return <LoadingSpinner />;
  // The router catches render errors itself: pass them on to the ErrorBoundary around the app
  throw error;
}

const router = createBrowserRouter(createRoutesFromElements(
  <Route errorElement={<RouteError />} HydrateFallback={LoadingSpinner}>
    <Route path="/" element={<Navigate to="/login" replace />} />
    <Route path="/login" lazy={async () => ({ Component: (await import("@/pages/LoginPage")).LoginPage })} />
    <Route path="/register" lazy={async () => ({ Component: (await import("@/pages/RegisterPage")).RegisterPage })} />
    <Route path="/register/:token" lazy={async () => ({ Component: (await import("@/pages/RegisterPage")).RegisterPage })} />
    <Route path="/forgot-password" lazy={async () => ({ Component: (await import("@/pages/ForgotPasswordPage")).ForgotPasswordPage })} />
    <Route path="/reset-password/:token" lazy={async () => ({ Component: (await import("@/pages/ResetPasswordPage")).ResetPasswordPage })} />

    <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
      <Route path="/dashboard" lazy={async () => ({ Component: (await import("@/pages/DashboardPage")).DashboardPage })} />

      {/* Tree — tabbed main view */}
      <Route path="/trees/:treeSlug" lazy={treePage} />
      <Route path="/trees/:treeSlug/graph" lazy={treePage} />
      <Route path="/trees/:treeSlug/map" lazy={treePage} />
      <Route path="/trees/:treeSlug/people" lazy={treePage} />
      <Route path="/trees/:treeSlug/stories" lazy={treePage} />
      <Route path="/trees/:treeSlug/media" lazy={treePage} />

      {/* Tree settings / management */}
      <Route path="/trees/:treeSlug/manage" lazy={async () => ({ Component: keyedBy("treeSlug", (await import("@/pages/tree/TreeManagePage")).TreeManagePage) })} />

      {/* Detail pages */}
      <Route path="/trees/:treeSlug/people/:personId" lazy={async () => ({ Component: keyedBy("personId", (await import("@/pages/tree/PersonDetailPage")).PersonDetailPage) })} />
      <Route path="/trees/:treeSlug/stories/:storyId" lazy={async () => ({ Component: keyedBy("storyId", (await import("@/pages/tree/StoryDetailPage")).StoryDetailPage) })} />

      <Route path="/settings" lazy={async () => ({ Component: (await import("@/pages/settings/SettingsPage")).SettingsPage })} />
      <Route path="/admin" lazy={async () => ({ Component: (await import("@/pages/AdminPage")).AdminPage })} />
      <Route path="/notifications" lazy={async () => ({ Component: (await import("@/pages/NotificationsPage")).NotificationsPage })} />
      <Route path="/invite/:token" lazy={async () => ({ Component: (await import("@/pages/InvitePage")).InvitePage })} />
    </Route>

    <Route path="*" element={
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 text-center p-6">
        <p className="text-6xl font-bold text-muted-foreground">404</p>
        <p className="text-lg text-muted-foreground">Page not found</p>
        <a href="/dashboard" className="text-primary hover:underline text-sm">Go to Dashboard</a>
      </div>
    } />
  </Route>
));

function App() {
  return (
    <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
