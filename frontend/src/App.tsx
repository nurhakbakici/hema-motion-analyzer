import { Routes, Route } from "react-router-dom";
import { Layout } from "./components/Layout";
import { TechniquesPage } from "./pages/TechniquesPage";
import { TrainPage } from "./pages/TrainPage";
import { AnalyzePage } from "./pages/AnalyzePage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<TechniquesPage />} />
        <Route path="train" element={<TrainPage />} />
        <Route path="analyze" element={<AnalyzePage />} />
      </Route>
    </Routes>
  );
}
