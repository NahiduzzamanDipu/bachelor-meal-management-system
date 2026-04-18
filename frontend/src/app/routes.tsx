import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { ProtectedRoute } from "../components/ProtectedRoute";
import { LoginPage } from "../pages/LoginPage";
import { RegisterPage } from "../pages/RegisterPage";
import { DashboardPage } from "../pages/DashboardPage";
import { MealsPage } from "../pages/MealsPage";
import { CostsPage } from "../pages/CostsPage";
import { GroupPage } from "../pages/GroupPage";
import { ProfilePage } from "../pages/ProfilePage";
import { RoutinePage } from "../pages/RoutinePage";
import { useAppSelector } from "./hooks";

function HomeRedirect() {
  const token = useAppSelector((s) => s.auth.token);
  return <Navigate to={token ? "/dashboard" : "/login"} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          element={
            <ProtectedRoute>
              <Outlet />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/meals" element={<MealsPage />} />
          <Route path="/costs" element={<CostsPage />} />
          <Route path="/routine" element={<RoutinePage />} />
          <Route path="/group" element={<GroupPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
