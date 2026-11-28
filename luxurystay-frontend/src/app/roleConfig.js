import { ROLES } from "../utils/constants";

export const roleConfig = {
  [ROLES.ADMIN]: {
    label: "Administrator",
    basePath: "/admin",
    menu: [
      { section: "Overview", label: "Dashboard", path: "/admin", icon: "LayoutDashboard", end: true },

      { section: "Front desk", label: "Reservations", path: "/admin/reservations", icon: "CalendarCheck" },
      { label: "Check-in / Out", path: "/admin/check-in-out", icon: "KeyRound" },
      { label: "Guests", path: "/admin/guests", icon: "Users" },
      { label: "Billing", path: "/admin/billing", icon: "CreditCard" },
      { label: "Occupancy Calendar", path: "/admin/calendar", icon: "CalendarDays" },

      { section: "Operations", label: "Housekeeping", path: "/admin/housekeeping", icon: "Sparkles" },
      { label: "Maintenance", path: "/admin/maintenance", icon: "Wrench" },
      { label: "Service Requests", path: "/admin/service-requests", icon: "ClipboardList" },
      { label: "Staff", path: "/admin/staff", icon: "Briefcase" },
      { label: "Duty Roster", path: "/admin/roster", icon: "CalendarClock" },
      { label: "Lost & Found", path: "/admin/lost-found", icon: "Archive" },

      { section: "Property", label: "Rooms", path: "/admin/rooms", icon: "BedDouble" },
      { label: "Room Types", path: "/admin/room-types", icon: "Layers" },
      { label: "Services", path: "/admin/services", icon: "ConciergeBell" },
      { label: "Pricing", path: "/admin/pricing", icon: "Receipt" },
      { label: "Promo Codes", path: "/admin/coupons", icon: "Ticket" },

      { section: "Community", label: "Users", path: "/admin/users", icon: "UserCog" },
      { label: "Feedback", path: "/admin/feedback", icon: "Star" },
      { label: "AI Insights", path: "/admin/ai-insights", icon: "Bot" },
      { label: "About Page", path: "/admin/about", icon: "Info" },
      { label: "Broadcast", path: "/admin/broadcast", icon: "Megaphone" },

      { section: "System", label: "Reports", path: "/admin/reports", icon: "BarChart3" },
      { label: "Audit Log", path: "/admin/audit-log", icon: "ScrollText" },
      { label: "Settings", path: "/admin/settings", icon: "Settings" },
    ],
  },
  [ROLES.MANAGER]: {
    label: "Manager",
    basePath: "/manager",
    menu: [
      { section: "Overview", label: "Dashboard", path: "/manager", icon: "LayoutDashboard", end: true },

      { section: "Front desk", label: "Reservations", path: "/manager/reservations", icon: "CalendarCheck" },
      { label: "Check-in / Out", path: "/manager/check-in-out", icon: "KeyRound" },
      { label: "Rooms", path: "/manager/rooms", icon: "BedDouble" },
      { label: "Guests", path: "/manager/guests", icon: "Users" },
      { label: "Billing", path: "/manager/billing", icon: "Receipt" },
      { label: "Occupancy Calendar", path: "/manager/calendar", icon: "CalendarDays" },

      { section: "Operations", label: "Housekeeping", path: "/manager/housekeeping", icon: "Sparkles" },
      { label: "Maintenance", path: "/manager/maintenance", icon: "Wrench" },
      { label: "Service Requests", path: "/manager/services", icon: "ConciergeBell" },
      { label: "Staff", path: "/manager/staff", icon: "Briefcase" },
      { label: "Duty Roster", path: "/manager/roster", icon: "CalendarClock" },
      { label: "Lost & Found", path: "/manager/lost-found", icon: "Archive" },

      { section: "Marketing", label: "Promo Codes", path: "/manager/coupons", icon: "Ticket" },

      { section: "Insights", label: "Pricing", path: "/manager/pricing", icon: "Layers" },
      { label: "Feedback", path: "/manager/feedback", icon: "Star" },
      { label: "AI Insights", path: "/manager/ai-insights", icon: "Bot" },
      { label: "Reports", path: "/manager/reports", icon: "BarChart3" },
    ],
  },
  [ROLES.RECEPTIONIST]: {
    label: "Receptionist",
    basePath: "/reception",
    menu: [
      { section: "Overview", label: "Dashboard", path: "/reception", icon: "LayoutDashboard", end: true },

      { section: "Front desk", label: "New Reservation", path: "/reception/new-reservation", icon: "CalendarPlus" },
      { label: "Reservations", path: "/reception/reservations", icon: "CalendarCheck" },
      { label: "Check-in / Out", path: "/reception/check-in-out", icon: "KeyRound" },
      { label: "Guests", path: "/reception/guests", icon: "Users" },
      { label: "Rooms", path: "/reception/rooms", icon: "BedDouble" },
      { label: "Billing", path: "/reception/billing", icon: "Receipt" },
      { label: "Occupancy Calendar", path: "/reception/calendar", icon: "CalendarDays" },

      { section: "Operations", label: "Housekeeping", path: "/reception/housekeeping", icon: "Sparkles" },
      { label: "Maintenance", path: "/reception/maintenance", icon: "Wrench" },
      { label: "Service Requests", path: "/reception/services", icon: "ConciergeBell" },
      { label: "Lost & Found", path: "/reception/lost-found", icon: "Archive" },
      { label: "Feedback", path: "/reception/feedback", icon: "Star" },
      { label: "My Shifts", path: "/reception/my-shifts", icon: "CalendarClock" },
    ],
  },
  [ROLES.HOUSEKEEPING]: {
    label: "Housekeeping",
    basePath: "/housekeeping",
    menu: [
      { label: "Dashboard", path: "/housekeeping", icon: "LayoutDashboard", end: true },
      { label: "Cleaning Tasks", path: "/housekeeping/tasks", icon: "Sparkles" },
      { label: "Room Board", path: "/housekeeping/rooms", icon: "BedDouble" },
      { label: "Guest Requests", path: "/housekeeping/requests", icon: "ConciergeBell" },
      { label: "Maintenance", path: "/housekeeping/maintenance", icon: "Wrench" },
      { label: "Lost & Found", path: "/housekeeping/lost-found", icon: "Archive" },
      { label: "My Shifts", path: "/housekeeping/my-shifts", icon: "CalendarClock" },
    ],
  },
  [ROLES.MAINTENANCE]: {
    label: "Maintenance",
    basePath: "/maintenance",
    menu: [
      { label: "Dashboard", path: "/maintenance", icon: "LayoutDashboard", end: true },
      { label: "My Jobs", path: "/maintenance/jobs", icon: "ClipboardList" },
      { label: "All Requests", path: "/maintenance/requests", icon: "Wrench" },
      { label: "Lost & Found", path: "/maintenance/lost-found", icon: "Archive" },
      { label: "My Shifts", path: "/maintenance/my-shifts", icon: "CalendarClock" },
    ],
  },
  [ROLES.GUEST]: {
    label: "Guest",
    basePath: "/guest",
    menu: [
      { label: "Dashboard", path: "/guest", icon: "LayoutDashboard", end: true },
      { label: "Book a Room", path: "/guest/book", icon: "BedDouble" },
      { label: "Offers", path: "/guest/offers", icon: "Ticket" },
      { label: "Saved Rooms", path: "/guest/saved", icon: "Heart" },
      { label: "Loyalty Rewards", path: "/guest/rewards", icon: "Gift" },
      { label: "My Bookings", path: "/guest/bookings", icon: "CalendarCheck" },
      { label: "Invoices", path: "/guest/invoices", icon: "Receipt" },
      { label: "Request Service", path: "/guest/services", icon: "ConciergeBell" },
      { label: "Give Feedback", path: "/guest/feedback", icon: "Star" },
      { label: "My Profile", path: "/guest/profile", icon: "User" },
    ],
  },
};

export const getDashboardPath = (role) => roleConfig[role]?.basePath || "/";
export const getMenu = (role) => roleConfig[role]?.menu || [];
