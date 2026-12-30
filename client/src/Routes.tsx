import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, createBrowserRouter } from "react-router-dom";
import Home from "./pages/Home";
import Login from "./pages/Login";
import { DashboardLayout } from "./pages/DashboardLayout";
import { ProtectedRoute } from "./components/auth/ProtectedRoute";
import { PageLoader } from "./components/ui/PageLoader";

// Split heavy / less-visited screens so the first paint stays small.
const Projects = lazy(() => import("./pages/Projects"));
const Invitations = lazy(() => import("./pages/Invitations"));
const Dashboard = lazy(() => import("./components/Dashboard/Dashboard"));
const Tasks = lazy(() => import("./pages/Tasks"));
const Settings = lazy(() => import("./pages/Settings"));
const Survey = lazy(() => import("./pages/Survey"));
const DetailedSurvey = lazy(() =>
  import("./pages/DetailedSurvey").then((m) => ({ default: m.DetailedSurvey }))
);
const DetailedTask = lazy(() =>
  import("./pages/DetailedTask").then((m) => ({ default: m.DetailedTask }))
);
const Collab = lazy(() => import("./pages/Collab"));
const Chat = lazy(() => import("./pages/Chat"));

function withSuspense(element: ReactNode) {
  return <Suspense fallback={<PageLoader />}>{element}</Suspense>;
}

export const router = createBrowserRouter([
  {
    path: "",
    element: <Home />,
  },
  {
    path: "login",
    element: <Login />,
  },
  {
    path: "projects",
    element: (
      <ProtectedRoute>{withSuspense(<Projects />)}</ProtectedRoute>
    ),
  },
  {
    path: "invitations",
    element: (
      <ProtectedRoute>{withSuspense(<Invitations />)}</ProtectedRoute>
    ),
  },
  {
    path: "projects/:projectId",
    element: (
      <ProtectedRoute>
        <DashboardLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        path: "",
        // Relative path — lands on /projects/:projectId/dashboard
        element: <Navigate to="dashboard" replace />,
      },
      {
        path: "dashboard",
        element: <Dashboard />,
      },
      {
        path: "chat",
        element: <Chat />,
      },
      {
        path: "collab",
        element: <Collab />,
      },
      {
        path: "tasks",
        element: <Tasks />,
      },
      {
        path: "tasks/:taskId",
        element: <DetailedTask />,
      },
      {
        path: "surveys",
        element: <Survey />,
      },
      {
        path: "surveys/:surveyId",
        element: <DetailedSurvey />,
      },
      {
        path: "settings",
        element: <Settings />,
      },
    ],
  },
]);
