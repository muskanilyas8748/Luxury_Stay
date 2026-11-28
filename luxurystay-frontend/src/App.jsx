import AppRouter from "./app/AppRouter";
import AppToaster from "./components/common/Toast/AppToaster";
import ConciergeChat from "./components/ai/ConciergeChat";

export default function App() {
  return (
    <>
      <AppRouter />
      <AppToaster />
      <ConciergeChat />
    </>
  );
}