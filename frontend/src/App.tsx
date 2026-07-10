import { HashRouter, Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing";
import EditorRoom from "./pages/EditorRoom";

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/room/:roomId" element={<EditorRoom />} />
      </Routes>
    </HashRouter>
  );
}
