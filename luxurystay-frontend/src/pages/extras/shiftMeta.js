import { CalendarClock, Coffee, Moon, Sun, Sunset } from "lucide-react";

export const SHIFT_META = {
  morning: { label: "Morning", time: "07:00 – 15:00", icon: Sun },
  evening: { label: "Evening", time: "15:00 – 23:00", icon: Sunset },
  night: { label: "Night", time: "23:00 – 07:00", icon: Moon },
  off: { label: "Day off", time: "", icon: Coffee },
  custom: { label: "Custom", time: "", icon: CalendarClock },
};

export const shiftTimeLabel = (shift) =>
  shift.type === "off" ? "Day off" : `${shift.startTime} – ${shift.endTime}`;
