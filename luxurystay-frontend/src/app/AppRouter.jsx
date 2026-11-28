import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import ProtectedRoute from "./ProtectedRoute";
import RoleRoute from "./RoleRoute";
import GuestCheckInRoute from "./GuestCheckInRoute";
import { getDashboardPath } from "./roleConfig";
import { useAuth } from "../hooks/useAuth";
import { ROLES } from "../utils/constants";

const AdminDashboard = lazy(() => import("../pages/admin/AdminDashboard"));
const ManageUsers = lazy(() => import("../pages/admin/ManageUsers"));
const ManageRooms = lazy(() => import("../pages/admin/ManageRooms"));
const ManageRoomTypes = lazy(() => import("../pages/admin/ManageRoomTypes"));
const ManageServices = lazy(() => import("../pages/admin/ManageServices"));
const ManageAbout = lazy(() => import("../pages/admin/ManageAbout"));
const ManageFeedback = lazy(() => import("../pages/admin/ManageFeedback"));
const Reports = lazy(() => import("../pages/admin/Reports"));
const SystemSettings = lazy(() => import("../pages/admin/SystemSettings"));
const Broadcast = lazy(() => import("../pages/admin/Broadcast"));
const Pricing = lazy(() => import("../pages/admin/Pricing"));
const ManageCoupons = lazy(() => import("../pages/admin/ManageCoupons"));
const AIInsights = lazy(() => import("../pages/ai/AIInsights"));

const ManagerDashboard = lazy(() => import("../pages/manager/ManagerDashboard"));
const ManagerReservations = lazy(() => import("../pages/manager/Reservations"));
const ManagerFeedback = lazy(() => import("../pages/manager/ManageFeedback"));
const ManagerReports = lazy(() => import("../pages/manager/Reports"));
const ManagerRooms = lazy(() => import("../pages/manager/Rooms"));
const ManagerGuests = lazy(() => import("../pages/manager/Guests"));
const ManagerHousekeeping = lazy(() => import("../pages/manager/Housekeeping"));
const ManagerMaintenance = lazy(() => import("../pages/manager/Maintenance"));
const ManagerServices = lazy(() => import("../pages/manager/ServiceRequests"));
const ManagerStaff = lazy(() => import("../pages/manager/Staff"));
const ManagerCheckInOut = lazy(() => import("../pages/manager/CheckInOut"));
const ManagerBilling = lazy(() => import("../pages/manager/Billing"));
const ManagerPricing = lazy(() => import("../pages/manager/Pricing"));

const AuditLog = lazy(() => import("../pages/extras/AuditLog"));
const LostFound = lazy(() => import("../pages/extras/LostFound"));
const ShiftRoster = lazy(() => import("../pages/extras/ShiftRoster"));
const MyShifts = lazy(() => import("../pages/extras/MyShifts"));
const OccupancyCalendar = lazy(() => import("../pages/extras/OccupancyCalendar"));
const GuestRewards = lazy(() => import("../pages/extras/GuestRewards"));
const SavedRooms = lazy(() => import("../pages/extras/SavedRooms"));

import PublicLayout from "../layouts/PublicLayout/PublicLayout";
import AuthLayout from "../layouts/AuthLayout/AuthLayout";
import PageLoader from "../components/common/PageLoader/PageLoader";
import DashboardLayout from "../layouts/DashboardLayout/DashboardLayout";

const LandingPage = lazy(() => import("../pages/public/Landing/LandingPage"));
const RoomDetailsPage = lazy(() => import("../pages/public/RoomDetailsPage"));
const NotFoundPage = lazy(() => import("../pages/public/NotFoundPage"));

const LoginPage = lazy(() => import("../pages/auth/LoginPage"));
const RegisterPage = lazy(() => import("../pages/auth/RegisterPage"));
const ForgotPasswordPage = lazy(() => import("../pages/auth/ForgotPasswordPage"));

const HousekeepingDashboard = lazy(() => import("../pages/housekeeping/HousekeepingDashboard"));
const CleaningTasks = lazy(() => import("../pages/housekeeping/CleaningTasks"));
const MaintenanceRequests = lazy(() => import("../pages/housekeeping/MaintenanceRequests"));
const RoomBoard = lazy(() => import("../pages/housekeeping/RoomBoard"));
const GuestRequests = lazy(() => import("../pages/housekeeping/GuestRequests"));

const MaintenanceDashboard = lazy(() => import("../pages/maintenance/MaintenanceDashboard"));
const MyJobs = lazy(() => import("../pages/maintenance/MyJobs"));
const AllRequests = lazy(() => import("../pages/maintenance/AllRequests"));

const Profile = lazy(() => import("../pages/shared/Profile"));
const Notifications = lazy(() => import("../pages/shared/Notifications"));

const GuestDashboard = lazy(() => import("../pages/guest/GuestDashboard"));
const BookRoom = lazy(() => import("../pages/guest/BookRoom"));
const MyBookings = lazy(() => import("../pages/guest/MyBookings"));
const GuestOffers = lazy(() => import("../pages/guest/GuestOffers"));
const MyInvoices = lazy(() => import("../pages/guest/MyInvoices"));
const RequestService = lazy(() => import("../pages/guest/RequestService"));
const GiveFeedback = lazy(() => import("../pages/guest/GiveFeedback"));
const MyProfile = lazy(() => import("../pages/guest/MyProfile"));

const ReceptionDashboard = lazy(() => import("../pages/receptionist/ReceptionDashboard"));
const NewReservation = lazy(() => import("../pages/receptionist/NewReservation"));
const ReceptionReservations = lazy(() => import("../pages/receptionist/Reservations"));
const CheckInOut = lazy(() => import("../pages/receptionist/CheckInOut"));
const Guests = lazy(() => import("../pages/receptionist/Guests"));
const Billing = lazy(() => import("../pages/receptionist/Billing"));
const ReceptionRooms = lazy(() => import("../pages/receptionist/Rooms"));
const ReceptionServices = lazy(() => import("../pages/receptionist/ServiceRequests"));
const ReceptionFeedback = lazy(() => import("../pages/receptionist/Feedback"));
const ReceptionHousekeeping = lazy(() => import("../pages/manager/Housekeeping"));
const ReceptionMaintenance = lazy(() => import("../pages/manager/Maintenance"));

const AdminReservations = ManagerReservations;
const AdminCheckInOut = ManagerCheckInOut;
const AdminGuests = ManagerGuests;
const AdminHousekeeping = ManagerHousekeeping;
const AdminMaintenance = ManagerMaintenance;
const AdminStaff = ManagerStaff;
const AdminBilling = Billing;
const AdminServiceRequests = ReceptionServices;

function DashboardRedirect() {
  const { user } = useAuth();
  return <Navigate to={getDashboardPath(user?.role)} replace />;
}

export default function AppRouter() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/rooms/:id" element={<RoomDetailsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/forgot-password"
          element={<ForgotPasswordPage />}
        />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<DashboardRedirect />} />

        <Route element={<DashboardLayout />}>
          <Route path="/admin" element={<RoleRoute allowedRoles={[ROLES.ADMIN]} />}>
            <Route index element={<AdminDashboard />} />
            <Route path="users" element={<ManageUsers />} />
            <Route path="rooms" element={<ManageRooms />} />
            <Route path="room-types" element={<ManageRoomTypes />} />
            <Route path="services" element={<ManageServices />} />
            <Route path="about" element={<ManageAbout />} />
            <Route path="feedback" element={<ManageFeedback />} />
            <Route path="pricing" element={<Pricing />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<SystemSettings />} />
            <Route path="broadcast" element={<Broadcast />} />
            <Route path="coupons" element={<ManageCoupons />} />
            <Route path="ai-insights" element={<AIInsights />} />
            <Route path="audit-log" element={<AuditLog />} />
            <Route path="lost-found" element={<LostFound />} />
            <Route path="roster" element={<ShiftRoster />} />
            <Route path="calendar" element={<OccupancyCalendar />} />
            <Route path="reservations" element={<AdminReservations />} />
            <Route path="check-in-out" element={<AdminCheckInOut />} />
            <Route path="guests" element={<AdminGuests />} />
            <Route path="billing" element={<AdminBilling />} />
            <Route path="housekeeping" element={<AdminHousekeeping />} />
            <Route path="maintenance" element={<AdminMaintenance />} />
            <Route path="service-requests" element={<AdminServiceRequests />} />
            <Route path="staff" element={<AdminStaff />} />
            <Route path="profile" element={<Profile />} />
            <Route path="notifications" element={<Notifications />} />
          </Route>

          <Route path="/manager" element={<RoleRoute allowedRoles={[ROLES.MANAGER]} />}>
            <Route index element={<ManagerDashboard />} />
            <Route path="reservations" element={<ManagerReservations />} />
            <Route path="check-in-out" element={<ManagerCheckInOut />} />
            <Route path="billing" element={<ManagerBilling />} />
            <Route path="pricing" element={<ManagerPricing />} />
            <Route path="coupons" element={<ManageCoupons />} />
            <Route path="ai-insights" element={<AIInsights />} />
            <Route path="lost-found" element={<LostFound />} />
            <Route path="roster" element={<ShiftRoster />} />
            <Route path="calendar" element={<OccupancyCalendar />} />
            <Route path="feedback" element={<ManagerFeedback />} />
            <Route path="rooms" element={<ManagerRooms />} />
            <Route path="guests" element={<ManagerGuests />} />
            <Route path="housekeeping" element={<ManagerHousekeeping />} />
            <Route path="maintenance" element={<ManagerMaintenance />} />
            <Route path="services" element={<ManagerServices />} />
            <Route path="staff" element={<ManagerStaff />} />
            <Route path="reports" element={<ManagerReports />} />
            <Route path="profile" element={<Profile />} />
            <Route path="notifications" element={<Notifications />} />
          </Route>

          <Route path="/reception" element={<RoleRoute allowedRoles={[ROLES.RECEPTIONIST]} />}>
            <Route index element={<ReceptionDashboard />} />
            <Route path="new-reservation" element={<NewReservation />} />
            <Route path="reservations" element={<ReceptionReservations />} />
            <Route path="check-in-out" element={<CheckInOut />} />
            <Route path="guests" element={<Guests />} />
            <Route path="rooms" element={<ReceptionRooms />} />
            <Route path="housekeeping" element={<ReceptionHousekeeping />} />
            <Route path="maintenance" element={<ReceptionMaintenance />} />
            <Route path="services" element={<ReceptionServices />} />
            <Route path="billing" element={<Billing />} />
            <Route path="feedback" element={<ReceptionFeedback />} />
            <Route path="lost-found" element={<LostFound />} />
            <Route path="calendar" element={<OccupancyCalendar />} />
            <Route path="my-shifts" element={<MyShifts />} />
            <Route path="profile" element={<Profile />} />
            <Route path="notifications" element={<Notifications />} />
          </Route>

          <Route path="/housekeeping" element={<RoleRoute allowedRoles={[ROLES.HOUSEKEEPING]} />}>
            <Route index element={<HousekeepingDashboard />} />
            <Route path="tasks" element={<CleaningTasks />} />
            <Route path="rooms" element={<RoomBoard />} />
            <Route path="requests" element={<GuestRequests />} />
            <Route path="maintenance" element={<MaintenanceRequests />} />
            <Route path="lost-found" element={<LostFound />} />
            <Route path="my-shifts" element={<MyShifts />} />
            <Route path="profile" element={<Profile />} />
            <Route path="notifications" element={<Notifications />} />
          </Route>

          <Route path="/maintenance" element={<RoleRoute allowedRoles={[ROLES.MAINTENANCE]} />}>
            <Route index element={<MaintenanceDashboard />} />
            <Route path="jobs" element={<MyJobs />} />
            <Route path="requests" element={<AllRequests />} />
            <Route path="lost-found" element={<LostFound />} />
            <Route path="my-shifts" element={<MyShifts />} />
            <Route path="profile" element={<Profile />} />
            <Route path="notifications" element={<Notifications />} />
          </Route>

          <Route path="/guest" element={<RoleRoute allowedRoles={[ROLES.GUEST]} />}>
            <Route element={<GuestCheckInRoute />}>
              <Route index element={<GuestDashboard />} />
              <Route path="services" element={<RequestService />} />
              <Route path="feedback" element={<GiveFeedback />} />
            </Route>
            <Route path="book" element={<BookRoom />} />
            <Route path="offers" element={<GuestOffers />} />
            <Route path="saved" element={<SavedRooms />} />
            <Route path="rewards" element={<GuestRewards />} />
            <Route path="bookings" element={<MyBookings />} />
            <Route path="invoices" element={<MyInvoices />} />
            <Route path="profile" element={<MyProfile />} />
            <Route path="notifications" element={<Notifications />} />
          </Route>
        </Route>
      </Route>
      </Routes>
    </Suspense>
  );
}