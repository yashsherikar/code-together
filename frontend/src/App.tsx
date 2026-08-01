import { HashRouter, Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing";
import EditorRoom from "./pages/EditorRoom";
import AuthPage from "./pages/AuthPage";

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/room/:roomId" element={<EditorRoom />} />
      </Routes>
    </HashRouter>
  );
}
